/**
 * カクド パズル（画面）。
 * 入射角＝反射角で壁や回転バンパーに跳ね返らせ、障害物を避けてターゲットへ届ける。
 * 失敗した軌道がうすい点線の残像で残る（モンテッソーリ自己訂正）ので、説明ゼロで角度の調整ができる。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '../../core/loop'
import type { Level } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { PHRASES } from '../../core/voiceLines'
import { createZpd, zpdHit, zpdMiss } from '../../core/zpd'
import { usePlay } from '../../shell/playContext'
import { Result } from '../../ui/GameUI'
import {
  aimPreviewPoints,
  aimPreviewWithBounce,
  bankScore,
  CONTEST_STAGES,
  COURT_H,
  COURT_W,
  makeBankStage,
  MAX_ANGLE,
  MAX_TRIES,
  pointOnPolyline,
  reflectorEnds,
  segmentLength,
  SHOOTER_X,
  SHOOTER_Y,
  snapAngleForTarget,
  STAGES,
  traceBankShot,
  WALL_LEFT,
  WALL_RIGHT,
  WALL_TOP,
} from './bank'
import type { Point, ShotTrace } from './bank'
import './bank.css'
import { t } from '../../i18n'

interface Props {
  levels: [Level, Level]
  paused: boolean
  onRestart: () => void
}

const ptsStr = (pts: Point[]) => pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

export function BankGame({ levels, paused, onRestart }: Props) {
  const play = usePlay()
  const contest = play.contest
  const level = levels[0]
  const totalStages = contest ? CONTEST_STAGES : STAGES
  const rng = useMemo(() => (contest ? mulberry32(contest.seed) : mulberry32(Date.now() ^ 0xba9c)), [contest])

  const [stageIdx, setStageIdx] = useState(0)
  const [stage, setStage] = useState(() => makeBankStage(level, 0, rng))
  const [orients, setOrients] = useState<(0 | 1)[]>(() => stage.reflectors.map((r) => r.orient))
  const [angle, setAngle] = useState(0)
  const [tries, setTries] = useState(0)
  const [score, setScore] = useState(0)
  const [zpd, setZpd] = useState(() => createZpd(level === 'chibi' ? 1 : 0))
  const [phase, setPhase] = useState<'aim' | 'flying' | 'hit' | 'demo' | 'done'>('aim')
  const [activeTrace, setActiveTrace] = useState<ShotTrace | null>(null)
  const [ghostPts, setGhostPts] = useState<Point[] | null>(null)
  const [ballDist, setBallDist] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const svgRef = useRef<SVGSVGElement | null>(null)
  const bounceIdxRef = useRef(0)
  const finishedRef = useRef(false)
  const timerRef = useRef(0)

  useEffect(() => {
    speak(PHRASES.bankStart)
    return () => window.clearTimeout(timerRef.current)
  }, [])

  useEffect(() => {
    if (import.meta.env.DEV) {
      ;(window as unknown as { __bank?: unknown }).__bank = { stage, angle, orients, tries, score, phase }
    }
  }, [stage, angle, orients, tries, score, phase])

  const totalLen = activeTrace ? segmentLength(activeTrace.points) : 0
  const ballPos = activeTrace ? pointOnPolyline(activeTrace.points, ballDist) : { x: SHOOTER_X, y: SHOOTER_Y }

  const advanceStage = (nextScore: number) => {
    if (stageIdx + 1 >= totalStages) {
      setPhase('done')
      if (!finishedRef.current) {
        finishedRef.current = true
        play.finish({ value: nextScore })
      }
      return
    }
    const ns = makeBankStage(level, stageIdx + 1, rng)
    setStageIdx((i) => i + 1)
    setStage(ns)
    setOrients(ns.reflectors.map((r) => r.orient))
    setAngle(0)
    setTries(0)
    setGhostPts(null)
    setActiveTrace(null)
    setBallDist(0)
    setToast(null)
    setPhase('aim')
  }

  useFrame((dt) => {
    if (paused || phase !== 'flying' || !activeTrace) return
    const speed = 135
    const nextDist = ballDist + dt * speed
    setBallDist(nextDist)

    // 頂点を通るたびに反射音
    let cum = 0
    for (let i = 1; i < activeTrace.points.length - 1; i++) {
      cum += Math.hypot(
        activeTrace.points[i].x - activeTrace.points[i - 1].x,
        activeTrace.points[i].y - activeTrace.points[i - 1].y,
      )
      if (ballDist < cum && nextDist >= cum) {
        sfx.note(bounceIdxRef.current)
        bounceIdxRef.current += 1
        sfx.haptic(8)
      }
    }

    if (nextDist >= totalLen) {
      if (activeTrace.hitTarget) {
        const gained = bankScore(tries)
        const ns = score + gained
        setScore(ns)
        setZpd((z) => zpdHit(z))
        setPhase('hit')
        sfx.chord()
        sfx.haptic(16)
        speak(PHRASES.bankHit)
        setToast(t('ナイス バンク！ +{0}てん', [gained]))
        timerRef.current = window.setTimeout(() => advanceStage(ns), 1200)
      } else {
        sfx.poyon()
        setGhostPts(activeTrace.points)
        setZpd((z) => zpdMiss(z))
        if (tries >= MAX_TRIES) {
          // 答えの黄金軌道をやさしく実演してから次へ進む
          const demoTrace = traceBankShot(stage, stage.solution.angleDeg, stage.solution.orients, 4)
          setGhostPts(demoTrace.points)
          setOrients(stage.solution.orients)
          setPhase('demo')
          setToast(t('おてほん ラインは こんな感じ！'))
          timerRef.current = window.setTimeout(() => advanceStage(score), 1850)
        } else {
          setToast(activeTrace.hitBlocker ? t('コーンに あたったよ！ かくどを かえよう') : t('おしい！ かべを つかって ねらおう'))
          setActiveTrace(null)
          setBallDist(0)
          setPhase('aim')
        }
      }
    }
  })

  const shoot = () => {
    if (paused || phase !== 'aim') return
    unlockAudio()
    const trace = traceBankShot(stage, angle, orients, 4)
    bounceIdxRef.current = 0
    setTries((n) => n + 1)
    setActiveTrace(trace)
    setBallDist(0)
    setToast(null)
    sfx.pop(0.6)
    sfx.haptic(10)
    setPhase('flying')
  }

  const toggleReflector = (idx: number) => {
    if (paused || phase !== 'aim') return
    unlockAudio()
    sfx.tick()
    setOrients((cur) => cur.map((v, i) => (i === idx ? (v === 0 ? 1 : 0) : v)))
  }

  const aimFromPointer = (clientX: number, clientY: number) => {
    if (paused || phase !== 'aim' || !svgRef.current) return
    const rect = svgRef.current.getBoundingClientRect()
    const x = ((clientX - rect.left) / rect.width) * COURT_W
    const y = ((clientY - rect.top) / rect.height) * COURT_H
    if (y >= SHOOTER_Y - 4) return
    const deg = (Math.atan2(x - SHOOTER_X, SHOOTER_Y - y) * 180) / Math.PI
    const snapRange = level === 'chibi' ? 4 : level === 'kids' ? 2.5 : 0
    setAngle(snapAngleForTarget(stage, deg, orients, snapRange))
  }

  if (phase === 'done') {
    const maxPts = totalStages * 3
    return (
      <Result
        single
        title={() => t('{0}てん！', [score])}
        sub={() => t('かべの はねかえりを よめたよ（{0} / {1}）', [score, maxPts])}
        face={() => (score >= Math.ceil(maxPts * 0.6) ? 'ok' : 'think')}
        onAgain={onRestart}
      />
    )
  }

  const guideLen = stage.guideLen + zpd.scaffold * 16
  const showBounceGuide = level === 'chibi' || level === 'kids' || zpd.scaffold >= 1
  const guidePts = showBounceGuide
    ? aimPreviewWithBounce(stage, angle, orients, Math.max(92, guideLen + 52))
    : aimPreviewPoints(angle, guideLen)

  return (
    <div className="bk-wrap" data-testid="bank-game">
      <div className="bk-top">
        <span className="bk-pill">{t('{0} / {1}', [stageIdx + 1, totalStages])}</span>
        <span className="bk-pill bk-score" data-testid="bank-score">{t('{0}てん', [score])}</span>
        <span className="bk-pill">{t('のこり {0}', [MAX_TRIES - tries])}</span>
      </div>

      <div className={`bk-banner ${phase === 'hit' ? 'is-hit' : ''}`} data-testid="bank-banner">
        {toast ?? (stage.reflectors.length > 0 ? t('バンパーも タップで まわるよ') : t('かべに あてて まとを ねらおう'))}
      </div>

      <div className="bk-board">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${COURT_W} ${COURT_H}`}
          className="bk-svg"
          role="img"
          aria-label={t('バンクショットの コート')}
          onPointerDown={(e) => {
            unlockAudio()
            aimFromPointer(e.clientX, e.clientY)
          }}
          onPointerMove={(e) => {
            if (e.buttons > 0) aimFromPointer(e.clientX, e.clientY)
          }}
        >
          {/* コート本体 */}
          <rect x="0" y="0" width={COURT_W} height={COURT_H} rx="6" fill="var(--court-out)" />
          <rect x={WALL_LEFT} y={WALL_TOP} width={WALL_RIGHT - WALL_LEFT} height={COURT_H - WALL_TOP - 4} rx="3" fill="var(--court)" stroke="var(--surface-2)" strokeWidth="2.5" />
          {/* キッチン帯 */}
          <rect x={WALL_LEFT} y="56" width={WALL_RIGHT - WALL_LEFT} height="28" fill="var(--kitchen)" opacity="0.92" stroke="var(--surface-2)" strokeWidth="1.5" />
          <line x1={WALL_LEFT} y1="70" x2={WALL_RIGHT} y2="70" stroke="var(--ink)" strokeWidth="2.2" strokeDasharray="4 3" />

          {/* 反発クッション壁（左・右・上） */}
          <line x1={WALL_LEFT} y1={WALL_TOP} x2={WALL_LEFT} y2={COURT_H - 6} stroke="var(--lime)" strokeWidth="4" strokeLinecap="round" />
          <line x1={WALL_RIGHT} y1={WALL_TOP} x2={WALL_RIGHT} y2={COURT_H - 6} stroke="var(--lime)" strokeWidth="4" strokeLinecap="round" />
          <line x1={WALL_LEFT} y1={WALL_TOP} x2={WALL_RIGHT} y2={WALL_TOP} stroke="var(--lime)" strokeWidth="4" strokeLinecap="round" />

          {/* 前回の軌道（またはお手本） */}
          {ghostPts && (
            <polyline
              points={ptsStr(ghostPts)}
              fill="none"
              stroke={phase === 'demo' ? 'var(--sunny)' : 'var(--surface-2)'}
              strokeWidth={phase === 'demo' ? '2.6' : '1.8'}
              strokeDasharray="3 3"
              opacity={phase === 'demo' ? '0.95' : '0.6'}
            />
          )}

          {/* ねらいの点線ガイド */}
          {phase === 'aim' && (
            <polyline
              points={ptsStr(guidePts)}
              fill="none"
              stroke="var(--sunny)"
              strokeWidth="2.4"
              strokeDasharray="2 4"
              strokeLinecap="round"
            />
          )}

          {/* ターゲットのまと */}
          <g data-testid="bank-target">
            <circle cx={stage.target.x} cy={stage.target.y} r={stage.target.r} fill="var(--sunny)" stroke="var(--ink)" strokeWidth="2.8" />
            <circle cx={stage.target.x} cy={stage.target.y} r={stage.target.r * 0.56} fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.8" />
            <circle cx={stage.target.x} cy={stage.target.y} r={stage.target.r * 0.25} fill="var(--cherry)" />
          </g>

          {/* 障害物コーン */}
          {stage.blockers.map((b, i) => (
            <g key={i}>
              <circle cx={b.x} cy={b.y} r={b.r} fill="var(--cherry)" stroke="var(--ink)" strokeWidth="2.5" />
              <path d={`M ${b.x - 4} ${b.y - 4} L ${b.x + 4} ${b.y + 4} M ${b.x + 4} ${b.y - 4} L ${b.x - 4} ${b.y + 4}`} stroke="var(--surface-2)" strokeWidth="2.2" strokeLinecap="round" />
            </g>
          ))}

          {/* 回転バンパー（おとな・せんしゅ） */}
          {stage.reflectors.map((r, i) => {
            const [a, b] = reflectorEnds({ ...r, orient: orients[i] ?? r.orient })
            return (
              <g
                key={r.id}
                className="bk-reflector"
                onPointerDown={(e) => {
                  e.stopPropagation()
                  toggleReflector(i)
                }}
                data-testid={`bank-ref-${i}`}
              >
                <circle cx={r.x} cy={r.y} r="13" fill="var(--surface-2)" opacity="0.22" />
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--ink)" strokeWidth="7" strokeLinecap="round" />
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="var(--p0)" strokeWidth="4" strokeLinecap="round" />
                <circle cx={r.x} cy={r.y} r="3" fill="var(--surface-2)" stroke="var(--ink)" strokeWidth="1.6" />
              </g>
            )
          })}

          {/* パドル（発射台） */}
          <g transform={`translate(${SHOOTER_X} ${SHOOTER_Y}) rotate(${angle})`}>
            <rect x="-11" y="-4" width="22" height="8" rx="4" fill="var(--p0)" stroke="var(--ink)" strokeWidth="2.4" />
          </g>

          {/* ボール */}
          <circle cx={ballPos.x} cy={ballPos.y} r="4.6" fill="var(--lime)" stroke="var(--ink)" strokeWidth="2" />
        </svg>
      </div>

      <div className="bk-controls">
        <button
          type="button"
          className="btn btn-small bk-step"
          disabled={phase !== 'aim'}
          aria-label={t('ひだりへ')}
          onClick={() => {
            unlockAudio()
            sfx.tick()
            setAngle((a) => Math.max(-MAX_ANGLE, a - 2))
          }}
        >
          ◀
        </button>
        <button
          type="button"
          className="btn btn-go bk-shoot"
          disabled={phase !== 'aim'}
          onClick={shoot}
          data-testid="bank-shoot"
        >
          {t('うつ！')}
        </button>
        <button
          type="button"
          className="btn btn-small bk-step"
          disabled={phase !== 'aim'}
          aria-label={t('みぎへ')}
          onClick={() => {
            unlockAudio()
            sfx.tick()
            setAngle((a) => Math.min(MAX_ANGLE, a + 2))
          }}
        >
          ▶
        </button>
      </div>
    </div>
  )
}
