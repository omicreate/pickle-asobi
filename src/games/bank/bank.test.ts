import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { bankScore, makeBankStage, pointOnPolyline, traceBankShot } from './bank'

describe('カクド パズル（純粋エンジン & レイキャスト）', () => {
  it('同じシードなら完全に同じステージが出る', () => {
    const a = makeBankStage('kids', 0, mulberry32(123))
    const b = makeBankStage('kids', 0, mulberry32(123))
    expect(a).toEqual(b)
  })

  it('10,000シード × 4レベル モンテカルロ検証：全ステージに必ずバンク正解解がある', () => {
    for (const lv of LEVELS) {
      for (let seed = 1; seed <= 2500; seed++) {
        const st = makeBankStage(lv, seed % 5, mulberry32(seed * 6151 + lv.length * 31))
        const trace = traceBankShot(st, st.solution.angleDeg, st.solution.orients, 4)
        expect(trace.hitTarget).toBe(true)
        expect(trace.hitBlocker).toBe(false)
        expect(trace.bounces).toBeGreaterThanOrEqual(st.minBounces)
        expect(trace.points.length).toBeGreaterThanOrEqual(3)
      }
    }
  })

  it('ポリライン補間が始点と終点を正確に返す', () => {
    const pts = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
    expect(pointOnPolyline(pts, 0)).toEqual({ x: 0, y: 0 })
    expect(pointOnPolyline(pts, 5)).toEqual({ x: 5, y: 0 })
    expect(pointOnPolyline(pts, 15)).toEqual({ x: 10, y: 5 })
    expect(pointOnPolyline(pts, 99)).toEqual({ x: 10, y: 10 })
  })

  it('少ないトライ回数ほど高得点', () => {
    expect(bankScore(1)).toBe(3)
    expect(bankScore(2)).toBe(2)
    expect(bankScore(3)).toBe(1)
  })
})
