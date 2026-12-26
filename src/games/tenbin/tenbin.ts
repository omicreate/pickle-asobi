/**
 * ピクルくんの てんびん（数感覚・サビタイジング・合成/分解・等価推論・前代数）。
 * 数字や「＋」「＝」のドリル記号を一切使わず、穴のあいたボールとシーソーの傾きだけで
 * つり合い・補数・マイナスの風船・ミステリー玉「？」を体感させる。
 * React・DOM・Math.random() に依存しない純粋決定論エンジン。
 */
import type { Level } from '../../core/players'

export type TokenKind = 'w1' | 'w2' | 'w3' | 'w5' | 'lift1' | 'lift2'

export interface TokenDef {
  kind: TokenKind
  weight: number
  /** ドット（穴）または持ち上げ矢印の数 */
  dots: number
  /** 見た目（色だけでなく形と模様で識別する CUD 設計） */
  shape: 'circle' | 'square' | 'paddle' | 'melon' | 'balloon'
}

export const TOKENS: Record<TokenKind, TokenDef> = {
  w1: { kind: 'w1', weight: 1, dots: 1, shape: 'circle' },
  w2: { kind: 'w2', weight: 2, dots: 2, shape: 'square' },
  w3: { kind: 'w3', weight: 3, dots: 3, shape: 'paddle' },
  w5: { kind: 'w5', weight: 5, dots: 5, shape: 'melon' },
  lift1: { kind: 'lift1', weight: -1, dots: 1, shape: 'balloon' },
  lift2: { kind: 'lift2', weight: -2, dots: 2, shape: 'balloon' },
}

export const ROUNDS = 5
export const CONTEST_ROUNDS = 3

export interface TenbinRound {
  index: number
  level: Level
  /** 左皿の固定アイテム（正の重さ） */
  leftItems: TokenKind[]
  /** 左皿に隠されたミステリー玉（?）。null ならなし */
  mysteryWeight: number | null
  /** 左皿の真の合計 */
  leftTotal: number
  /** 右皿にあらかじめ置かれている固定おもり（引き算・風船パズル用） */
  rightLocked: TokenKind[]
  /** プレイヤーが置ける持ち駒（無限在庫ではなく種類リスト） */
  inventory: TokenKind[]
  /** 右皿に置ける最大個数 */
  maxPieces: number
  /** 目盛りヒントを標準で見せるか */
  showNotches: boolean
  /** 検証用に保証された正解手（最小・代表解） */
  exampleSolution: TokenKind[]
}

function randInt(rng: () => number, min: number, max: number): number {
  return min + Math.floor(rng() * (max - min + 1))
}

function decomposeSimple(target: number, allowed: TokenKind[]): TokenKind[] {
  const sorted = [...allowed].sort((a, b) => TOKENS[b].weight - TOKENS[a].weight)
  const out: TokenKind[] = []
  let rem = target
  for (const k of sorted) {
    const w = TOKENS[k].weight
    if (w <= 0) continue
    while (rem >= w) {
      out.push(k)
      rem -= w
    }
  }
  return out
}

/** 持ち駒の種類リスト（各種類は重複使用可）で、maxPieces 個以内に diff を作れるか BFS で厳密探索 */
export function solveTenbin(
  inventory: TokenKind[],
  diff: number,
  maxPieces: number,
): TokenKind[] | null {
  if (diff === 0) return []
  const queue: { sum: number; picks: TokenKind[] }[] = [{ sum: 0, picks: [] }]
  const seen = new Set<string>(['0:0'])
  let head = 0
  while (head < queue.length) {
    const cur = queue[head++]
    if (cur.picks.length >= maxPieces) continue
    for (const k of inventory) {
      const nextSum = cur.sum + TOKENS[k].weight
      const nextLen = cur.picks.length + 1
      if (nextSum === diff) return [...cur.picks, k]
      const key = `${nextLen}:${nextSum}`
      if (!seen.has(key)) {
        seen.add(key)
        queue.push({ sum: nextSum, picks: [...cur.picks, k] })
      }
    }
  }
  return null
}

/** 1ラウンドを決定論的に生成する（必ず exact solution を持つことを保証） */
export function makeTenbinRound(level: Level, index: number, rng: () => number): TenbinRound {
  if (level === 'chibi') {
    const target = randInt(rng, 2, 5)
    const leftItems = decomposeSimple(target, ['w1', 'w2'])
    const inventory: TokenKind[] = ['w1', 'w2']
    const maxPieces = 5
    const sol = solveTenbin(inventory, target, maxPieces) ?? decomposeSimple(target, inventory)
    return {
      index,
      level,
      leftItems,
      mysteryWeight: null,
      leftTotal: target,
      rightLocked: [],
      inventory,
      maxPieces,
      showNotches: true,
      exampleSolution: sol,
    }
  }

  if (level === 'kids') {
    const target = randInt(rng, 4, 10)
    // 5のまとまりや分解が見えるように 1〜3個 の自然な組を作る
    const leftItems = target <= 5 ? decomposeSimple(target, ['w2', 'w1']) : decomposeSimple(target, ['w5', 'w2', 'w1'])
    const inventory: TokenKind[] = ['w1', 'w2', 'w3', 'w5']
    const maxPieces = 4
    const sol = solveTenbin(inventory, target, maxPieces) ?? decomposeSimple(target, inventory)
    return {
      index,
      level,
      leftItems,
      mysteryWeight: null,
      leftTotal: target,
      rightLocked: [],
      inventory,
      maxPieces,
      showNotches: false,
      exampleSolution: sol,
    }
  }

  if (level === 'otona') {
    const useBalloon = index % 2 === 1 || rng() < 0.55
    if (useBalloon) {
      const target = randInt(rng, 3, 7)
      const extra = randInt(rng, 1, 3)
      const rightStart = target + extra
      const leftItems = decomposeSimple(target, ['w5', 'w3', 'w2', 'w1'])
      const rightLocked = decomposeSimple(rightStart, ['w5', 'w3', 'w2', 'w1'])
      const inventory: TokenKind[] = ['w1', 'w2', 'lift1', 'lift2']
      const maxPieces = 4
      const diff = target - rightStart // negative: needs lift balloons
      const sol = solveTenbin(inventory, diff, maxPieces)!
      return {
        index,
        level,
        leftItems,
        mysteryWeight: null,
        leftTotal: target,
        rightLocked,
        inventory,
        maxPieces,
        showNotches: false,
        exampleSolution: sol,
      }
    }
    const target = randInt(rng, 6, 12)
    const leftItems = decomposeSimple(target, ['w5', 'w3', 'w2'])
    const inventory: TokenKind[] = ['w1', 'w2', 'w3', 'w5', 'lift1']
    const maxPieces = 4
    const sol = solveTenbin(inventory, target, maxPieces)!
    return {
      index,
      level,
      leftItems,
      mysteryWeight: null,
      leftTotal: target,
      rightLocked: [],
      inventory,
      maxPieces,
      showNotches: false,
      exampleSolution: sol,
    }
  }

  // senshu: ミステリー玉「?」+ 引き算風船で物理トルク推理
  const mysteryWeight = randInt(rng, 2, 5)
  const knownLeft = randInt(rng, 1, 4)
  const leftItems = decomposeSimple(knownLeft, ['w3', 'w2', 'w1'])
  const leftTotal = mysteryWeight + knownLeft
  const rightLocked: TokenKind[] = leftTotal !== 5 && rng() < 0.45 ? ['w5'] : []
  const rightLockedSum = rightLocked.reduce((a, k) => a + TOKENS[k].weight, 0)
  const inventory: TokenKind[] = ['w1', 'w2', 'w3', 'w5', 'lift1', 'lift2']
  const maxPieces = 4
  const sol = solveTenbin(inventory, leftTotal - rightLockedSum, maxPieces)!
  return {
    index,
    level,
    leftItems,
    mysteryWeight,
    leftTotal,
    rightLocked,
    inventory,
    maxPieces,
    showNotches: false,
    exampleSolution: sol,
  }
}

export function sumTokens(items: TokenKind[]): number {
  return items.reduce((s, k) => s + TOKENS[k].weight, 0)
}

export function rightTotalOf(round: TenbinRound, placed: TokenKind[]): number {
  return sumTokens(round.rightLocked) + sumTokens(placed)
}

/** 傾き角度（度）。右が重いと +、左が重いと -（最大 ±18°） */
export function tiltAngle(leftTotal: number, rightTotal: number): number {
  const diff = rightTotal - leftTotal
  return Math.max(-18, Math.min(18, diff * 4.5))
}

export function isBalanced(round: TenbinRound, placed: TokenKind[]): boolean {
  if (placed.length === 0) return false
  return rightTotalOf(round, placed) === round.leftTotal
}

/** 1ラウンドの得点（操作回数に応じて 3 / 2 / 1 てん） */
export function scoreRound(level: Level, actionsUsed: number, exampleLen: number): number {
  if (level === 'chibi') return 3
  const par = Math.max(2, exampleLen + 1)
  if (actionsUsed <= par) return 3
  if (actionsUsed <= par + 2) return 2
  return 1
}
