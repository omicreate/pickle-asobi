/**
 * ラリーの画面。次の4つで使う：
 *   versus …… ラリーたいけつ（2人）／ピクルくんとラリー（cpu＝上はピクルくん）
 *   dink …… ディンクでつなごう（2人で協力）
 *   target …… ねらってショット（ひとりで。上はボールマシン）
 * 2人で遊ぶときは、指を置いた場所（上半分か下半分か）で持ち主を決める。ひとりのときは、どの指も下の人。
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PointerEvent } from 'react'
import { useFrame } from '../../core/loop'
import { LEVEL_INFO, SIDE_NAME, other } from '../../core/players'
import type { Level, Side } from '../../core/players'
import { sfx, unlockAudio } from '../../core/sound'
import { speak } from '../../core/speak'
import { PHRASES } from '../../core/voiceLines'
import { Half, useStage } from '../../core/Stage'
import { load, save } from '../../core/storage'
import { Notice, Result, Scores } from '../../ui/GameUI'
import type { NoticeData } from '../../ui/GameUI'
import { Pikuru } from '../../ui/Pikuru'
import type { Face } from '../../ui/Pikuru'
import { PikuruCut } from '../../ui/pikuruArt'
import { mulberry32 } from '../../core/rng'
import { usePlay } from '../../shell/playContext'
import { href } from '../../shell/route'
import { Cpu, CPU_SKILL } from './cpu'
import type { CpuStyle } from './cpu'
import { drawRally, makeView, toWorld } from './draw'
import { RallyEngine } from './engine'
import type { Kind, Scoring, ShotMiss } from './engine'
import { REASON_TEXT } from './rules'
import type { RuleMode } from './rules'
import { SHOTS } from './targets'
import './rally.css'
import { t } from '../../i18n'

interface Props {
  kind: Kind
  levels: [Level, Level]
  mode: RuleMode
  target: number
  scoring?: Scoring
  /** 上の人をピクルくん（コンピューター）にする */
  cpu?: boolean
  cpuStyle?: CpuStyle
  paused: boolean
  onRestart: () => void
}

const DINK_BEST = 'dink-best'
/** ラリーたいけつで、サーブの人が これだけ さわらないと「ひとりなら ピクルくんと」を出す（秒） */
const LONELY_WAIT = 6
/** ラリーの回数を画面に出しはじめる回数と、「ナイス ラリー！」と知らせる回数 */
const RALLY_SHOW = 3
const RALLY_CHEER = [10, 20, 30, 50]
const targetBest = (lv: Level) => `target-best-${lv}`

const MISS_TEXT: Record<ShotMiss, { title: string; sub: string }> = {
  zone: { title: t('おしい！'), sub: t('まとの そとに おちたよ') },
  out: { title: t('アウト！'), sub: t('コートの そとに でたよ') },
  'double-bounce': { title: t('2かい はねた！'), sub: t('2かい はねる まえに かえそう') },
  'two-bounce': { title: t('2バウンドルール！'), sub: t('3きゅうめは 1かい はねてから うつ') },
}

export function RallyGame({ kind, levels, mode, target, scoring, cpu = false, cpuStyle = 'balance', paused, onRestart }: Props) {
  const stage = useStage()
  const play = usePlay()
  // じゅんばんモード（ねらってショット）：みんな同じ球の並び
  const contest = kind === 'target' ? play.contest : undefined
  const solo = cpu || kind === 'target'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engine = useMemo(
    () => new RallyEngine({ kind, mode, levels, target, scoring, cpu: cpu ? 1 : undefined, rand: contest ? mulberry32(contest.seed) : undefined }),
    [kind, mode, levels, target, scoring, cpu, contest],
  )
  const pikuru = useMemo(() => (cpu ? new Cpu(1, CPU_SKILL[levels[1]], Math.random, cpuStyle) : null), [cpu, levels, cpuStyle])
  const view = useMemo(() => makeView(stage.w, stage.h, kind === 'target' ? 1.3 : 0, solo ? 0.11 : 0), [stage.w, stage.h, kind, solo])
  const pointers = useRef(new Map<number, Side>())
  const owner = useRef<[number | null, number | null]>([null, null])
  const noticeTimer = useRef(0)
  const hitStopRef = useRef(0)
  const reduceMotion = useMemo(() => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  /** サーブの人が さわらずに待っている時間（ひとりで ラリーたいけつ を開いた人に、ピクルくんを すすめる） */
  const serveIdle = useRef(0)
  const [lonely, setLonely] = useState(false)
  /** たいけつ：今のラリーで打った回数と、この試合で いちばん続いた回数 */
  const [rally, setRally] = useState({ now: 0, best: 0 })
  /** 振りメーター（URL に ?meter をつけたときだけ）。人が実際にどれくらいの速さで振るかを測る。どこにも送らない */
  const meter = useMemo(() => new URLSearchParams(window.location.search).has('meter'), [])
  const [swings, setSwings] = useState<MeterRow[]>([])
  const rallyRef = useRef({ now: 0, best: 0 })
  const setRallyBoth = (now: number) => {
    rallyRef.current = { now, best: Math.max(rallyRef.current.best, now) }
    setRally(rallyRef.current)
  }

  const [score, setScore] = useState<[number, number]>([0, 0])
  const [notice, setNotice] = useState<NoticeData | null>(null)
  const [phase, setPhase] = useState(engine.phase)
  const [server, setServer] = useState<Side>(0)
  const [call, setCall] = useState('')
  const [dink, setDink] = useState({ count: 0, best: load<number>(DINK_BEST, 0) })
  const [shots, setShots] = useState({ index: 0, hits: 0, label: '', best: load<number>(targetBest(levels[0]), 0) })
  const [over, setOver] = useState<{ winner: Side | null } | null>(null)
  /** ピクルくん（審判・相手・マシンの係）の表情。しばらくすると「かんがえる」に戻る */
  const [pkFace, setPkFace] = useState<Face>('think')
  const pkTimer = useRef(0)
  const react = (face: Face, seconds = 1.8) => {
    setPkFace(face)
    pkTimer.current = seconds
  }
  /** 審判のピクルくんを出すか（2人で遊ぶラリーとディンク） */
  const umpire = !solo

  const showLanding = levels.some((l) => LEVEL_INFO[l].assist > 0) || kind === 'dink'
  /** 得点した側の名前（ひとりのときは「あなた」と「ピクルくん」） */
  const name = (s: Side) => (cpu ? (s === 0 ? t('あなた') : t('ピクルくん')) : SIDE_NAME[s])

  // 開発中とテスト（Playwright）だけ、進行を外から見られるようにする
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __rally?: RallyEngine }).__rally = engine
  }, [engine])

  // canvas の大きさ（高精細の画面でもぼやけないように）
  useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    c.width = Math.round(stage.w * dpr)
    c.height = Math.round(stage.h * dpr)
    c.style.width = `${stage.w}px`
    c.style.height = `${stage.h}px`
    c.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
  }, [stage.w, stage.h])

  /** 知らせを出す。ひとりのときは自分の側だけ（向きを回さない） */
  const flash = (data: NoticeData, seconds: number) => {
    setNotice(solo ? { ...data, only: 0, faces: undefined, face: data.faces?.[0] ?? data.face } : data)
    noticeTimer.current = seconds
  }

  useFrame((dt) => {
    if (!paused) {
      if (noticeTimer.current > 0) {
        noticeTimer.current -= dt
        if (noticeTimer.current <= 0) setNotice(null)
      }
      if (pkTimer.current > 0) {
        pkTimer.current -= dt
        if (pkTimer.current <= 0) setPkFace('think')
      }
      pikuru?.update(engine, dt)
      if (hitStopRef.current > 0) {
        hitStopRef.current -= dt
      } else {
        if (kind === 'versus' && !cpu) {
          const waiting = engine.phase === 'serve' && !engine.fingers[engine.server].active
          serveIdle.current = waiting ? serveIdle.current + dt : 0
          const show = serveIdle.current > LONELY_WAIT
          if (show !== lonely) setLonely(show)
        }
        for (const ev of engine.step(dt)) {
          switch (ev.type) {
            case 'countdown':
              sfx.tick()
              flash({ title: String(ev.n), big: true }, 0.9)
              break
            case 'serve':
              setRallyBoth(0)
              setServer(ev.server)
              setCall(engine.sideout() ? engine.scoreCall() : '')
              if (kind === 'versus') sfx.go()
              break
            case 'feed':
              setShots((s) => ({ ...s, index: ev.index, label: ev.zone.label }))
              break
            case 'hit':
              sfx.hit(ev.shotKind === 'smash' ? Math.max(ev.power, 1.05) : ev.power)
              if (!reduceMotion && ev.power > 0.3) {
                hitStopRef.current = ev.shotKind === 'smash' ? 0.075 : ev.shotKind === 'drive' && ev.power > 0.62 ? 0.045 : ev.power > 0.85 ? 0.058 : 0.032
              }
            if (meter && ev.side === 0 && ev.swing > 0) setSwings((r) => [{ px: ev.swing * view.scale, ms: ev.swing, power: ev.power, serve: engine.state.shot === 0 }, ...r].slice(0, 8))
            if (kind === 'versus') {
              const n = rallyRef.current.now + 1
              setRallyBoth(n)
              if (RALLY_CHEER.includes(n)) {
                sfx.ok()
                flash({ title: t('ナイス ラリー！'), sub: t('{0}かい つづいた', [n]), face: 'ok' }, 1.1)
                if (!cpu) react('ok', 1.1)
              }
            }
            break
          case 'bounce':
            sfx.bounce()
            break
          case 'point': {
            sfx.whistle()
            const why = REASON_TEXT[ev.fault.reason]
            const faces: [NoticeData['face'], NoticeData['face']] = [undefined, undefined]
            faces[ev.winner] = 'ok'
            faces[other(ev.winner)] = 'oops'
            const long = kind === 'versus' && rallyRef.current.now >= 5 ? ` ${t('ラリー {0}かい', [rallyRef.current.now])}` : ''
            const sub = (mode === 'real' ? `${why.kids} ${why.rule}` : why.kids) + long
            // サイドアウト：レシーブ側が勝っても点は入らず、サーブが移るだけ
            const title = ev.scored ? t('{0}の てん！', [name(ev.winner)]) : t('サイドアウト！ {0}の サーブ', [name(ev.winner)])
            flash({ title, sub, faces }, 1.8)
            setScore([engine.score[0], engine.score[1]])
            if (cpu) react(ev.winner === 1 ? 'ok' : 'oops')
            // 審判：反則（キッチン・2バウンド・サーブ）は「えっ！？」、ふつうの得点は「！」
            else react(['kitchen-volley', 'two-bounce', 'serve-kitchen', 'serve-wrong-court'].includes(ev.fault.reason) ? 'eh' : 'ok')
            break
          }
          case 'shot':
            if (ev.ok) {
              sfx.ok()
              flash({ title: t('ナイス！'), sub: t('ねらいどおり'), face: 'ok' }, 1.3)
              speak(PHRASES.nice)
              react('ok', 1.3)
            } else {
              sfx.ng()
              const m = MISS_TEXT[ev.reason ?? 'zone']
              flash({ title: m.title, sub: m.sub, face: 'oops' }, 1.3)
              react('oops', 1.3)
            }
            setShots((s) => ({ ...s, hits: ev.hits }))
            break
          case 'dink':
            if (ev.ok) {
              sfx.ok()
              react('ok', 0.8)
            } else {
              flash({ title: t('つよすぎ！'), sub: t('そっと ポンで キッチンへ'), face: 'eh' }, 1.3)
              speak(PHRASES.tooStrong)
              react('eh')
            }
            setDink((d) => ({ ...d, count: ev.count }))
            break
          case 'dink-end': {
            sfx.ng()
            setNotice(null)
            react('oops', 99)
            play.finish({ value: ev.count })
            setDink((d) => {
              const best = Math.max(d.best, ev.count)
              save(DINK_BEST, best)
              if (ev.count > 0 && ev.count > d.best) speak(PHRASES.great)
              return { count: ev.count, best }
            })
            setOver({ winner: null })
            break
          }
          case 'over':
            sfx.fanfare()
            setNotice(null)
            play.finish(kind === 'target' ? { value: engine.hits } : { winner: ev.winner })
            if (contest) {
              setOver({ winner: ev.winner })
              break
            }
            if (kind === 'target') {
              setShots((s) => {
                const best = Math.max(s.best, engine.hits)
                save(targetBest(levels[0]), best)
                if (engine.hits > s.best) speak(PHRASES.great)
                return { ...s, hits: engine.hits, best }
              })
            } else if (cpu) {
              speak(ev.winner === 0 ? PHRASES.youWin : PHRASES.pikuruWin)
            } else if (ev.winner !== null) {
              speak(ev.winner === 0 ? PHRASES.win0 : PHRASES.win1)
            }
            setOver({ winner: ev.winner })
            break
        }
      }
      if (engine.phase !== phase) setPhase(engine.phase)
      }
    }
    const ctx = canvasRef.current?.getContext('2d')
    if (ctx) drawRally(ctx, stage.w, stage.h, view, engine, { showLanding, realRules: mode === 'real' && kind === 'versus', solo, pikuruFace: pkFace, paddles: play.paddles })
  })

  // 指
  const toCourt = (e: PointerEvent) => {
    const p = stage.toLogical(e.clientX, e.clientY)
    // ひとりのときは、どこを触っても自分（下）のパドル
    const side: Side = solo ? 0 : p.y < stage.h / 2 ? 1 : 0
    return { side, ...toWorld(view, p.x, p.y) }
  }
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    unlockAudio()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // 指を捕まえられなくても動く（canvas の外に出た指を追えないだけ）
    }
    const { side, x, y } = toCourt(e)
    pointers.current.set(e.pointerId, side)
    owner.current[side] = e.pointerId
    engine.setFinger(side, true, x, y)
  }
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const side = pointers.current.get(e.pointerId)
    if (side === undefined || owner.current[side] !== e.pointerId) return
    const { x, y } = toCourt(e)
    engine.setFinger(side, true, x, y)
  }
  const onUp = (e: PointerEvent<HTMLCanvasElement>) => {
    const side = pointers.current.get(e.pointerId)
    pointers.current.delete(e.pointerId)
    if (side === undefined || owner.current[side] !== e.pointerId) return
    owner.current[side] = null
    engine.setFinger(side, false, 0, 0)
  }

  const again = () => {
    if (kind === 'dink') {
      setOver(null)
      setDink((d) => ({ ...d, count: 0 }))
      engine.restartDink()
      setPhase(engine.phase)
      react('think', 0)
    } else {
      onRestart()
    }
  }

  const bestRally = rally.best >= RALLY_SHOW ? <div className="rally-best">{t('いちばん ながい ラリー {0}かい', [rally.best])}</div> : undefined

  const showServeHint = phase === 'serve' && !over && kind !== 'target' && !(cpu && server === 1)

  return (
    <div className="rally" data-kind={kind} data-phase={phase} data-solo={solo || undefined}>
      <canvas
        ref={canvasRef}
        className="rally-canvas"
        data-testid="rally-canvas"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onContextMenu={(e) => e.preventDefault()}
      />
      {meter && <SwingMeter rows={swings} scale={view.scale} />}
      {umpire && (
        <div className="umpire" aria-label={t('しんぱんの ピクルくん')}>
          <PikuruCut art={pkFace} height={Math.round(Math.min(96, stage.w * 0.2))} />
        </div>
      )}
      {kind === 'target' && (
        <>
          <div className="solo-banner" aria-live="polite">
            <Pikuru face="think" size={40} />
            <span>{shots.label || t('ピクルマシンから ボールが くるよ')}</span>
          </div>
          <div className="solo-score">
            <span>
              {t('{0} / {1} きゅう', [Math.min(shots.index + 1, SHOTS), SHOTS])}
            </span>
            <span className="solo-score-main">{t('まと {0}', [shots.hits])}</span>
          </div>
        </>
      )}
      {kind === 'versus' && cpu && (
        <div className="solo-score" aria-label={t('あなた {0}てん、ピクルくん {1}てん', [score[0], score[1]])}>
          <span>{t('あなた')}</span>
          <span className="solo-score-main">
            {score[0]} - {score[1]}
          </span>
          <span>{t('ピクルくん')}</span>
        </div>
      )}
      {kind === 'versus' && !cpu && <Scores score={score} />}
      {kind === 'dink' && <DinkCount count={dink.count} best={dink.best} />}
      {showServeHint && <ServeHint side={kind === 'dink' ? 0 : server} kind={kind} level={levels[kind === 'dink' ? 0 : server]} call={call} />}
      {lonely && !over && <LonelyHint />}
      {kind === 'versus' && phase === 'play' && rally.now >= RALLY_SHOW && <RallyCount n={rally.now} solo={cpu} />}
      <Notice data={notice} />
      {over && kind === 'dink' && (
        <Result
          title={() => t('{0}かい つづいた！', [dink.count])}
          sub={() => (dink.count >= dink.best && dink.count > 0 ? t('さいこう きろく！') : t('さいこうは {0}かい', [dink.best]))}
          face={() => (dink.count >= dink.best && dink.count > 0 ? 'ok' : 'eh')}
          onAgain={again}
        />
      )}
      {over && kind === 'target' && !contest && (
        <Result
          single
          title={() => t('{0}きゅう中 {1}きゅう まとに はいった！', [SHOTS, shots.hits])}
          sub={() => (shots.hits >= shots.best && shots.hits > 0 ? t('さいこう きろく！') : t('さいこうは {0}きゅう（{1}）', [shots.best, LEVEL_INFO[levels[0]].label]))}
          face={() => (shots.hits >= SHOTS / 2 ? 'ok' : 'eh')}
          onAgain={again}
        />
      )}
      {over && kind === 'versus' && cpu && (
        <Result
          single
          title={() => (over.winner === 0 ? t('かち！ ピクルくんに かったね') : t('ピクルくんの かち！'))}
          sub={() => t('あなた {0} たい {1} ピクルくん', [score[0], score[1]])}
          face={() => (over.winner === 0 ? 'oops' : 'ok')}
          onAgain={again}
          extra={
            <>
              {bestRally}
              {over.winner === 1 && <LoseTip seed={score[0] + score[1]} />}
            </>
          }
        />
      )}
      {over && kind === 'versus' && !cpu && (
        <Result
          title={(side) => (side === over.winner ? t('かち！ やったね') : t('おしい！'))}
          sub={(side) => t('{0} たい {1}', [score[side], score[other(side)]])}
          extra={bestRally}
          face={(side) => (side === over.winner ? 'ok' : 'oops')}
          onAgain={again}
        />
      )}
    </div>
  )
}

function DinkCount({ count, best }: { count: number; best: number }) {
  return (
    <>
      {([1, 0] as Side[]).map((side) => (
        <Half key={side} side={side} interactive={false}>
          <div className="dink-count" aria-live="polite">
            <span className="dink-num">{count}</span>
            <span className="dink-label">{t('かい')}</span>
            <span className="dink-best">{t('さいこう {0}', [best])}</span>
          </div>
        </Half>
      ))}
    </>
  )
}

/** 今のラリーの回数（たいけつ）。2人のときは上下どちらからも読めるように両方へ */
function RallyCount({ n, solo }: { n: number; solo: boolean }) {
  const chip = (
    <div className="rally-count" aria-live="off">
      {t('ラリー')} <b>{n}</b>
    </div>
  )
  if (solo) return <Half side={0} interactive={false}>{chip}</Half>
  return (
    <>
      {([1, 0] as Side[]).map((side) => (
        <Half key={side} side={side} interactive={false}>
          {chip}
        </Half>
      ))}
    </>
  )
}

/** ピクルくんに負けたときの ひとこと（つぎに ためすこと）と、レベルを えらびなおす道 */
const LOSE_TIPS = [
  t('うえに シュッ！と はやく ふると、つよい たまに なるよ'),
  t('ボールの かげの すこし まえに パドルを まっておこう'),
  t('うったら まんなかに もどると、つぎの たまに まにあうよ'),
  t('よこの はしを ねらうと、ピクルくんが とどきにくいよ'),
]
function LoseTip({ seed }: { seed: number }) {
  return (
    <div className="lose-tip">
      <p>
        <span aria-hidden>💡 </span>
        {LOSE_TIPS[seed % LOSE_TIPS.length]}
      </p>
      <a className="btn btn-small" href={href('setup', 'pikuru')} data-testid="lose-level">
        {t('レベルを えらびなおす')}
      </a>
    </div>
  )
}

/** サーブを待っているとき、上下どちらにも出す。ひとりなら ピクルくんと あそべることを知らせる */
function LonelyHint() {
  return (
    <>
      {([1, 0] as Side[]).map((side) => (
        <Half key={side} side={side} interactive={false}>
          <div className="lonely-hint" role="status">
            <PikuruCut art="think" height={44} />
            <span>{t('サーブを まってるよ。ひとりなら ピクルくんと あそべるよ')}</span>
            <a className="btn btn-small btn-go lonely-go" href={href('setup', 'pikuru')} data-testid={`lonely-go-${side}`}>
              {t('ピクルくんと ラリー')}
            </a>
          </div>
        </Half>
      ))}
    </>
  )
}

function ServeHint({ side, kind, level, call }: { side: Side; kind: Kind; level: Level; call: string }) {
  const auto = kind === 'dink' || LEVEL_INFO[level].keepIn
  return (
    <Half side={side} interactive={false}>
      <div className="serve-hint">
        {call && (
          <span className="serve-call" aria-label={t('スコアの コール {0}', [call])}>
            {call}
          </span>
        )}
        <span className="serve-arrow" aria-hidden>
          ⬆
        </span>
        {kind === 'dink' ? t('ゆっくり ポンと つなごう') : auto ? t('うえに シュッ！で サーブ（まってもOK）') : t('うえに シュッ！と ふって サーブ')}
      </div>
    </Half>
  )
}

interface MeterRow {
  /** 指の速さ（画面の px/秒） */
  px: number
  /** コート上の速さ（m/秒） */
  ms: number
  power: number
  /** サーブ（振りはじめで打つので、ラリーより低く出やすい） */
  serve: boolean
}

/** 振りメーター：下の人が打った振りの速さを、新しい順に出す（測るためだけ。遊ぶ人には ?meter のときしか見えない） */
function SwingMeter({ rows, scale }: { rows: MeterRow[]; scale: number }) {
  return (
    <div className="swing-meter" data-testid="swing-meter">
      <div>{`ふりメーター（1m=${Math.round(scale)}px）`}</div>
      <div>px/秒 · m/秒 · つよさ</div>
      {rows.length === 0 && <div>下の人が うつと でます</div>}
      {rows.map((r, i) => (
        <div key={i} style={{ opacity: i === 0 ? 1 : 0.7 }}>
          {`${Math.round(r.px)} · ${r.ms.toFixed(1)} · ${r.power.toFixed(2)}${r.serve ? ' サーブ' : ''}`}
        </div>
      ))}
    </div>
  )
}
