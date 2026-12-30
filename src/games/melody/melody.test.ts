import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { checkPadTap, expectedSequence, makeMelodyStage, mirrorPad } from './melody'

describe('まねっこ メロディ（純粋エンジン）', () => {
  it('鏡面反転が対称（2回かけると元に戻る）', () => {
    for (const count of [4, 6] as const) {
      for (let i = 0; i < count; i++) {
        const m = mirrorPad(i, count)
        expect(m).not.toBe(i)
        expect(mirrorPad(m, count)).toBe(i)
      }
    }
  })

  it('逆順・鏡面の expected 計算が正確', () => {
    expect(expectedSequence([0, 2, 3], 'forward', 4)).toEqual([0, 2, 3])
    expect(expectedSequence([0, 2, 3], 'reverse', 4)).toEqual([3, 2, 0])
    expect(expectedSequence([0, 2, 5], 'mirror', 6)).toEqual([1, 3, 4])
  })

  it('10,000シード モンテカルロ検証：範囲外ゼロ・3連続なし・ルール分布正常', () => {
    for (const lv of LEVELS) {
      let reverseCount = 0
      let mirrorCount = 0
      for (let seed = 1; seed <= 2500; seed++) {
        const stageNo = 1 + (seed % 6)
        const s = makeMelodyStage(lv, stageNo, mulberry32(seed * 3571 + lv.length * 19))
        expect(s.sequence.length).toBeGreaterThanOrEqual(2)
        expect(s.expected.length).toBe(s.sequence.length)
        for (const p of [...s.sequence, ...s.expected]) {
          expect(p).toBeGreaterThanOrEqual(0)
          expect(p).toBeLessThan(s.padCount)
        }
        // 3連続同一音が出ないこと
        for (let i = 2; i < s.sequence.length; i++) {
          expect(s.sequence[i] === s.sequence[i - 1] && s.sequence[i] === s.sequence[i - 2]).toBe(false)
        }
        if (s.rule === 'reverse') reverseCount++
        if (s.rule === 'mirror') mirrorCount++
      }
      if (lv === 'chibi') {
        expect(reverseCount).toBe(0)
        expect(mirrorCount).toBe(0)
      }
      if (lv === 'kids' || lv === 'otona') {
        expect(reverseCount).toBeGreaterThan(200)
      }
      if (lv === 'senshu') {
        expect(mirrorCount).toBeGreaterThan(500)
        expect(reverseCount).toBeGreaterThan(500)
      }
    }
  })

  it('タップ判定が continue / stage-clear / slip を正しく返す', () => {
    const seq = [1, 3, 0]
    expect(checkPadTap(seq, 0, 1)).toBe('continue')
    expect(checkPadTap(seq, 1, 3)).toBe('continue')
    expect(checkPadTap(seq, 2, 0)).toBe('stage-clear')
    expect(checkPadTap(seq, 1, 2)).toBe('slip')
  })
})
