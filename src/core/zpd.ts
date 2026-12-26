/**
 * ZPD（最近接発達領域）動的スキャフォールディング状態機械＋150ms誤爆ガード。
 * 罰ゲームではなく「2連続ミスで補助を1段足す / 3連続成功で補助を1段外す」を純粋関数で扱う。
 */
export type ScaffoldLevel = 0 | 1 | 2

export interface ZpdState {
  streak: number
  consecutiveMisses: number
  totalMisses: number
  scaffold: ScaffoldLevel
}

export function createZpd(initial: ScaffoldLevel = 0): ZpdState {
  return { streak: 0, consecutiveMisses: 0, totalMisses: 0, scaffold: initial }
}

/** 正解・成功時：3連続で足場を1段はずす（最小0） */
export function zpdHit(s: ZpdState): ZpdState {
  const nextStreak = s.streak + 1
  if (nextStreak >= 3) {
    return {
      streak: 0,
      consecutiveMisses: 0,
      totalMisses: s.totalMisses,
      scaffold: Math.max(0, s.scaffold - 1) as ScaffoldLevel,
    }
  }
  return { ...s, streak: nextStreak, consecutiveMisses: 0 }
}

/** ミス・つまずき時：2連続で足場を1段ふやす（最大2） */
export function zpdMiss(s: ZpdState): ZpdState {
  const nextMiss = s.consecutiveMisses + 1
  const totalMisses = s.totalMisses + 1
  if (nextMiss >= 2) {
    return {
      streak: 0,
      consecutiveMisses: 0,
      totalMisses,
      scaffold: Math.min(2, s.scaffold + 1) as ScaffoldLevel,
    }
  }
  return { streak: 0, consecutiveMisses: nextMiss, totalMisses, scaffold: s.scaffold }
}

/** 問題切替直後の連打誤爆を防ぐタッチガード（デフォルト 150ms） */
export function touchGuardReady(elapsedMs: number, guardMs = 150): boolean {
  return elapsedMs >= guardMs
}
