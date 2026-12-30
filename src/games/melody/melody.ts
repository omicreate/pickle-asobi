/**
 * まねっこ メロディ（視空間＆聴覚ワーキングメモリ・逆順再生・鏡面変換）。
 * 各パッドは「色 × 形 × SVG模様 × Cメジャーペンタトニック音高」の4重冗長CUD設計。
 * React・DOM・Math.random() に依存しない純粋決定論エンジン。
 */
import type { Level } from '../../core/players'

export type PadShape = 'circle' | 'triangle' | 'square' | 'star' | 'diamond' | 'hex'
export type PadPattern = 'dots' | 'stripes' | 'grid' | 'solid' | 'ring' | 'diag'

export interface PadDef {
  index: number
  shape: PadShape
  pattern: PadPattern
  /** ペンタトニック音階ステップ */
  note: number
  /** tokens.css の色変数名 */
  colorVar: string
}

export const ALL_PADS: PadDef[] = [
  { index: 0, shape: 'circle', pattern: 'dots', note: 0, colorVar: '--sunny' },
  { index: 1, shape: 'triangle', pattern: 'stripes', note: 1, colorVar: '--p1' },
  { index: 2, shape: 'square', pattern: 'grid', note: 2, colorVar: '--pink' },
  { index: 3, shape: 'star', pattern: 'solid', note: 3, colorVar: '--pk-body' },
  { index: 4, shape: 'diamond', pattern: 'ring', note: 4, colorVar: '--p0' },
  { index: 5, shape: 'hex', pattern: 'diag', note: 5, colorVar: '--lime' },
]

export type MelodyRule = 'forward' | 'reverse' | 'mirror'

export interface MelodyStage {
  stage: number
  padCount: 4 | 6
  sequence: number[]
  rule: MelodyRule
  /** プレイヤーが押すべき正解の順番 */
  expected: number[]
  /** 1手あたりの点灯時間（ms） */
  stepMs: number
  /** 残りミス許容（ちびっこは初回リプレイ救済つき） */
  lives: number
}

export const CHIBI_MAX_STAGES = 5
export const CONTEST_MAX_STAGES = 8
export const MAX_STAGES = 10

/** 鏡面反転（2列グリッドで左右を入れ替える：0<->1, 2<->3, 4<->5） */
export function mirrorPad(padIdx: number, padCount: 4 | 6): number {
  if (padIdx < 0 || padIdx >= padCount) return padIdx
  return padIdx % 2 === 0 ? padIdx + 1 : padIdx - 1
}

export function expectedSequence(sequence: number[], rule: MelodyRule, padCount: 4 | 6): number[] {
  if (rule === 'reverse') return [...sequence].reverse()
  if (rule === 'mirror') return sequence.map((p) => mirrorPad(p, padCount))
  return [...sequence]
}

export function padCountFor(level: Level): 4 | 6 {
  return level === 'senshu' ? 6 : 4
}

export function initialLives(level: Level): number {
  if (level === 'chibi') return 2
  if (level === 'kids') return 2
  if (level === 'otona') return 2
  return 1
}

/** ステージ番号（1始まり）とレベルから決定論的に問題列を生成 */
export function makeMelodyStage(level: Level, stage: number, rng: () => number): MelodyStage {
  const padCount = padCountFor(level)
  const baseLen =
    level === 'chibi'
      ? Math.min(5, 1 + stage) // 2,3,4,5,5
      : level === 'kids'
        ? Math.min(7, 2 + Math.ceil(stage * 0.7)) // 3,4,5,5,6,7...
        : level === 'otona'
          ? Math.min(9, 2 + Math.ceil(stage * 0.85))
          : Math.min(10, 3 + Math.ceil(stage * 0.8))

  let rule: MelodyRule = 'forward'
  if (level === 'kids' && stage >= 5) {
    rule = stage % 2 === 1 ? 'reverse' : 'forward'
  } else if (level === 'otona' && stage >= 2) {
    rule = stage % 2 === 0 ? 'reverse' : 'forward'
  } else if (level === 'senshu' && stage >= 2) {
    if (stage % 3 === 2) rule = 'reverse'
    else if (stage % 3 === 0) rule = 'mirror'
    else rule = 'forward'
  }

  const sequence: number[] = []
  for (let i = 0; i < baseLen; i++) {
    let next = Math.floor(rng() * padCount)
    // 3連続同じ音は避けてリズムを気持ちよくする
    if (i >= 2 && sequence[i - 1] === next && sequence[i - 2] === next) {
      next = (next + 1 + Math.floor(rng() * (padCount - 1))) % padCount
    }
    sequence.push(next)
  }

  const stepMs =
    level === 'chibi' ? 760 : level === 'kids' ? 600 : level === 'otona' ? 490 : 410

  return {
    stage,
    padCount,
    sequence,
    rule,
    expected: expectedSequence(sequence, rule, padCount),
    stepMs,
    lives: initialLives(level),
  }
}

export type InputOutcome = 'continue' | 'stage-clear' | 'slip'

export function checkPadTap(
  expected: number[],
  progress: number,
  tappedPad: number,
): InputOutcome {
  if (progress < 0 || progress >= expected.length) return 'slip'
  if (expected[progress] !== tappedPad) return 'slip'
  if (progress + 1 >= expected.length) return 'stage-clear'
  return 'continue'
}
