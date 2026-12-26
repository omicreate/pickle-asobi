import { describe, expect, it } from 'vitest'
import { GAMES } from '../shell/games'
import { GAME_PILLAR, PILLAR_ORDER, summarizePillars, TALK_PROMPT } from './cognition'

describe('知育5領域マッピング', () => {
  it('すべてのゲームに知育領域が割り当てられている', () => {
    for (const g of GAMES) {
      expect(PILLAR_ORDER).toContain(GAME_PILLAR[g.id])
    }
  })

  it('ローカル集計が領域ごとの回数と比率を正しく返す', () => {
    const res = summarizePillars({ tenbin: 4, bank: 2, melody: 1, abekobe: 2, ishin: 1, unknown: 99 })
    const map = Object.fromEntries(res.map((r) => [r.id, r]))
    expect(map.number.count).toBe(4)
    expect(map.number.ratio).toBe(1)
    expect(map.spatial.count).toBe(2)
    expect(map.spatial.ratio).toBe(0.5)
    expect(map.memory.count).toBe(1)
    expect(map.focus.count).toBe(2)
    expect(map.social.count).toBe(1)
  })

  it('知育4本に おやこトーク のタネがある', () => {
    for (const id of ['tenbin', 'melody', 'bank', 'abekobe'] as const) {
      expect(TALK_PROMPT[id]).toBeTruthy()
    }
  })
})
