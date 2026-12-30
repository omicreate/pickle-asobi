/** ラリーの絵（canvas）。コートは上から見た図で、上下どちらの人にも同じ向きで見せる */
import { SIDE_COLOR } from '../../core/players'
import type { Side } from '../../core/players'
import { COURT, inKitchen, serveHalf, toNet } from './court'
import { hand, IMPACT_TIME, MACHINE, SWING_TIME, TRAIL_LEN } from './engine'
import type { RallyEngine } from './engine'
import { predictLanding } from './physics'
import type { ShotKind } from './physics'
import { drawPaddleArt } from '../../ui/paddleArt'
import type { PaddleLook } from '../../ui/paddleArt'
import { drawPikuruArt } from '../../ui/pikuruArt'
import { drawImpact as drawFxImpact, drawTrail as drawFxTrail } from '../../ui/hitFx'
import type { Face } from '../../ui/Pikuru'
import { t } from '../../i18n'

/**
 * 本物のパドルの大きさ（m）：全長16インチ・幅8インチ、握り5インチ（よくある形）。
 * ルールは「長さ＋幅が61cm以内、長さ43cm以内」（PBK-0044）。
 */
export const PADDLE = { length: 0.406, width: 0.203, grip: 0.127 }
/** 上から見るとパドルも人も小さすぎて見えないので、同じ倍率で大きく描く（形と比率はそのまま） */
const VIS = 1.6
/** ピクルくん（コンピューター）の色 */
const PICKLE = '#6bb33f'

export interface View {
  scale: number
  ox: number
  oy: number
  /** 2.5D台形透視の強さ（0＝2P真上公平、0.11＝1P手前が広い見やすいコート） */
  persp: number
  cx: number
  yMin: number
  ySpan: number
}

/** 画面に見せる範囲（コートの外も少し動けるように余白をとる） */
const VIEW = { x0: -1.0, x1: COURT.W + 1.0, y0: -1.9, y1: COURT.L + 1.9 }

/** topExtra：上に空ける分（m）。persp：1人用のゆるやかな2.5D台形投影 */
export function makeView(w: number, h: number, topExtra = 0, persp = 0): View {
  const y0 = VIEW.y0 - topExtra
  const vw = VIEW.x1 - VIEW.x0
  const vh = VIEW.y1 - y0
  const scale = Math.min(w / vw, h / vh)
  return {
    scale,
    ox: (w - vw * scale) / 2 - VIEW.x0 * scale,
    oy: (h - vh * scale) / 2 - y0 * scale,
    persp,
    cx: w / 2,
    yMin: y0,
    ySpan: vh,
  }
}

/** ワールド座標 (x, y) → 画面座標 (px, py) の2.5D投影 */
export function project(v: View, x: number, y: number): { x: number; y: number; k: number } {
  if (!v.persp) return { x: v.ox + x * v.scale, y: v.oy + y * v.scale, k: 1 }
  const t = Math.max(0, Math.min(1.2, (y - v.yMin) / v.ySpan))
  const k = 1 - v.persp * (1 - t)
  const rawX = v.ox + x * v.scale
  return { x: v.cx + (rawX - v.cx) * k, y: v.oy + y * v.scale, k }
}

export const toWorld = (v: View, x: number, y: number) => {
  const wy = (y - v.oy) / v.scale
  if (!v.persp) return { x: (x - v.ox) / v.scale, y: wy }
  const t = Math.max(0, Math.min(1.2, (wy - v.yMin) / v.ySpan))
  const k = 1 - v.persp * (1 - t)
  const rawX = v.cx + (x - v.cx) / k
  return { x: (rawX - v.ox) / v.scale, y: wy }
}

const SHOT_COLOR: Record<ShotKind, string> = {
  dink: '#5b8def',
  drop: '#5b8def',
  drive: '#d8ff2e',
  lob: '#ffd43b',
  smash: '#ff6b4a',
}

const SHOT_LABEL: Partial<Record<ShotKind, string>> = {
  dink: t('ディンク'),
  drop: t('ドロップ'),
  lob: t('ロブ'),
  smash: t('スマッシュ！'),
}

const C = {
  bg: '#f5f7fb',
  out: '#17398a',
  court: '#1f4fff',
  kitchen: '#5b8def',
  kitchenHot: '#ff6b4a',
  line: '#ffffff',
  net: '#1b1b3a',
  ball: '#d8ff2e',
  ballLine: '#2e5a1c',
  shadow: 'rgba(11, 18, 32, 0.28)',
  target: 'rgba(216, 255, 46, 0.24)',
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export interface DrawOptions {
  showLanding: boolean
  realRules: boolean
  /** ひとりで遊ぶ（上の文字も回さない） */
  solo?: boolean
  /** ピクルくん（相手・ボールマシンの係）の表情 */
  pikuruFace?: Face
  /** パドルの見た目（コレクション） */
  paddles?: [PaddleLook, PaddleLook]
}

export function drawRally(ctx: CanvasRenderingContext2D, w: number, h: number, v: View, e: RallyEngine, o: DrawOptions): void {
  const s = v.scale
  const X = (x: number, y = COURT.NET_Y) => project(v, x, y).x
  const Y = (y: number) => v.oy + y * s
  const quad = (x0: number, y0: number, x1: number, y1: number) => {
    const a = project(v, x0, y0)
    const b = project(v, x1, y0)
    const c = project(v, x1, y1)
    const d = project(v, x0, y1)
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.lineTo(c.x, c.y)
    ctx.lineTo(d.x, d.y)
    ctx.closePath()
  }

  ctx.fillStyle = C.bg
  ctx.fillRect(0, 0, w, h)

  // まわり・コート・キッチン（1P時はゆるやかな2.5D台形、2P時は公平な真上長方形）
  ctx.fillStyle = C.out
  if (v.persp) {
    quad(VIEW.x0, VIEW.y0, VIEW.x1, VIEW.y1)
    ctx.fill()
  } else {
    roundRect(ctx, X(VIEW.x0), Y(VIEW.y0), (VIEW.x1 - VIEW.x0) * s, (VIEW.y1 - VIEW.y0) * s, 18)
    ctx.fill()
  }
  ctx.fillStyle = C.court
  quad(0, 0, COURT.W, COURT.L)
  ctx.fill()

  for (const side of [0, 1] as Side[]) {
    const p = e.paddles[side]
    // ほんかくルール：パドルがキッチンに入っているとキッチンを明るくして気づかせる
    const hot = o.realRules && e.phase === 'play' && inKitchen(p.y) && (side === 0 ? p.y > COURT.NET_Y : p.y < COURT.NET_Y)
    ctx.fillStyle = hot ? C.kitchenHot : C.kitchen
    const y0 = side === 0 ? COURT.NET_Y : COURT.NET_Y - COURT.KITCHEN
    quad(0, y0, COURT.W, y0 + COURT.KITCHEN)
    ctx.fill()
  }

  // サーブのとき（ほんかく）：入れるべき対角のサービスコートを光らせる
  if (o.realRules && e.phase === 'serve' && e.opts.kind === 'versus') {
    const server = e.server
    const half = serveHalf(server, e.score[server])
    // サーバーが x の大きい側なら、相手コートの x の小さい側
    const xs = half === 'high' ? 0 : COURT.W / 2
    const ys = server === 0 ? 0 : COURT.NET_Y + COURT.KITCHEN
    ctx.fillStyle = C.target
    quad(xs, ys, xs + COURT.W / 2, ys + COURT.NET_Y - COURT.KITCHEN)
    ctx.fill()
  }

  // ライン
  ctx.strokeStyle = C.line
  ctx.lineWidth = Math.max(2, 0.06 * s)
  quad(0, 0, COURT.W, COURT.L)
  ctx.stroke()
  ctx.beginPath()
  for (const ky of [COURT.NET_Y - COURT.KITCHEN, COURT.NET_Y + COURT.KITCHEN]) {
    ctx.moveTo(X(0, ky), Y(ky))
    ctx.lineTo(X(COURT.W, ky), Y(ky))
  }
  ctx.moveTo(X(COURT.W / 2, 0), Y(0))
  ctx.lineTo(X(COURT.W / 2, COURT.NET_Y - COURT.KITCHEN), Y(COURT.NET_Y - COURT.KITCHEN))
  ctx.moveTo(X(COURT.W / 2, COURT.NET_Y + COURT.KITCHEN), Y(COURT.NET_Y + COURT.KITCHEN))
  ctx.lineTo(X(COURT.W / 2, COURT.L), Y(COURT.L))
  ctx.stroke()

  // 「キッチン」の文字（それぞれの人から読める向き）
  ctx.fillStyle = 'rgba(255,255,255,0.6)'
  ctx.font = `900 ${Math.round(0.62 * s)}px 'Zen Maru Gothic', sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const side of [0, 1] as Side[]) {
    const cy = COURT.NET_Y - toNet(side) * (COURT.KITCHEN / 2)
    ctx.save()
    ctx.translate(X(COURT.W / 2, cy), Y(cy))
    if (side === 1 && !o.solo) ctx.rotate(Math.PI)
    ctx.fillText(t('キッチン'), 0, 0)
    ctx.restore()
  }

  // ネット
  const ny = Y(COURT.NET_Y)
  const netL = X(-0.35, COURT.NET_Y)
  const netR = X(COURT.W + 0.35, COURT.NET_Y)
  ctx.fillStyle = C.net
  ctx.fillRect(netL, ny - 0.07 * s, netR - netL, 0.14 * s)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(netL, ny - 0.025 * s, netR - netL, 0.05 * s)
  for (const px of [-0.35, COURT.W + 0.35]) {
    ctx.beginPath()
    ctx.arc(X(px, COURT.NET_Y), ny, 0.16 * s, 0, Math.PI * 2)
    ctx.fillStyle = C.net
    ctx.fill()
  }

  // 落ちる場所の目印（小さい子が球の行き先をつかみやすいように。収束するリングで高さとタイミングを伝える）
  const b = e.ball
  if (o.showLanding && e.phase === 'play' && b.bounces === 0 && e.ballVisible) {
    const at = predictLanding(b)
    const ap = project(v, at.x, at.y)
    const ringK = Math.min(1, Math.max(0, b.z / 2.2))
    const ringR = (0.24 + ringK * 0.24) * ap.k
    ctx.beginPath()
    ctx.ellipse(ap.x, ap.y, ringR * s, ringR * (v.persp ? 0.72 : 1) * s, 0, 0, Math.PI * 2)
    ctx.strokeStyle = SHOT_COLOR[e.fx.kind]
    ctx.globalAlpha = Math.max(0.35, 0.9 - ringK * 0.35)
    ctx.lineWidth = Math.max(2, 0.055 * s)
    ctx.setLineDash([0.12 * s, 0.1 * s])
    ctx.stroke()
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }

  // ねらってショット：的とボールマシン
  if (e.opts.kind === 'target') {
    const z = e.zone
    if (z && e.phase !== 'over') {
      const pulse = 0.5 + 0.5 * Math.sin(performance.now() / 300)
      quad(z.x0, z.y0, z.x1, z.y1)
      ctx.fillStyle = `rgba(212, 240, 60, ${0.34 + 0.16 * pulse})`
      ctx.fill()
      ctx.strokeStyle = C.ball
      ctx.lineWidth = Math.max(3, 0.1 * s)
      ctx.stroke()
      const cx = (project(v, z.x0, z.y0).x + project(v, z.x1, z.y1).x) / 2
      const cy = (Y(z.y0) + Y(z.y1)) / 2
      const zw = Math.abs(X(z.x1, (z.y0 + z.y1) / 2) - X(z.x0, (z.y0 + z.y1) / 2))
      const zh = Math.abs(Y(z.y1) - Y(z.y0))
      const fs = Math.max(12, Math.min(0.42 * s, zw / 6, zh * 0.5))
      ctx.font = `900 ${fs}px 'Zen Maru Gothic', sans-serif`
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.lineWidth = Math.max(3, fs * 0.22)
      ctx.strokeStyle = 'rgba(18, 48, 43, 0.75)'
      ctx.strokeText(t('ここを ねらう'), cx, cy)
      ctx.fillStyle = '#ffffff'
      ctx.fillText(t('ここを ねらう'), cx, cy)
    }
    drawMachine(ctx, (x) => X(x, MACHINE.y), Y, s, o.pikuruFace ?? 'think')
  }

  // 選手とパドル（当たり判定の「とどく範囲」もうすく見せる）
  for (const side of [0, 1] as Side[]) {
    if (e.opts.kind === 'target' && side === 1) continue
    drawPlayer(ctx, (x) => X(x, e.paddles[side].y), Y, s, e, side, o.pikuruFace ?? 'think', o.paddles?.[side])
  }

  // 強く打った球ほど長く濃い残像、打った瞬間は強さに合わせた光
  drawTrail(ctx, v, s, e)
  drawImpact(ctx, (x) => X(x, e.fx.impact?.y ?? COURT.NET_Y), Y, s, e)

  // 球（真下接地影＋高さ z の分離で立体的に見える）
  if (e.ballVisible) {
    const r = 0.15
    const lift = Math.max(0, b.z)
    const bp = project(v, b.x, b.y)
    const floatY = v.persp ? lift * 0.42 * s : 0
    const shadowX = v.persp ? bp.x : X(b.x + lift * 0.22, b.y)
    const shadowY = v.persp ? bp.y : Y(b.y + lift * 0.22)
    const shadowK = Math.max(0.55, 1 - lift * 0.16)
    ctx.beginPath()
    ctx.ellipse(shadowX, shadowY, r * s * bp.k * shadowK, r * 0.72 * s * bp.k * shadowK, 0, 0, Math.PI * 2)
    ctx.fillStyle = C.shadow
    ctx.fill()
    const rr = r * (1 + lift * 0.2) * s * bp.k
    const bx = bp.x
    const by = bp.y - floatY
    ctx.beginPath()
    ctx.arc(bx, by, rr, 0, Math.PI * 2)
    ctx.fillStyle = C.ball
    ctx.fill()
    ctx.lineWidth = Math.max(1.5, 0.035 * s)
    ctx.strokeStyle = C.ballLine
    ctx.stroke()
    // 穴（ピックルボールの球は穴あき）
    ctx.fillStyle = C.ballLine
    for (const [dx, dy] of [
      [-0.35, -0.25],
      [0.3, -0.3],
      [0.05, 0.35],
    ]) {
      ctx.beginPath()
      ctx.arc(bx + dx * rr, by + dy * rr, rr * 0.16, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 決まった球種の気持ちいいミニバッジ（1P時・ボタン追加ゼロで球種が分かる）
  const shotText = SHOT_LABEL[e.fx.kind]
  if (o.solo && shotText && e.fx.labelT > 0 && e.phase === 'play') {
    const alpha = Math.min(1, e.fx.labelT * 2.5)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.font = `900 ${Math.round(Math.min(20, 0.44 * s))}px 'Zen Maru Gothic', sans-serif`
    const tw = ctx.measureText(shotText).width
    const px = w / 2
    const py = Y(COURT.NET_Y) - 24
    ctx.fillStyle = SHOT_COLOR[e.fx.kind]
    ctx.strokeStyle = '#1b1b3a'
    ctx.lineWidth = 3
    roundRect(ctx, px - tw / 2 - 12, py - 15, tw + 24, 30, 15)
    ctx.fill()
    ctx.stroke()
    ctx.fillStyle = '#1b1b3a'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(shotText, px, py)
    ctx.restore()
  }
}

type Px = (v: number) => number

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** 残像の濃さ（0〜1）。そっと当てた球（ディンク）には出さず、強く振るほど長く濃くする */
export function trailStrength(power: number): number {
  return clamp01((power - 0.3) / 0.8)
}

function drawTrail(ctx: CanvasRenderingContext2D, v: View, s: number, e: RallyEngine) {
  if (!e.ballVisible) return
  let k = e.fx.kind === 'drive' ? trailStrength(e.fx.power) : Math.max(0.45, trailStrength(e.fx.power))
  // 跳ねたあとは勢いが落ちるので薄く
  if (e.ball.bounces > 0) k *= 0.35
  if (k <= 0) return
  const n = Math.min(e.trail.length, Math.round(3 + k * (TRAIL_LEN - 3)))
  const slice = e.trail.slice(e.trail.length - n)
  const pts = slice.map((q) => {
    const p = project(v, q.x, q.y)
    return { x: p.x, y: p.y - (v.persp ? Math.max(0, q.z) * 0.42 * s : 0) }
  })
  if (pts.length >= 2) {
    ctx.save()
    ctx.strokeStyle = SHOT_COLOR[e.fx.kind]
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.globalAlpha = Math.min(0.65, 0.25 + k * 0.4)
    ctx.lineWidth = Math.max(3, 0.12 * s)
    ctx.beginPath()
    ctx.moveTo(pts[0].x, pts[0].y)
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
    ctx.stroke()
    ctx.restore()
  }
  if (e.fx.kind === 'drive' || e.fx.kind === 'smash') {
    drawFxTrail(ctx, pts, 0.15 * (1 + Math.max(0, e.ball.z) * 0.2) * s, k)
  }
}

function drawImpact(ctx: CanvasRenderingContext2D, X: Px, Y: Px, s: number, e: RallyEngine) {
  const im = e.fx.impact
  if (!im) return
  drawFxImpact(ctx, X(im.x), Y(im.y), 0.3 * s, 1 - im.t / IMPACT_TIME, im.power)
}

function drawMachine(ctx: CanvasRenderingContext2D, X: Px, Y: Px, s: number, face: Face) {
  const w = 1.4
  const h = 0.7
  // マシンの係のピクルくん（マシンの右に立つ。打った球が入ると喜ぶ）
  drawPikuruArt(ctx, face, X(MACHINE.x + 1.25), Y(MACHINE.y + h / 2 + 0.05), 1.15 * s)
  roundRect(ctx, X(MACHINE.x - w / 2), Y(MACHINE.y - h / 2), w * s, h * s, 0.18 * s)
  ctx.fillStyle = PICKLE
  ctx.fill()
  ctx.lineWidth = Math.max(2, 0.05 * s)
  ctx.strokeStyle = '#2e5a1c'
  ctx.stroke()
  // 球の出口
  ctx.fillStyle = '#2e5a1c'
  ctx.fillRect(X(MACHINE.x - 0.16), Y(MACHINE.y + h / 2 - 0.02), 0.32 * s, 0.28 * s)
  ctx.fillStyle = '#ffffff'
  ctx.font = `900 ${Math.round(0.3 * s)}px 'Zen Maru Gothic', sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(t('ピクルマシン'), X(MACHINE.x), Y(MACHINE.y))
}

/**
 * 選手・腕・パドル。人は上から見た肩と頭、ピクルくん（コンピューター）は原画の絵で描く。
 * パドルの先は、球が来るとその方へ伸びる（engine の head）。打った瞬間は前へ振る（swingT）。
 * うすい帯が「とどく範囲」＝当たり判定。小さい子のレベルほど広い。
 * パドルはいつも原画と同じ形・比率（ui/paddleArt.ts）。
 */
function drawPlayer(ctx: CanvasRenderingContext2D, X: Px, Y: Px, s: number, e: RallyEngine, side: Side, face: Face, look?: PaddleLook) {
  const p = e.paddles[side]
  const n = toNet(side)
  const cpu = e.opts.cpu === side
  const color = cpu ? PICKLE : SIDE_COLOR[side]

  // とどく範囲：自分の色でぬる（小さい子のレベルほど広い。パドルの絵は原画のまま）
  roundRect(ctx, X(p.x - p.width / 2), Y(p.y - 0.17), p.width * s, 0.34 * s, 0.17 * s)
  ctx.fillStyle = color
  ctx.globalAlpha = 0.3
  ctx.fill()
  ctx.globalAlpha = 0.9
  ctx.lineWidth = Math.max(2, 0.045 * s)
  ctx.strokeStyle = color
  ctx.stroke()
  ctx.globalAlpha = 1

  const bx = p.x
  const by = p.y - n * 0.55

  // パドルの面の中心（振る瞬間は前へ押し出す）
  const u = e.swingT[side] > 0 ? 1 - e.swingT[side] / SWING_TIME : 0
  // 強く振ったほど大きく前へ（そっと当てたときは小さく）
  const reach = 0.25 + 0.3 * Math.min(e.fx.power, 1.2)
  const punch = u > 0 ? Math.sin(u * Math.PI) * reach : 0
  const hx = p.x + e.head[side]
  const hy = p.y + n * punch
  // 肩：パドルのある側（フォアかバックか）
  const toward = Math.sign(e.head[side]) || hand(side)
  const sx = bx + toward * 0.2 * VIS
  const sy = by
  let dx = hx - sx
  let dy = hy - sy
  const d = Math.hypot(dx, dy) || 1
  dx /= d
  dy /= d
  const faceLen = (PADDLE.length - PADDLE.grip) * VIS
  const gripLen = PADDLE.grip * VIS
  const gx = hx - dx * (faceLen / 2 + gripLen)
  const gy = hy - dy * (faceLen / 2 + gripLen)

  // 腕
  ctx.beginPath()
  ctx.moveTo(X(sx), Y(sy))
  ctx.lineTo(X(gx), Y(gy))
  ctx.lineCap = 'round'
  ctx.lineWidth = Math.max(3, 0.08 * VIS * s)
  ctx.strokeStyle = cpu ? '#2e5a1c' : '#f2c7a0'
  ctx.stroke()

  if (cpu) {
    // ピクルくん（原画）。表情は試合の流れで変わる
    drawPikuruArt(ctx, face, X(bx), Y(by + 0.32 * VIS), 0.95 * VIS * s)
  } else {
    // 人（上から見た肩と頭）
    ctx.beginPath()
    ctx.ellipse(X(bx), Y(by), 0.24 * VIS * s, 0.13 * VIS * s, 0, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
    ctx.lineWidth = Math.max(1.5, 0.03 * s)
    ctx.strokeStyle = '#1b1b3a'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(X(bx), Y(by), 0.11 * VIS * s, 0, Math.PI * 2)
    ctx.fillStyle = '#4a3426'
    ctx.fill()
    ctx.stroke()
  }

  // パドル（原画と同じ形。比率はくずさない）
  drawPaddleArt(ctx, { x: X(hx), y: Y(hy), faceLen: faceLen * s, angle: Math.atan2(dy, dx), color: cpu ? '#ff8a3d' : color, look: cpu ? undefined : look })
}
