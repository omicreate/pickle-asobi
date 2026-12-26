/**
 * あべこべ ストップ（画面）。
 * 1台を机に置いて上下で向かい合う2人対戦（むかいあう）。
 * 上下それぞれが自分のレベルのルール（絵だけ／ルール切替／ストループ文字）で
 * 同じビートに挑戦する。150ms タッチガード＋pointerId 非干渉で誤爆を防止。
 */
import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useFrame } from '../../core/loop'
import type { Level, Side } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { sfx, unlockAudio } from '../../core/sound'
import { Both } from '../../core/Stage'
import { touchGuardReady } from '../../core/zpd'
import { usePlay } from '../../shell/playContext'
import { Notice, Result, Scores } from '../../ui/GameUI'
import type { NoticeData } from '../../ui/GameUI'
import { PikuruCut } from '../../ui/pikuruArt'
import {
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

export function AbekobeGame({ levels, paused, onRestart }: Props) {
  const play = usePlay()
  const rng = useMemo(() => mulberry32(Date.now() ^ 0xab3c), [])
  const [score, setScore] = useState<[number, number]>([0, 0])
  const [roundIdx, setRoundIdx] = useState(0)
  const [round, setRound] = useState<AbekobeRound>(() => makeAbekobeRound(levels, 0, rng))
  const [phase, setPhase] = useState<'ready' | 'active' | 'feedback' | 'done'>('ready')
  const [phaseMs, setPhaseMs] = useState(0)
  const [notice, setNotice] = useState<NoticeData | null>(null)
  const [winner, setWinner] = useState<Side | null>(null)
  const finishedRef = useRef(false)
  const lockedRef = useRef(false)

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as { __abekobe?: unknown }).__abekobe = { round, score, phase, roundIdx }
    }
  }, [round, score, phase, roundIdx])

  const nextRound = useCallback(
    (nextIdx: number) => {
      lockedRef.current = false
      setNotice(null)
      setRoundIdx(nextIdx)
      setRound(makeAbekobeRound(levels, nextIdx, rng))
      setPhase('ready')
      setPhaseMs(0)
    },
    [levels, rng],
  )

  useFrame((dt) => {
    if (paused || phase === 'done') return
    const nextMs = phaseMs + dt * 1000
    setPhaseMs(nextMs)

    if (phase === 'ready' && nextMs >= 680) {
      setPhase('active')
      setPhaseMs(0)
      lockedRef.current = false
      sfx.tick()
    } else if (phase === 'active' && !round.isGo && nextMs >= HOLD_MS) {
      // ふたりともガマン成功！
      lockedRef.current = true
      sfx.chord()
      setNotice({
        title: t('ふたりとも ナイス ガマン！'),
        face: 'ok',
      })
      setPhase('feedback')
      setPhaseMs(0)
    } else if (phase === 'active' && round.isGo && nextMs >= HOLD_MS + 900) {
      lockedRef.current = true
      sfx.poyon()
      setNotice({ title: t('つぎへ！'), face: 'think' })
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
    lockedRef.current = true
    const res = resolveAbekobeTap(round, side, phaseMs, levels)
    const nextScore: [number, number] = [score[0], score[1]]
    nextScore[res.winner] += 1
    setScore(nextScore)
    sfx.haptic(res.reason === 'fast' ? 12 : 16)

    if (res.reason === 'fast') {
      sfx.note(4)
      setNotice({
        title: t('ナイス！'),
        faces: side === 0 ? ['ok', 'eh'] : ['eh', 'ok'],
      })
    } else {
      sfx.poyon()
      setNotice({
        title: t('ガマン せいこう！'),
        sub: t('おっとっと！ そこは ガマン'),
        faces: side === 0 ? ['oops', 'ok'] : ['ok', 'oops'],
      })
    }
    setPhase('feedback')
    setPhaseMs(0)
  }

  if (phase === 'done' && winner !== null) {
    return (
      <Result
        title={(side) => (side === winner ? t('やったね！ かち！') : t('いい しょうぶ！'))}
        sub={() => `${score[0]} - ${score[1]}`}
        face={(side) => (side === winner ? 'ok' : 'eh')}
        onAgain={onRestart}
      />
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
                {st.ruleChanged ? `${t('チェンジ！')} ` : ''}
                {ruleText(st.rule)}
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
      <Notice data={notice} />
    </div>
  )
}
