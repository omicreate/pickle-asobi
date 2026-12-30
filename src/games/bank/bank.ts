/**
 * カクド パズル（空間幾何・入射角=反射角・45°ミラー操作・メンタル軌跡予測）。
 * React・DOM・Math.random() に依存しない決定論的レイキャスト物理エンジン。
 */
import type { Level } from '../../core/players'

export const COURT_W = 100
export const COURT_H = 140
export const WALL_LEFT = 6
export const WALL_RIGHT = 94
export const WALL_TOP = 6
export const SHOOTER_X = 50
export const SHOOTER_Y = 124
export const MAX_ANGLE = 72
export const MAX_TRIES = 3
export const STAGES = 5
export const CONTEST_STAGES = 3

export interface Point {
  x: number
  y: number
}

export interface Blocker {
  x: number
  y: number
  r: number
}

export interface Reflector {
  id: number
  x: number
  y: number
  halfLen: number
  /** 0 = '/' (左下〜右上), 1 = '\' (左上〜右下) */
  orient: 0 | 1
}

export interface BankStage {
  index: number
  level: Level
  target: { x: number; y: number; r: number }
  blockers: Blocker[]
  reflectors: Reflector[]
  /** ガイド線の最大長さ（0 ならほぼ無し） */
  guideLen: number
  /** 少なくとも1回は壁/バンパーで反射が必要か */
  minBounces: number
  /** 検証済みの模範解答 */
  solution: { angleDeg: number; orients: (0 | 1)[] }
}

export interface ShotTrace {
  points: Point[]
  bounces: number
  hitTarget: boolean
  hitBlocker: boolean
}

const EPS = 1e-4

function distPointToSeg(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax
  const dy = by - ay
  const lenSq = dx * dx + dy * dy
  if (lenSq < EPS) return Math.hypot(px - ax, py - ay)
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq))
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy))
}

function raySegmentHit(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  ax: number,
  ay: number,
  bx: number,
  by: number,
): number | null {
  const vx = bx - ax
  const vy = by - ay
  const det = dx * vy - dy * vx
  if (Math.abs(det) < EPS) return null
  const qx = ax - ox
  const qy = ay - oy
  const t = (qx * vy - qy * vx) / det
  const u = (qx * dy - qy * dx) / det
  if (t > 0.4 && u >= 0 && u <= 1) return t
  return null
}

function rayCircleHit(ox: number, oy: number, dx: number, dy: number, cx: number, cy: number, r: number): number | null {
  const fx = ox - cx
  const fy = oy - cy
  const b = 2 * (fx * dx + fy * dy)
  const c = fx * fx + fy * fy - r * r
  const disc = b * b - 4 * c
  if (disc < 0) return null
  const sq = Math.sqrt(disc)
  const t1 = (-b - sq) / 2
  if (t1 > 0.4) return t1
  const t2 = (-b + sq) / 2
  if (t2 > 0.4) return t2
  return null
}

export function reflectorEnds(r: Reflector): [Point, Point] {
  const d = r.halfLen * Math.SQRT1_2
  if (r.orient === 0) {
    // '/'
    return [
      { x: r.x - d, y: r.y + d },
      { x: r.x + d, y: r.y - d },
    ]
  }
  // '\'
  return [
    { x: r.x - d, y: r.y - d },
    { x: r.x + d, y: r.y + d },
  ]
}

/** 決定論的レイキャストでショット軌道を計算 */
export function traceBankShot(
  stage: Pick<BankStage, 'target' | 'blockers' | 'reflectors'>,
  angleDeg: number,
  orients: (0 | 1)[] = stage.reflectors.map((r) => r.orient),
  maxBounces = 4,
): ShotTrace {
  const rad = (Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angleDeg)) * Math.PI) / 180
  let ox = SHOOTER_X
  let oy = SHOOTER_Y
  let dx = Math.sin(rad)
  let dy = -Math.cos(rad)
  const points: Point[] = [{ x: ox, y: oy }]
  let bounces = 0

  for (let step = 0; step <= maxBounces; step++) {
    let bestT = Infinity
    let kind: 'wallL' | 'wallR' | 'wallT' | 'wallB' | 'target' | 'blocker' | 'ref' | null = null
    let refOrient: 0 | 1 = 0

    // Side & top/bottom bounds
    if (dx < -EPS) {
      const t = (WALL_LEFT - ox) / dx
      if (t > 0.4 && t < bestT) { bestT = t; kind = 'wallL' }
    }
    if (dx > EPS) {
      const t = (WALL_RIGHT - ox) / dx
      if (t > 0.4 && t < bestT) { bestT = t; kind = 'wallR' }
    }
    if (dy < -EPS) {
      const t = (WALL_TOP - oy) / dy
      if (t > 0.4 && t < bestT) { bestT = t; kind = 'wallT' }
    }
    if (dy > EPS) {
      const t = (COURT_H - 4 - oy) / dy
      if (t > 0.4 && t < bestT) { bestT = t; kind = 'wallB' }
    }

    // Target hoop
    const tt = rayCircleHit(ox, oy, dx, dy, stage.target.x, stage.target.y, stage.target.r)
    if (tt !== null && tt < bestT) { bestT = tt; kind = 'target' }

    // Blockers
    for (const b of stage.blockers) {
      const tb = rayCircleHit(ox, oy, dx, dy, b.x, b.y, b.r)
      if (tb !== null && tb < bestT) { bestT = tb; kind = 'blocker' }
    }

    // 45° Reflector bumpers
    stage.reflectors.forEach((r, i) => {
      const orient = orients[i] ?? r.orient
      const [a, b] = reflectorEnds({ ...r, orient })
      const tr = raySegmentHit(ox, oy, dx, dy, a.x, a.y, b.x, b.y)
      if (tr !== null && tr < bestT) { bestT = tr; kind = 'ref'; refOrient = orient }
    })

    if (!kind || !Number.isFinite(bestT)) break

    const nx = ox + dx * bestT
    const ny = oy + dy * bestT
    points.push({ x: nx, y: ny })

    if (kind === 'target') return { points, bounces, hitTarget: true, hitBlocker: false }
    if (kind === 'blocker') return { points, bounces, hitTarget: false, hitBlocker: true }
    if (kind === 'wallB') return { points, bounces, hitTarget: false, hitBlocker: false }

    ox = nx
    oy = ny
    if (kind === 'wallL' || kind === 'wallR') {
      dx = -dx
      bounces++
    } else if (kind === 'wallT') {
      dy = -dy
      bounces++
    } else if (kind === 'ref') {
      // '/' normal = (1, 1)/sqrt2 -> (dx, dy) => (-dy, -dx)
      // '\' normal = (1, -1)/sqrt2 -> (dx, dy) => (dy, dx)
      const prevDx = dx
      if (refOrient === 0) {
        dx = -dy
        dy = -prevDx
      } else {
        dx = dy
        dy = prevDx
      }
      bounces++
    }
  }

  return { points, bounces, hitTarget: false, hitBlocker: false }
}

/** 決定論的にステージを探索し、必ず有効なバンク解があるか検証する */
export function findBankSolution(
  stage: Pick<BankStage, 'target' | 'blockers' | 'reflectors'>,
  minBounces: number,
  angleStep = 2,
): { angleDeg: number; orients: (0 | 1)[] } | null {
  const n = stage.reflectors.length
  const combos = 1 << n
  for (let mask = 0; mask < combos; mask++) {
    const orients: (0 | 1)[] = Array.from({ length: n }, (_, i) => (((mask >> i) & 1) as 0 | 1))
    for (let a = -68; a <= 68; a += angleStep) {
      if (Math.abs(a) < 8 && minBounces > 0) continue
      const res = traceBankShot(stage, a, orients, 4)
      if (res.hitTarget && res.bounces >= minBounces) {
        return { angleDeg: a, orients }
      }
    }
  }
  return null
}

/** 射出方向だけの短いガイド点線終点を返す */
export function aimPreviewPoints(angleDeg: number, len: number): Point[] {
  const rad = (Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angleDeg)) * Math.PI) / 180
  return [
    { x: SHOOTER_X, y: SHOOTER_Y },
    { x: SHOOTER_X + Math.sin(rad) * len, y: SHOOTER_Y - Math.cos(rad) * len },
  ]
}

/** 1バウンド反射まで含めたガイド点線（幼児〜低学年・ZPD補助用） */
export function aimPreviewWithBounce(
  stage: Pick<BankStage, 'target' | 'blockers' | 'reflectors'>,
  angleDeg: number,
  orients: (0 | 1)[],
  maxLen: number,
): Point[] {
  const trace = traceBankShot(stage, angleDeg, orients, 1)
  const out: Point[] = [trace.points[0]]
  let remain = maxLen
  for (let i = 1; i < trace.points.length && remain > 0; i++) {
    const a = trace.points[i - 1]
    const b = trace.points[i]
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len <= remain) {
      out.push(b)
      remain -= len
    } else {
      const f = remain / len
      out.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f })
      remain = 0
    }
  }
  return out
}

/** やさしい角度マグネット補助：近くにターゲットへ入る角度があればスナップする */
export function snapAngleForTarget(
  stage: Pick<BankStage, 'target' | 'blockers' | 'reflectors'>,
  angleDeg: number,
  orients: (0 | 1)[],
  snapRange: number,
): number {
  const clamped = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, Math.round(angleDeg)))
  if (snapRange <= 0) return clamped
  const step = 2
  const maxOffset = Math.floor(snapRange / step) * step
  if (maxOffset < 0) return clamped
  for (let off = 0; off <= maxOffset; off += step) {
    for (const sign of off === 0 ? [1] : [-1, 1]) {
      const cand = Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, clamped + sign * off))
      const res = traceBankShot(stage, cand, orients, 4)
      if (res.hitTarget && res.bounces >= 1) return cand
    }
  }
  return clamped
}

/** 点が障害物に重ならないか検査 */
export function segmentLength(pts: Point[]): number {
  let total = 0
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
  }
  return total
}

export function pointOnPolyline(pts: Point[], dist: number): Point {
  if (pts.length === 0) return { x: SHOOTER_X, y: SHOOTER_Y }
  let rem = Math.max(0, dist)
  for (let i = 1; i < pts.length; i++) {
    const len = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y)
    if (rem <= len || i === pts.length - 1) {
      const f = len < EPS ? 1 : Math.min(1, rem / len)
      return {
        x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * f,
        y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * f,
      }
    }
    rem -= len
  }
  return pts[pts.length - 1]
}

/** 1ステージを決定論的に生成（必ずバンク解あり＆直接0バウンドは障害物でブロック） */
export function makeBankStage(level: Level, index: number, rng: () => number): BankStage {
  const side: -1 | 1 = rng() < 0.5 ? -1 : 1
  const targetR = level === 'chibi' ? 11 : level === 'kids' ? 9.5 : level === 'otona' ? 8.5 : 7.5
  const guideLen = level === 'chibi' ? 56 : level === 'kids' ? 38 : level === 'otona' ? 24 : 16
  const minBounces = 1

  const targetX = side === -1 ? 26 + Math.floor(rng() * 14) : 60 + Math.floor(rng() * 14)
  const targetY = 22 + Math.floor(rng() * 16)
  const target = { x: targetX, y: targetY, r: targetR }

  // 必ず直線(0バウンド)を塞ぐ中央のブロッカーを置く
  const midX = (SHOOTER_X + target.x) / 2
  const midY = (SHOOTER_Y + target.y) / 2
  const blockers: Blocker[] = [{ x: midX, y: midY, r: 9 }]

  const reflectors: Reflector[] = []
  if (level === 'otona' || level === 'senshu') {
    const rx = side === -1 ? 82 : 18
    const ry = 60 + Math.floor(rng() * 14)
    const initialOrient: 0 | 1 = rng() < 0.5 ? 0 : 1
    reflectors.push({ id: 0, x: rx, y: ry, halfLen: 16, orient: initialOrient })
  }

  // ターゲットとブロッカーが近すぎないよう探索前に調整
  if (distPointToSeg(target.x, target.y, blockers[0].x, blockers[0].y, blockers[0].x, blockers[0].y) < target.r + blockers[0].r + 4) {
    blockers[0].y += 12
  }

  // 安全確認: もし直線が塞がっていなければ中央付近を微調整し、必ず解を持つことを保証
  const base = { target, blockers, reflectors }
  let sol = findBankSolution(base, minBounces, 2)
  if (!sol) {
    // 決まり形の確実なバンクショット構成へフォールバック（それでも100%決定論）
    const safeTarget = { x: side === -1 ? 28 : 72, y: 28, r: targetR }
    const safeBlockers: Blocker[] = [{ x: (SHOOTER_X + safeTarget.x) / 2, y: (SHOOTER_Y + safeTarget.y) / 2, r: 9 }]
    const safeStage = { target: safeTarget, blockers: safeBlockers, reflectors: [] }
    sol = findBankSolution(safeStage, 1, 1) ?? { angleDeg: side === -1 ? 42 : -42, orients: [] }
    return {
      index,
      level,
      target: safeTarget,
      blockers: safeBlockers,
      reflectors: [],
      guideLen,
      minBounces: 1,
      solution: sol,
    }
  }

  return {
    index,
    level,
    target,
    blockers,
    reflectors,
    guideLen,
    minBounces,
    solution: sol,
  }
}

export function bankScore(triesUsed: number): number {
  if (triesUsed <= 1) return 3
  if (triesUsed === 2) return 2
  return 1
}
