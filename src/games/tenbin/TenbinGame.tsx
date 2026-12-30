/**
 * ピクルくんの てんびん（画面）。
 * 数字や「+ / =」記号を使わず、穴あきボールとシーソーの傾き・ペンタトニック音階だけで
 * 数感覚・補数・マイナスの風船・ミステリー玉「？」を体験できる。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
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
  CONTEST_ROUNDS,
  isBalanced,
  makeTenbinRound,
  rightTotalOf,
  ROUNDS,
  scoreRound,
  tiltAngle,
  TOKENS,
} from './tenbin'
import type { TokenKind } from './tenbin'
import './tenbin.css'
import { t } from '../../i18n'

interface Props {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

/** CUD 4重冗長ボール／風船 SVG（色 × 形 × ドット数 × サイズ） */
function WeightToken({ kind, mystery, size = 44 }: { kind?: TokenKind; mystery?: boolean; size?: number }) {
  if (mystery) {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="tb-tok tb-tok-mystery">
        <polygon points="24,3 30,17 45,18 33,28 37,43 24,35 11,43 15,28 3,18 18,17" fill="var(--sunny)" stroke="var(--ink)" strokeWidth="3" strokeLinejoin="round" />
        <text x="24" y="30" textAnchor="middle" fontSize="18" fontWeight="900" fill="var(--ink)">?</text>
      </svg>
    )
  }
  const def = TOKENS[kind ?? 'w1']
  if (def.shape === 'circle') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="tb-tok">
        <circle cx="24" cy="24" r="16" fill="var(--lime)" stroke="var(--ink)" strokeWidth="3" />
        <circle cx="24" cy="24" r="4" fill="var(--ink)" />
      </svg>
    )
  }
  if (def.shape === 'square') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="tb-tok">
        <rect x="6" y="8" width="36" height="32" rx="9" fill="var(--p1)" stroke="var(--ink)" strokeWidth="3" />
        <circle cx="17" cy="24" r="3.6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.6" />
        <circle cx="31" cy="24" r="3.6" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.6" />
      </svg>
    )
  }
  if (def.shape === 'paddle') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="tb-tok">
        <rect x="20" y="34" width="8" height="11" rx="3" fill="var(--ink)" />
        <rect x="8" y="5" width="32" height="31" rx="11" fill="var(--p0)" stroke="var(--ink)" strokeWidth="3" />
        <circle cx="24" cy="14" r="3.2" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.5" />
        <circle cx="17" cy="26" r="3.2" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.5" />
        <circle cx="31" cy="26" r="3.2" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.5" />
      </svg>
    )
  }
  if (def.shape === 'melon') {
    return (
      <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="tb-tok">
        <circle cx="24" cy="24" r="20" fill="var(--pk-body)" stroke="var(--ink)" strokeWidth="3" />
        <path d="M10 18 Q24 12 38 18" fill="none" stroke="var(--surface-2)" strokeWidth="2.5" opacity="0.55" />
        {[
          [16, 16],
          [32, 16],
          [24, 24],
          [16, 32],
          [32, 32],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="3" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.4" />
        ))}
      </svg>
    )
  }
  // balloon (lift1 / lift2)
  const isTwo = def.dots === 2
  return (
    <svg viewBox="0 0 48 48" width={size} height={size} aria-hidden="true" className="tb-tok tb-tok-lift">
      <line x1="24" y1="32" x2="24" y2="45" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" />
      <ellipse cx="24" cy="19" rx="15" ry="14" fill="var(--pink)" stroke="var(--ink)" strokeWidth="3" />
      {isTwo ? (
        <>
          <polygon points="18,12 13,22 23,22" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
          <polygon points="30,12 25,22 35,22" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
        </>
      ) : (
        <polygon points="24,10 18,22 30,22" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.6" strokeLinejoin="round" />
      )}
    </svg>
  )
}

export function TenbinGame({ levels, paused, onRestart }: Props) {
  const play = usePlay()
  const contest = play.contest
  const level = levels[0]
  const totalRounds = contest ? CONTEST_ROUNDS : ROUNDS
  const rng = useMemo(() => (contest ? mulberry32(contest.seed) : mulberry32(Date.now() ^ 0x51a7)), [contest])

  const [roundIdx, setRoundIdx] = useState(0)
  const [round, setRound] = useState(() => makeTenbinRound(level, 0, rng))
  const [placed, setPlaced] = useState<TokenKind[]>([])
  const [actions, setActions] = useState(0)
  const [score, setScore] = useState(0)
  const [zpd, setZpd] = useState(() => createZpd(level === 'chibi' ? 1 : 0))
  const [phase, setPhase] = useState<'play' | 'clear' | 'done'>('play')
  const [toast, setToast] = useState<string | null>(null)
  const [angle, setAngle] = useState(() => tiltAngle(round.leftTotal, rightTotalOf(round, [])))
  const [roundElapsed, setRoundElapsed] = useState(0)
  const holdRef = useRef(0)
  const finishedRef = useRef(false)
  const roundTimerRef = useRef(0)

  const rightTotal = rightTotalOf(round, placed)
  const targetAngle = tiltAngle(round.leftTotal, rightTotal)
  const balanced = isBalanced(round, placed)

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as { __tenbin?: unknown }).__tenbin = { round, placed, rightTotal, score, phase }
    }
  }, [round, placed, rightTotal, score, phase])

  useEffect(() => {
    speak(PHRASES.tenbinStart)
    return () => window.clearTimeout(roundTimerRef.current)
  }, [])

  useFrame((dt) => {
    if (paused || phase === 'done') return
    setRoundElapsed((e) => Math.min(5000, e + dt * 1000))
    // バネ減衰のように滑らかに傾きを補間
    setAngle((cur) => {
      const next = cur + (targetAngle - cur) * Math.min(1, dt * 10)
      return Math.abs(next - targetAngle) < 0.08 ? targetAngle : next
    })
    if (phase === 'play' && balanced) {
      holdRef.current += dt * 1000
      if (holdRef.current >= 460) {
        holdRef.current = 0
        const gained = scoreRound(level, actions, round.exampleSolution.length)
        const nextScore = score + gained
        setScore(nextScore)
        setZpd((z) => zpdHit(z))
        setPhase('clear')
        sfx.chord()
        sfx.haptic(16)
        speak(PHRASES.tenbinFit)
        setToast(t('ピタッ！ +{0}てん', [gained]))
        roundTimerRef.current = window.setTimeout(() => {
          setToast(null)
          if (roundIdx + 1 >= totalRounds) {
            setPhase('done')
            if (!finishedRef.current) {
              finishedRef.current = true
              play.finish({ value: nextScore })
            }
          } else {
            const nr = makeTenbinRound(level, roundIdx + 1, rng)
            setRoundIdx((i) => i + 1)
            setRound(nr)
            setPlaced([])
            setActions(0)
            setRoundElapsed(0)
            setPhase('play')
          }
        }, 1250)
      }
    } else {
      holdRef.current = 0
    }
  })

  const addPiece = (k: TokenKind) => {
    if (paused || phase !== 'play' || !touchGuardReady(roundElapsed)) return
    unlockAudio()
    if (placed.length >= round.maxPieces) {
      sfx.poyon()
      setToast(t('うえの ボールを タップして おろせるよ'))
      setZpd((z) => zpdMiss(z))
      return
    }
    const next = [...placed, k]
    setPlaced(next)
    setActions((a) => a + 1)
    setToast(null)
    const step = TOKENS[k].weight > 0 ? TOKENS[k].weight - 1 : 0
    sfx.note(step)
    sfx.haptic(10)
  }

  const removePiece = (idx: number) => {
    if (paused || phase !== 'play') return
    unlockAudio()
    setPlaced((cur) => cur.filter((_, i) => i !== idx))
    setToast(null)
    sfx.poyon()
    sfx.haptic(8)
  }

  const removeLastPiece = () => {
    if (paused || phase !== 'play') return
    unlockAudio()
    setPlaced((cur) => (cur.length > 0 ? cur.slice(0, -1) : cur))
    setToast(null)
    sfx.poyon()
    sfx.haptic(8)
  }

  if (phase === 'done') {
    const maxPts = totalRounds * 3
    return (
      <Result
        single
        title={() => t('{0}てん！', [score])}
        sub={() => t('{0} / {1} てん ぴったり つりあったよ', [score, maxPts])}
        face={() => (score >= maxPts - 2 ? 'ok' : 'think')}
        onAgain={onRestart}
      />
    )
  }

  const showNotches = round.showNotches || zpd.scaffold >= 1
  const hintWord =
    balanced
      ? t('ピタッ！ そのまま…')
      : rightTotal < round.leftTotal
        ? t('みぎを すこし おもく しよう')
        : t('みぎを すこし かるく しよう')

  return (
    <div className="tb-wrap" data-testid="tenbin-game">
      <div className="tb-top">
        <span className="tb-pill">{t('{0} / {1}', [roundIdx + 1, totalRounds])}</span>
        <span className="tb-pill tb-score" data-testid="tenbin-score">{t('{0}てん', [score])}</span>
      </div>

      <div className="tb-stage">
        <div className="tb-pikuru">
          <PikuruCut art={balanced || phase === 'clear' ? 'ok' : 'think'} height={88} />
        </div>

        <div className={`tb-hint ${balanced ? 'is-ok' : ''}`} data-testid="tenbin-hint">
          {!toast && !balanced && (
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="tb-hint-ico">
              {rightTotal < round.leftTotal ? (
                <path d="M12 5v14M7 14l5 5 5-5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              ) : (
                <path d="M12 19V5M7 10l5-5 5 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              )}
            </svg>
          )}
          <span>{toast ?? hintWord}</span>
        </div>

        {/* シーソー本体 */}
        <div className="tb-seesaw" aria-label={t('てんびん')}>
          <div className="tb-beam" style={{ transform: `rotate(${angle.toFixed(2)}deg)` }}>
            {showNotches && (
              <div className="tb-notches" aria-hidden="true">
                {Array.from({ length: 7 }).map((_, i) => (
                  <i key={i} />
                ))}
              </div>
            )}

            {/* 左皿（お題） */}
            <div className="tb-tray tb-tray-left" data-testid="tenbin-left">
              {round.mysteryWeight !== null && (
                <div className="tb-slot">
                  {phase === 'clear' ? (
                    <span className="tb-reveal">{round.mysteryWeight}</span>
                  ) : (
                    <WeightToken mystery size={46} />
                  )}
                </div>
              )}
              {round.leftItems.map((k, i) => (
                <div className="tb-slot" key={`l-${i}`}>
                  <WeightToken kind={k} size={42} />
                </div>
              ))}
            </div>

            {/* 右皿（プレイヤー操作） */}
            <div className="tb-tray tb-tray-right" data-testid="tenbin-right">
              {round.rightLocked.map((k, i) => (
                <div className="tb-slot is-locked" key={`rl-${i}`} title={t('はずせない')}>
                  <WeightToken kind={k} size={40} />
                </div>
              ))}
              {placed.map((k, i) => (
                <button
                  key={`rp-${i}`}
                  type="button"
                  className="tb-placed-btn"
                  aria-label={t('おろす')}
                  onClick={() => removePiece(i)}
                  data-testid={`tenbin-placed-${i}`}
                >
                  <WeightToken kind={k} size={42} />
                </button>
              ))}
              {placed.length === 0 && round.rightLocked.length === 0 && (
                <span className="tb-drop-dot" aria-hidden="true" />
              )}
            </div>
          </div>
          <div className="tb-fulcrum" aria-hidden="true" />
        </div>

        <div className="tb-cap">
          {t('のせられる かず：{0} / {1}', [placed.length, round.maxPieces])}
        </div>
      </div>

      {/* 下の持ち駒トレイ */}
      <div className="tb-dock-wrap">
        <div className="tb-dock" role="group" aria-label={t('ボールを えらぶ')}>
          {round.inventory.map((k) => {
            const def = TOKENS[k]
            const isLift = def.weight < 0
            return (
              <button
                key={k}
                type="button"
                className={`tb-inv-btn ${isLift ? 'is-lift' : ''}`}
                onClick={() => addPiece(k)}
                disabled={phase !== 'play'}
                data-testid={`tenbin-add-${k}`}
                aria-label={isLift ? t('かるくする ふうせん {0}', [Math.abs(def.weight)]) : t('おもさ {0}', [def.weight])}
              >
                <WeightToken kind={k} size={48} />
                <span className="tb-inv-lbl">
                  {isLift ? t('↑ かるく') : t('● {0}', [def.dots])}
                </span>
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="btn tb-undo-btn"
          disabled={phase !== 'play' || placed.length === 0}
          onClick={removeLastPiece}
          data-testid="tenbin-undo"
          aria-label={t('1つ もどす')}
        >
          ↩ {t('1つ もどす')}
        </button>
      </div>
    </div>
  )
}
