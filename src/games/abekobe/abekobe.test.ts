import { describe, expect, it } from 'vitest'
import { LEVELS } from '../../core/players'
import { mulberry32 } from '../../core/rng'
import { GO_PROB, makeAbekobeRound, matchesRule, resolveAbekobeTap } from './abekobe'

describe('あべこべ ストップ（純粋エンジン）', () => {
  it('10,000シード モンテカルロ検証：刺激と正解行動が100%一致し Go 比率が健全', () => {
    for (const lv of LEVELS) {
      let goCount = 0
      let switched = 0
      let stroopConflict = 0
      const total = 2500
      for (let seed = 1; seed <= total; seed++) {
        const r = makeAbekobeRound([lv, lv], seed % 12, mulberry32(seed * 9973 + lv.length * 41))
        for (const st of r.stimuli) {
          expect(st.isGo).toBe(r.isGo)
          expect(matchesRule(st.shape, st.pattern, st.rule)).toBe(r.isGo)
          if (st.ruleChanged) switched++
          if (st.word && st.word !== st.shape) stroopConflict++
        }
        if (r.isGo) goCount++
      }
      const ratio = goCount / total
      expect(ratio).toBeGreaterThan(GO_PROB - 0.06)
      expect(ratio).toBeLessThan(GO_PROB + 0.06)
      if (lv === 'chibi') {
        expect(switched).toBe(0)
        expect(stroopConflict).toBe(0)
      } else {
        expect(switched).toBeGreaterThan(0)
      }
      if (lv === 'otona' || lv === 'senshu') {
        expect(stroopConflict).toBeGreaterThan(1000)
      }
    }
  })

  it('No-Go トラップを押すと相手がポイントを獲得する', () => {
    const rng = mulberry32(1)
    let trap = makeAbekobeRound(['kids', 'otona'], 1, rng)
    while (trap.isGo) trap = makeAbekobeRound(['kids', 'otona'], 1, rng)
    const res = resolveAbekobeTap(trap, 1, 300, ['kids', 'otona'])
    expect(res.winner).toBe(0)
    expect(res.reason).toBe('opponent-trap')
  })

  it('Go ビートは押した側が勝ち、非対称ハンデ遅延が加算される', () => {
    const rng = mulberry32(2)
    let go = makeAbekobeRound(['chibi', 'senshu'], 0, rng)
    while (!go.isGo) go = makeAbekobeRound(['chibi', 'senshu'], 0, rng)
    const a = resolveAbekobeTap(go, 0, 400, ['chibi', 'senshu'])
    const b = resolveAbekobeTap(go, 1, 400, ['chibi', 'senshu'])
    expect(a.winner).toBe(0)
    expect(b.winner).toBe(1)
    expect(a.adjustedMs).toBeLessThan(b.adjustedMs)
  })
})
