/**
 * あべこべ ストップ（実行機能：抑制制御 Go/No-Go・認知的柔軟性 DCCS ルール切替・ストループ干渉）。
 * 1台を机に置いて向かい合う2人対戦（上下それぞれが自分のレベルの認知ルールで同じビートに挑む！）。
 * React・DOM・Math.random() に依存しない純粋決定論エンジン。
 */
import type { Level, Side } from '../../core/players'
import { LEVEL_INFO } from '../../core/players'

export type StimShape = 'circle' | 'star'
export type StimPattern = 'dots' | 'stripes'

export type AbekobeRule =
  | { kind: 'shape'; target: StimShape; invert: boolean }
  | { kind: 'pattern'; target: StimPattern; invert: boolean }

export interface PlayerStimulus {
  shape: StimShape
  pattern: StimPattern
  /** ストループ文字（おとな・せんしゅ向け。矛盾ラベルを表示する） */
  word: StimShape | null
  /** 期待される正解行動（true = タップ / false = ガマン） */
  isGo: boolean
  rule: AbekobeRule
  /** このラウンドでルールが切り替わったか */
  ruleChanged: boolean
}

export interface AbekobeRound {
  index: number
  isGo: boolean
  stimuli: [PlayerStimulus, PlayerStimulus]
}

export const WIN_SCORE = 5
export const HOLD_MS = 1600
export const GUARD_MS = 150
/** Go比率（思わず押す優勢反応を育てるため約68%） */
export const GO_PROB = 0.68

export function matchesRule(shape: StimShape, pattern: StimPattern, rule: AbekobeRule): boolean {
  const raw = rule.kind === 'shape' ? shape === rule.target : pattern === rule.target
  return rule.invert ? !raw : raw
}

/** レベルとラウンド番号から、そのプレイヤーの現在ルールを決定論的に決める */
export function ruleFor(level: Level, roundIndex: number): { rule: AbekobeRule; changed: boolean } {
  if (level === 'chibi') {
    return { rule: { kind: 'shape', target: 'circle', invert: false }, changed: false }
  }
  if (level === 'kids') {
    // 3ラウンドごとに DCCS ルール切替（かたち ⇄ もよう）
    const phase = Math.floor(roundIndex / 3) % 2
    const rule: AbekobeRule =
      phase === 0
        ? { kind: 'shape', target: 'circle', invert: false }
        : { kind: 'pattern', target: 'stripes', invert: false }
    return { rule, changed: roundIndex > 0 && roundIndex % 3 === 0 }
  }
  if (level === 'otona') {
    // 3ラウンドごとに切替＋否定ルール（〜 いがい！）
    const phase = Math.floor(roundIndex / 3) % 3
    const rule: AbekobeRule =
      phase === 0
        ? { kind: 'shape', target: 'circle', invert: false }
        : phase === 1
          ? { kind: 'pattern', target: 'stripes', invert: false }
          : { kind: 'shape', target: 'star', invert: true }
    return { rule, changed: roundIndex > 0 && roundIndex % 3 === 0 }
  }
  // senshu: 2ラウンドごとの高速ルール反転＋否定
  const phase = Math.floor(roundIndex / 2) % 4
  const rule: AbekobeRule =
    phase === 0
      ? { kind: 'shape', target: 'circle', invert: false }
      : phase === 1
        ? { kind: 'pattern', target: 'dots', invert: false }
        : phase === 2
          ? { kind: 'pattern', target: 'stripes', invert: true }
          : { kind: 'shape', target: 'star', invert: false }
  return { rule, changed: roundIndex > 0 && roundIndex % 2 === 0 }
}

function buildStimulus(level: Level, roundIndex: number, wantGo: boolean, rng: () => number): PlayerStimulus {
  const { rule, changed } = ruleFor(level, roundIndex)
  const shapes: StimShape[] = ['circle', 'star']
  const patterns: StimPattern[] = ['dots', 'stripes']

  // ルールに完全一致する候補から決定論的に1つ選ぶ（曖昧さゼロを保証）
  const candidates: { shape: StimShape; pattern: StimPattern }[] = []
  for (const shape of shapes) {
    for (const pattern of patterns) {
      if (matchesRule(shape, pattern, rule) === wantGo) {
        candidates.push({ shape, pattern })
      }
    }
  }
  const pick = candidates[Math.floor(rng() * candidates.length)]
  // おとな・せんしゅには約70%で「形と矛盾するストループ文字」を乗せる
  let word: StimShape | null = null
  if (level === 'otona' || level === 'senshu') {
    const conflictChance = level === 'senshu' ? 0.85 : 0.65
    if (rng() < conflictChance) {
      word = pick.shape === 'circle' ? 'star' : 'circle'
    } else {
      word = pick.shape
    }
  }

  return {
    shape: pick.shape,
    pattern: pick.pattern,
    word,
    isGo: matchesRule(pick.shape, pick.pattern, rule),
    rule,
    ruleChanged: changed,
  }
}

export function makeAbekobeRound(levels: [Level, Level], index: number, rng: () => number): AbekobeRound {
  const isGo = rng() < GO_PROB
  return {
    index,
    isGo,
    stimuli: [
      buildStimulus(levels[0], index, isGo, rng),
      buildStimulus(levels[1], index, isGo, rng),
    ],
  }
}

export type TapResolution =
  | { kind: 'win'; winner: Side; reason: 'fast' | 'opponent-trap' }
  | { kind: 'wait' }

export function cpuProfileFor(level: Level): { reactMs: number; missProb: number } {
  if (level === 'chibi') return { reactMs: 1150, missProb: 0.18 }
  if (level === 'kids') return { reactMs: 880, missProb: 0.12 }
  if (level === 'otona') return { reactMs: 640, missProb: 0.06 }
  return { reactMs: 470, missProb: 0.02 }
}

/** Go 時は pressDelay 加味で勝者判定、No-Go 時は押した側の相手がポイント獲得 */
export function resolveAbekobeTap(
  round: AbekobeRound,
  side: Side,
  elapsedMs: number,
  levels: [Level, Level],
): { winner: Side; reason: 'fast' | 'opponent-trap'; adjustedMs: number } {
  const adjustedMs = elapsedMs + LEVEL_INFO[levels[side]].pressDelay
  if (round.isGo) {
    return { winner: side, reason: 'fast', adjustedMs }
  }
  const other: Side = side === 0 ? 1 : 0
  return { winner: other, reason: 'opponent-trap', adjustedMs }
}
