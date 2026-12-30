/**
 * あべこべ ストップ（画面）。
 * 2人対戦（1台を机に置いて上下で向かい合う）と、1人対戦（vs ピクルくんCPU・縦画面）に対応。
 * 絵で分かるお約束バッジ＋音声ガイド＋150ms タッチガードで幼児〜小学生も迷わず遊べる。
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useFrame } from '../../core/loop'
import type { Level, Side } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { Both } from '../../core/Stage'
import { PHRASES } from '../../core/voiceLines'
import { touchGuardReady } from '../../core/zpd'
import { usePlay } from '../../shell/playContext'
import { Notice, Result, Scores } from '../../ui/GameUI'
import type { NoticeData } from '../../ui/GameUI'
import { PikuruCut } from '../../ui/pikuruArt'
import {
  cpuProfileFor,
  GUARD_MS,
  HOLD_MS,
  makeAbekobeRound,
  resolveAbekobeTap,
  WIN_SCORE,
} from './abekobe'
import type { AbekobeRound, AbekobeRule, StimPattern, StimShape } from './abekobe'
import './abekobe.css'
import { t } from '../../i18n'

interface Props {
  levels: [Level, Level]
  solo?: boolean
  paused: boolean
  onRestart: () => void
}

function ruleText(rule: AbekobeRule): string {
  const what =
    rule.kind === 'shape'
      ? rule.target === 'circle'
        ? t('まる')
        : t('ほしがた')
      : rule.target === 'stripes'
        ? t('しましま')
        : t('みずたま')
  return rule.invert ? t('{0} いがい！', [what]) : t('{0} だけ！', [what])
}

/** 文字が読めない幼児向け：お約束ミニSVGアイコン */
function RuleIcon({ rule }: { rule: AbekobeRule }) {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" className="ab-rule-ico">
      {rule.kind === 'shape' && rule.target === 'circle' && (
        <circle cx="16" cy="16" r="11" fill="var(--lime)" stroke="var(--ink)" strokeWidth="2.8" />
      )}
      {rule.kind === 'shape' && rule.target === 'star' && (
        <polygon points="16,3 19.5,11 28.5,12 22,18 24,27 16,22.5 8,27 10,18 3.5,12 12.5,11" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.4" strokeLinejoin="round" />
      )}
      {rule.kind === 'pattern' && rule.target === 'stripes' && (
        <>
          <rect x="4" y="4" width="24" height="24" rx="6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2.5" />
          <path d="M5 11h22M5 16h22M5 21h22" stroke="var(--ink)" strokeWidth="2.5" />
        </>
      )}
      {rule.kind === 'pattern' && rule.target === 'dots' && (
        <>
          <rect x="4" y="4" width="24" height="24" rx="6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="2.5" />
          <circle cx="11" cy="11" r="2.6" fill="var(--ink)" />
          <circle cx="21" cy="11" r="2.6" fill="var(--ink)" />
          <circle cx="16" cy="16" r="2.6" fill="var(--ink)" />
          <circle cx="11" cy="21" r="2.6" fill="var(--ink)" />
          <circle cx="21" cy="21" r="2.6" fill="var(--ink)" />
        </>
      )}
      {rule.invert && (
        <path d="M6 6L26 26M26 6L6 26" stroke="var(--cherry)" strokeWidth="3.8" strokeLinecap="round" />
      )}
    </svg>
  )
}

/** CUD 4重冗長刺激カード（色 × 形 × SVG模様 × 任意のストループ文字） */
function StimSvg({ shape, pattern, word }: { shape: StimShape; pattern: StimPattern; word: StimShape | null }) {
  const fill = shape === 'circle' ? 'var(--lime)' : 'var(--sunny)'
  const clipId = `ab-clip-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  return (
    <svg viewBox="0 0 120 120" width="118" height="118" aria-hidden="true" className="ab-stim-svg">
      <defs>
        <clipPath id={clipId}>
          {shape === 'circle' ? (
            <circle cx="60" cy="60" r="46" />
          ) : (
            <polygon points="60,8 73,42 110,44 80,66 90,104 60,82 30,104 40,66 10,44 47,42" />
          )}
        </clipPath>
      </defs>
      {shape === 'circle' ? (
        <circle cx="60" cy="60" r="46" fill={fill} stroke="var(--ink)" strokeWidth="6" />
      ) : (
        <polygon points="60,8 73,42 110,44 80,66 90,104 60,82 30,104 40,66 10,44 47,42" fill={fill} stroke="var(--ink)" strokeWidth="6" strokeLinejoin="round" />
      )}
      <g clipPath={`url(#${clipId})`} opacity="0.34">
        {pattern === 'stripes' ? (
          <>
            <rect x="0" y="18" width="120" height="12" fill="var(--ink)" />
            <rect x="0" y="46" width="120" height="12" fill="var(--ink)" />
            <rect x="0" y="74" width="120" height="12" fill="var(--ink)" />
            <rect x="0" y="100" width="120" height="12" fill="var(--ink)" />
          </>
        ) : (
          <>
            <circle cx="32" cy="34" r="8" fill="var(--ink)" />
            <circle cx="84" cy="34" r="8" fill="var(--ink)" />
            <circle cx="60" cy="62" r="8" fill="var(--ink)" />
            <circle cx="34" cy="88" r="8" fill="var(--ink)" />
            <circle cx="86" cy="88" r="8" fill="var(--ink)" />
          </>
        )}
      </g>
      {word && (
        <g>
          <rect x="12" y="42" width="96" height="36" rx="10" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="4" />
          <text x="60" y="66" textAnchor="middle" fontSize="18" fontWeight="900" fill="var(--ink)">
            {word === 'circle' ? t('まる') : t('ほしがた')}
          </text>
        </g>
      )}
    </svg>
  )
}

export function AbekobeGame({ levels, solo: initialSolo = false, paused, onRestart }: Props) {
  const play = usePlay()
  const rng = useMemo(() => mulberry32(Date.now() ^ 0xab3c), [])
  const [soloMode, setSoloMode] = useState(initialSolo)
  const [score, setScore] = useState<[number, number]>([0, 0])
  const [roundIdx, setRoundIdx] = useState(0)
  const [round, setRound] = useState<AbekobeRound>(() => makeAbekobeRound(levels, 0, rng))
  const [phase, setPhase] = useState<'ready' | 'active' | 'feedback' | 'done'>('ready')
  const [phaseMs, setPhaseMs] = useState(0)
  const [notice, setNotice] = useState<NoticeData | null>(null)
  const [winner, setWinner] = useState<Side | null>(null)
  const [topIdleCount, setTopIdleCount] = useState(0)
  const finishedRef = useRef(false)
  const lockedRef = useRef(false)
  const cpuTapAtRef = useRef<number | null | undefined>(undefined)
  const topTappedRef = useRef(false)

  useEffect(() => {
    speak(PHRASES.abekobeStart)
  }, [])

  useEffect(() => {
    if (round.stimuli[0].ruleChanged) {
      speak(PHRASES.abekobeChange)
    }
  }, [roundIdx, round.stimuli])

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as { __abekobe?: unknown }).__abekobe = { round, score, phase, roundIdx, soloMode }
    }
  }, [round, score, phase, roundIdx, soloMode])

  const planCpuTap = useCallback(
    (r: AbekobeRound) => {
      const prof = cpuProfileFor(levels[1])
      if (r.isGo) {
        return prof.reactMs + Math.round((rng() - 0.5) * 240)
      }
      if (rng() < prof.missProb) {
        return prof.reactMs + Math.round(rng() * 350)
      }
      return null
    },
    [levels, rng],
  )

  const handleTap = useCallback(
    (side: Side, elapsedMs: number) => {
      if (lockedRef.current) return
      lockedRef.current = true
      if (side === 1) topTappedRef.current = true
      const res = resolveAbekobeTap(round, side, elapsedMs, levels)
      const nextScore: [number, number] = [score[0], score[1]]
      nextScore[res.winner] += 1
      setScore(nextScore)
      sfx.haptic(res.reason === 'fast' ? 12 : 16)

      if (res.reason === 'fast') {
        sfx.note(4)
        setNotice({
          title: soloMode && side === 1 ? t('ピクルくんが おした！') : t('ナイス！'),
          faces: side === 0 ? ['ok', 'eh'] : ['eh', 'ok'],
          only: soloMode ? 0 : undefined,
        })
      } else {
        sfx.poyon()
        setNotice({
          title: soloMode ? (side === 0 ? t('おっとっと！ そこは ガマン') : t('ピクルくんが おしちゃった！')) : t('ガマン せいこう！'),
          sub: soloMode ? undefined : t('おっとっと！ そこは ガマン'),
          faces: side === 0 ? ['oops', 'ok'] : ['ok', 'oops'],
          only: soloMode ? 0 : undefined,
        })
      }
      setPhase('feedback')
      setPhaseMs(0)
    },
    [round, score, levels, soloMode],
  )

  const nextRound = useCallback(
    (nextIdx: number) => {
      if (!soloMode && !topTappedRef.current) {
        setTopIdleCount((c) => c + 1)
      } else if (topTappedRef.current) {
        setTopIdleCount(0)
      }
      topTappedRef.current = false
      lockedRef.current = false
      setNotice(null)
      const nr = makeAbekobeRound(levels, nextIdx, rng)
      setRoundIdx(nextIdx)
      setRound(nr)
      cpuTapAtRef.current = soloMode ? planCpuTap(nr) : undefined
      setPhase('ready')
      setPhaseMs(0)
    },
    [levels, rng, soloMode, planCpuTap],
  )

  useFrame((dt) => {
    if (paused || phase === 'done') return
    const nextMs = phaseMs + dt * 1000
    setPhaseMs(nextMs)

    if (phase === 'ready' && nextMs >= 680) {
      setPhase('active')
      setPhaseMs(0)
      lockedRef.current = false
      if (soloMode && cpuTapAtRef.current === undefined) cpuTapAtRef.current = planCpuTap(round)
      sfx.tick()
    } else if (phase === 'active' && soloMode && typeof cpuTapAtRef.current === 'number' && nextMs >= cpuTapAtRef.current) {
      handleTap(1, nextMs)
    } else if (phase === 'active' && !round.isGo && nextMs >= HOLD_MS) {
      lockedRef.current = true
      sfx.chord()
      setNotice({
        title: soloMode ? t('ナイス ガマン！') : t('ふたりとも ナイス ガマン！'),
        face: 'ok',
        only: soloMode ? 0 : undefined,
      })
      setPhase('feedback')
      setPhaseMs(0)
    } else if (phase === 'active' && round.isGo && nextMs >= HOLD_MS + 900) {
      lockedRef.current = true
      sfx.poyon()
      setNotice({ title: t('つぎへ！'), face: 'think', only: soloMode ? 0 : undefined })
      setPhase('feedback')
      setPhaseMs(0)
    } else if (phase === 'feedback' && nextMs >= 1050) {
      if (score[0] >= WIN_SCORE || score[1] >= WIN_SCORE) {
        const w: Side = score[0] >= WIN_SCORE ? 0 : 1
        setWinner(w)
        setPhase('done')
        if (!finishedRef.current) {
          finishedRef.current = true
          sfx.fanfare()
          play.finish({ winner: w })
        }
      } else {
        nextRound(roundIdx + 1)
      }
    }
  })

  const onTap = (side: Side) => {
    if (paused || phase !== 'active' || lockedRef.current || !touchGuardReady(phaseMs, GUARD_MS)) return
    unlockAudio()
    handleTap(side, phaseMs)
  }

  if (phase === 'done' && winner !== null) {
    return (
      <Result
        single={soloMode}
        title={(side) => (soloMode ? (winner === 0 ? t('かち！ ピクルくんに かったね') : t('ピクルくんの かち！')) : side === winner ? t('やったね！ かち！') : t('いい しょうぶ！'))}
        sub={() => (soloMode ? t('あなた {0} たい {1} ピクルくん', [score[0], score[1]]) : `${score[0]} - ${score[1]}`)}
        face={(side) => (soloMode ? (winner === 0 ? 'ok' : 'eh') : side === winner ? 'ok' : 'eh')}
        onAgain={onRestart}
      />
    )
  }

  if (soloMode) {
    const st = round.stimuli[0]
    return (
      <div className="ab-wrap ab-solo" data-testid="abekobe-game">
        <div className="ab-solo-top">
          <PikuruCut art={phase === 'feedback' ? (notice?.faces?.[1] ?? 'think') : 'think'} height={54} />
          <div className="ab-solo-score" data-testid="ab-solo-score">
            <span>{t('あなた')}</span>
            <b>{score[0]} - {score[1]}</b>
            <span>{t('ピクルくん')}</span>
          </div>
        </div>
        <button
          type="button"
          className={`ab-half ab-half-0 ab-solo-btn ${phase === 'active' ? 'is-active' : ''}`}
          onPointerDown={() => onTap(0)}
          data-testid="ab-side-0"
          aria-label={t('オレンジの がめん')}
        >
          <div className={`ab-rule-badge ${st.ruleChanged ? 'is-changed' : ''}`}>
            <RuleIcon rule={st.rule} />
            <span>
              {st.ruleChanged ? `${t('チェンジ！')} ` : ''}
              {ruleText(st.rule)}
            </span>
          </div>
          <div className="ab-center">
            {phase === 'active' ? (
              <StimSvg shape={st.shape} pattern={st.pattern} word={st.word} />
            ) : (
              <div className="ab-wait">
                <PikuruCut art="think" height={78} />
                <span>{phase === 'ready' ? t('よーい…') : ''}</span>
              </div>
            )}
          </div>
          <div className="ab-foot">{t('おなじなら タッチ・ちがえば ガマン')}</div>
        </button>
        <Notice data={notice} single />
      </div>
    )
  }

  return (
    <div className="ab-wrap" data-testid="abekobe-game">
      <Both interactive>
        {(side) => {
          const st = round.stimuli[side]
          return (
            <button
              type="button"
              className={`ab-half ab-half-${side} ${phase === 'active' ? 'is-active' : ''}`}
              onPointerDown={() => onTap(side)}
              data-testid={`ab-side-${side}`}
              aria-label={side === 0 ? t('オレンジの がめん') : t('あおの がめん')}
            >
              <div className={`ab-rule-badge ${st.ruleChanged ? 'is-changed' : ''}`}>
                <RuleIcon rule={st.rule} />
                <span>
                  {st.ruleChanged ? `${t('チェンジ！')} ` : ''}
                  {ruleText(st.rule)}
                </span>
              </div>

              <div className="ab-center">
                {phase === 'active' ? (
                  <StimSvg shape={st.shape} pattern={st.pattern} word={st.word} />
                ) : (
                  <div className="ab-wait">
                    <PikuruCut art="think" height={72} />
                    <span>{phase === 'ready' ? t('よーい…') : ''}</span>
                  </div>
                )}
              </div>

              <div className="ab-foot">
                {t('おなじなら タッチ・ちがえば ガマン')}
              </div>
            </button>
          )
        }}
      </Both>
      <Scores score={score} />
      {topIdleCount >= 3 && (
        <button
          type="button"
          className="btn btn-small btn-go ab-switch-solo"
          data-testid="ab-switch-solo"
          onClick={() => {
            unlockAudio()
            setSoloMode(true)
            setNotice(null)
            cpuTapAtRef.current = phase === 'active' ? planCpuTap(round) : undefined
          }}
        >
          {t('ひとりで ピクルくんと')}
        </button>
      )}
      <Notice data={notice} />
    </div>
  )
}
