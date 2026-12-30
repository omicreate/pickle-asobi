/**
 * まねっこ メロディ（画面）。
 * 4または6つの大きなコートパッドが Cメジャペンタトニックの音階と形・模様で光る。
 * 文字が読めなくても1手目の実演だけで即スタートでき、逆順・鏡面変換へ自然にステップアップ。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '../../core/loop'
import type { Level } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { PHRASES } from '../../core/voiceLines'
import { createZpd, touchGuardReady, zpdHit, zpdMiss } from '../../core/zpd'
import { usePlay } from '../../shell/playContext'
import { Result } from '../../ui/GameUI'
import { PikuruCut } from '../../ui/pikuruArt'
import {
  ALL_PADS,
  checkPadTap,
  CHIBI_MAX_STAGES,
  CONTEST_MAX_STAGES,
  initialLives,
  makeMelodyStage,
  MAX_STAGES,
} from './melody'
import type { MelodyStage, PadShape } from './melody'
import './melody.css'
import { t } from '../../i18n'

interface Props {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

/** CUD 4重冗長パッド図形（色 × 形 × 模様） */
function PadMark({ shape, pattern }: { shape: PadShape; pattern: string }) {
  return (
    <svg viewBox="0 0 64 64" width="52" height="52" aria-hidden="true" className="ml-mark">
      {pattern === 'stripes' && (
        <path d="M4 16H60M4 32H60M4 48H60" stroke="var(--ink)" strokeWidth="2.5" opacity="0.22" />
      )}
      {pattern === 'dots' && (
        <g fill="var(--ink)" opacity="0.2">
          <circle cx="14" cy="14" r="3" />
          <circle cx="50" cy="14" r="3" />
          <circle cx="14" cy="50" r="3" />
          <circle cx="50" cy="50" r="3" />
        </g>
      )}
      {pattern === 'grid' && (
        <path d="M22 4V60M42 4V60M4 22H60M4 42H60" stroke="var(--ink)" strokeWidth="2" opacity="0.18" />
      )}
      {pattern === 'diag' && (
        <path d="M8 56L56 8M28 56L56 28M8 36L36 8" stroke="var(--ink)" strokeWidth="2.5" opacity="0.2" />
      )}
      {shape === 'circle' && <circle cx="32" cy="32" r="18" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="4" />}
      {shape === 'triangle' && <polygon points="32,12 52,48 12,48" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />}
      {shape === 'square' && <rect x="14" y="14" width="36" height="36" rx="6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="4" />}
      {shape === 'star' && <polygon points="32,10 38,24 54,25 42,35 46,50 32,42 18,50 22,35 10,25 26,24" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="3.5" strokeLinejoin="round" />}
      {shape === 'diamond' && <polygon points="32,10 52,32 32,54 12,32" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />}
      {shape === 'hex' && <polygon points="32,10 51,21 51,43 32,54 13,43 13,21" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="4" strokeLinejoin="round" />}
    </svg>
  )
}

export function MelodyGame({ levels, paused, onRestart }: Props) {
  const play = usePlay()
  const contest = play.contest
  const level = levels[0]
  const maxStages = contest ? CONTEST_MAX_STAGES : level === 'chibi' ? CHIBI_MAX_STAGES : MAX_STAGES
  const rng = useMemo(() => (contest ? mulberry32(contest.seed) : mulberry32(Date.now() ^ 0x3e10)), [contest])

  const [stageNo, setStageNo] = useState(1)
  const [stage, setStage] = useState<MelodyStage>(() => makeMelodyStage(level, 1, rng))
  const [cleared, setCleared] = useState(0)
  const [lives, setLives] = useState(() => initialLives(level))
  const [zpd, setZpd] = useState(() => createZpd(level === 'chibi' ? 1 : 0))
  const [phase, setPhase] = useState<'demo' | 'input' | 'clear' | 'slip' | 'done'>('demo')
  const [litPad, setLitPad] = useState<number | null>(null)
  const [progress, setProgress] = useState(0)
  const [combo, setCombo] = useState(0)
  const [inputElapsed, setInputElapsed] = useState(0)
  const [notice, setNotice] = useState<string | null>(null)
  const finishedRef = useRef(false)
  const timersRef = useRef<number[]>([])

  const clearTimers = useCallback(() => {
    for (const id of timersRef.current) window.clearTimeout(id)
    timersRef.current = []
  }, [])

  const playDemo = useCallback(
    (st: MelodyStage, slowFactor = 1) => {
      clearTimers()
      setPhase('demo')
      setProgress(0)
      setLitPad(null)
      setInputElapsed(0)
      const step = Math.round(st.stepMs * slowFactor)
      const lead = 420
      st.sequence.forEach((padIdx, i) => {
        const tOn = window.setTimeout(() => {
          setLitPad(padIdx)
          sfx.note(ALL_PADS[padIdx].note, Math.max(0.18, step / 1400))
        }, lead + i * step)
        const tOff = window.setTimeout(() => {
          setLitPad((cur) => (cur === padIdx ? null : cur))
        }, lead + i * step + Math.round(step * 0.65))
        timersRef.current.push(tOn, tOff)
      })
      const tDone = window.setTimeout(() => {
        setLitPad(null)
        setPhase('input')
        setInputElapsed(0)
      }, lead + st.sequence.length * step + 160)
      timersRef.current.push(tDone)
    },
    [clearTimers],
  )

  useEffect(() => {
    speak(stage.rule === 'reverse' ? PHRASES.melodyReverse : stage.rule === 'mirror' ? PHRASES.melodyMirror : PHRASES.melodyForward)
    playDemo(stage, zpd.scaffold >= 1 ? 1.18 : 1)
    return clearTimers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stage])

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as { __melody?: unknown }).__melody = { stage, phase, cleared, progress, lives }
    }
  }, [stage, phase, cleared, progress, lives])

  useFrame((dt) => {
    if (paused || phase !== 'input') return
    setInputElapsed((e) => Math.min(5000, e + dt * 1000))
  })

  const endGame = useCallback(
    (scoreVal: number) => {
      clearTimers()
      setPhase('done')
      if (!finishedRef.current) {
        finishedRef.current = true
        play.finish({ value: scoreVal })
      }
    },
    [clearTimers, play],
  )

  const onTapPad = (padIdx: number) => {
    if (paused || phase !== 'input' || !touchGuardReady(inputElapsed)) return
    unlockAudio()
    setLitPad(padIdx)
    const tOff = window.setTimeout(() => setLitPad((cur) => (cur === padIdx ? null : cur)), 170)
    timersRef.current.push(tOff)

    const outcome = checkPadTap(stage.expected, progress, padIdx)
    if (outcome === 'continue') {
      sfx.note(ALL_PADS[padIdx].note)
      sfx.haptic(10)
      setProgress((p) => p + 1)
      return
    }
    if (outcome === 'stage-clear') {
      sfx.note(ALL_PADS[padIdx].note)
      sfx.chord()
      sfx.haptic(16)
      const nextCleared = cleared + 1
      const nextCombo = combo + 1
      setCleared(nextCleared)
      setCombo(nextCombo)
      setZpd((z) => zpdHit(z))
      setPhase('clear')
      setNotice(nextCombo >= 2 ? t('バッチリ！ {0}れんぞく', [nextCombo]) : t('バッチリ！'))
      const tNext = window.setTimeout(() => {
        setNotice(null)
        if (nextCleared >= maxStages) {
          endGame(nextCleared)
          return
        }
        const nextNo = stageNo + 1
        setStageNo(nextNo)
        setStage(makeMelodyStage(level, nextNo, rng))
      }, 950)
      timersRef.current.push(tNext)
      return
    }
    // slip: 泣かせない優しいリカバー演出（poyon）
    sfx.poyon()
    sfx.haptic(12)
    setZpd((z) => zpdMiss(z))
    setCombo(0)
    const nextLives = lives - 1
    setLives(nextLives)
    setPhase('slip')
    setNotice(nextLives > 0 ? t('おっとっと！ もういちど きいてみよう') : t('ここまで！ よく おぼえたね'))
    const tSlip = window.setTimeout(() => {
      setNotice(null)
      if (nextLives <= 0) {
        endGame(cleared)
      } else {
        playDemo(stage, 1.2)
      }
    }, 1050)
    timersRef.current.push(tSlip)
  }

  if (phase === 'done') {
    return (
      <Result
        single
        title={() => t('{0}かい クリア！', [cleared])}
        sub={() => t('おとと じゅんばんを しっかり おぼえたよ')}
        face={() => (cleared >= 3 ? 'ok' : 'think')}
        onAgain={onRestart}
      />
    )
  }

  const pads = ALL_PADS.slice(0, stage.padCount)
  const ruleLabel =
    stage.rule === 'reverse'
      ? t('ぎゃくから おしてね！')
      : stage.rule === 'mirror'
        ? t('さゆう かがみで おしてね！')
        : phase === 'demo'
          ? t('よく みて・きいてね')
          : t('おなじ じゅんで タッチ！')

  return (
    <div className="ml-wrap" data-testid="melody-game">
      <div className="ml-top">
        <span className="ml-pill" data-testid="melody-cleared">{t('クリア {0}', [cleared])}</span>
        <span className="ml-pill">{t('{0}て', [stage.sequence.length])}</span>
        <span className="ml-pill ml-hearts" aria-label={t('のこり')}>
          {Array.from({ length: Math.max(0, lives) }).map((_, i) => (
            <i key={i} className="ml-heart" />
          ))}
        </span>
      </div>

      <div className="ml-head">
        <PikuruCut art={phase === 'clear' ? 'ok' : phase === 'slip' ? 'oops' : 'think'} height={80} />
        <div className={`ml-rule ml-rule-${stage.rule}`} data-testid="melody-rule">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" className="ml-rule-ico">
            {stage.rule === 'reverse' ? (
              <path d="M19 14H8a4 4 0 0 1 0-8h6M10 10l-4 4 4 4" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            ) : stage.rule === 'mirror' ? (
              <path d="M12 4v16M8 8l-4 4 4 4M16 8l4 4-4 4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            ) : (
              <path d="M5 12h14M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            )}
          </svg>
          <span>{notice ?? ruleLabel}</span>
        </div>
      </div>

      <div className="ml-dots" aria-hidden="true">
        {stage.expected.map((_, i) => (
          <i key={i} className={i < progress ? 'is-done' : ''} />
        ))}
      </div>

      <div className={`ml-grid ml-grid-${stage.padCount}`} role="group" aria-label={t('おとの パッド')}>
        {pads.map((p) => {
          const isLit = litPad === p.index
          return (
            <button
              key={p.index}
              type="button"
              className={`ml-pad ${isLit ? 'is-lit' : ''}`}
              style={{ background: `var(${p.colorVar})` }}
              onPointerDown={() => onTapPad(p.index)}
              disabled={phase !== 'input'}
              data-testid={`melody-pad-${p.index}`}
              aria-label={t('パッド {0}', [p.index + 1])}
            >
              <PadMark shape={p.shape} pattern={p.pattern} />
            </button>
          )
        })}
      </div>

      <div className="ml-actions">
        <button
          type="button"
          className="btn btn-small"
          disabled={phase !== 'input'}
          onClick={() => {
            unlockAudio()
            playDemo(stage, 1.15)
          }}
          data-testid="melody-replay"
        >
          {t('もういちど きく')}
        </button>
      </div>
    </div>
  )
}
