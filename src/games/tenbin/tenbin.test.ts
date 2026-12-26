import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { isBalanced, makeTenbinRound, rightTotalOf, scoreRound, solveTenbin, tiltAngle, TOKENS } from './tenbin'

describe('ピクルくんの てんびん（純粋エンジン）', () => {
  it('同じシードなら完全に同じ問題が出る（じゅんばんモード公平性）', () => {
    const a = makeTenbinRound('kids', 0, mulberry32(42))
    const b = makeTenbinRound('kids', 0, mulberry32(42))
    expect(a).toEqual(b)
  })

  it('10,000シード × 4レベル モンテカルロ検証：全問が必ず解けて破綻ゼロ', () => {
    for (const lv of LEVELS) {
      let balloonSeen = 0
      let mysterySeen = 0
      for (let seed = 1; seed <= 2500; seed++) {
        const rng = mulberry32(seed * 7919 + lv.length * 13)
        const r = makeTenbinRound(lv, seed % 5, rng)
        expect(r.exampleSolution.length).toBeGreaterThan(0)
        expect(r.exampleSolution.length).toBeLessThanOrEqual(r.maxPieces)
        expect(isBalanced(r, r.exampleSolution)).toBe(true)
        const lockedSum = r.rightLocked.reduce((a, k) => a + TOKENS[k].weight, 0)
        const solved = solveTenbin(r.inventory, r.leftTotal - lockedSum, r.maxPieces)
        expect(solved).not.toBeNull()
        expect(rightTotalOf(r, solved!)).toBe(r.leftTotal)
        if (r.rightLocked.length > 0 && r.leftTotal < lockedSum) balloonSeen++
        if (r.mysteryWeight !== null) mysterySeen++
      }
      if (lv === 'chibi') {
        expect(balloonSeen).toBe(0)
        expect(mysterySeen).toBe(0)
      }
      if (lv === 'otona') {
        expect(balloonSeen).toBeGreaterThan(500)
      }
      if (lv === 'senshu') {
        expect(mysterySeen).toBe(2500)
      }
    }
  })

  it('傾き角度は左右差に比例し ±18° でクランプされる', () => {
    expect(tiltAngle(5, 5)).toBe(0)
    expect(tiltAngle(5, 7)).toBeGreaterThan(0)
    expect(tiltAngle(7, 5)).toBeLessThan(0)
    expect(tiltAngle(1, 20)).toBe(18)
    expect(tiltAngle(20, 1)).toBe(-18)
  })

  it('得点ロジックはちびっこ常に満点、他は少ない手数ほど高得点', () => {
    expect(scoreRound('chibi', 10, 2)).toBe(3)
    expect(scoreRound('kids', 2, 2)).toBe(3)
    expect(scoreRound('kids', 5, 2)).toBe(2)
    expect(scoreRound('kids', 12, 2)).toBe(1)
  })
})
