/** おとなも むちゅうの3本（ラインぎわ ストップ・リアクション ボレー・ピタッと 10びょう） */
import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../core/rng'
import { badness, createLs, judge, LINE, LINE_W, makeRoll, posAt, restPos, stepLs, stopBall, TIME_SCALE } from './linestop/linestop'
import type { LsEvent } from './linestop/linestop'
import { createRx, FOUL_MS, stepRx, tapRx, totals, TRIES as RX_TRIES } from './reaction/reaction'
import type { RxEvent } from './reaction/reaction'
import { createS10, HIDE_AT, stepS10, tapS10, TRIES as S10_TRIES, visible } from './stop10/stop10'

const DT = 1 / 60

describe('ラインぎわ ストップ', () => {
  it('ラインに触れたらイン（真下＝中心で見る）。上から重なって見えても、真下が外ならアウト', () => {
    expect(judge(LINE + 1).kind).toBe('line')
    expect(judge(LINE + LINE_W).kind).toBe('line')
    // ボールの はしはラインに重なるが、中心はラインの外
    expect(judge(LINE + LINE_W + 2).kind).toBe('out')
    const c = judge(LINE - 10)
    expect(c.kind).toBe('in')
    if (c.kind === 'in') expect(c.gap).toBeCloseTo(10 - 0.8, 6)
    expect(badness({ kind: 'line' })).toBeLessThan(badness({ kind: 'in', gap: 1 }))
    expect(badness({ kind: 'in', gap: 300 })).toBeLessThan(badness({ kind: 'out', over: 0.1 }))
  })

  it('ころがりは、決めた所で自然に止まる', () => {
    const rand = mulberry32(4)
    for (let i = 0; i < 50; i++) {
      const r = makeRoll(rand)
      expect(posAt(r, 999)).toBeCloseTo(restPos(r), 6)
    }
  })

  it('同じ球でも、ちびっこの方はゆっくり進む', () => {
    expect(TIME_SCALE.chibi).toBeLessThan(TIME_SCALE.senshu)
    const s = createLs(['chibi', 'senshu'], mulberry32(1))
    stepLs(s, 2)
    stepLs(s, 0.5)
    expect(s.lanes[0].pos).toBeLessThan(s.lanes[1].pos)
  })

  it('ラインに近く止めた人の勝ち。先に3本で終わり', () => {
    const s = createLs(['otona', 'otona'], mulberry32(2))
    const ev: LsEvent[] = []
    for (let i = 0; i < 4000 && s.phase !== 'over'; i++) {
      // 下の人は ラインの10cm手前で止める。上の人は止めない（たいていアウト）
      if (s.phase === 'roll' && !s.lanes[0].stopped && s.lanes[0].pos >= LINE - 10) stopBall(s, 0, ev)
      ev.push(...stepLs(s, DT))
    }
    expect(ev.find((e) => e.type === 'over')).toMatchObject({ winner: 0 })
    expect(s.wins[0]).toBe(3)
  })
})

describe('リアクション ボレー', () => {
  it('球が見えてからタップまでの時間を5回はかる。早すぎたらフライング', () => {
    const rand = mulberry32(3)
    const s = createRx('kids', rand)
    const ev: RxEvent[] = []
    let i = 0
    while (s.phase !== 'over' && i++ < 100000) {
      ev.push(...stepRx(s, DT, rand))
      // 1回目はフライング、あとは球が見えて 0.25秒後
      if (s.results.length === 0 && s.phase === 'wait' && s.t > 0.5) tapRx(s, ev, rand)
      else if (s.phase === 'go' && s.t >= 0.25) tapRx(s, ev, rand)
    }
    expect(s.results).toHaveLength(RX_TRIES)
    expect(s.results[0]).toBe(FOUL_MS)
    expect(s.fouls).toBe(1)
    const t = totals(s)
    expect(t.score).toBe(t.avg + 100)
  })

  it('おとな・せんしゅにはフェイントがまざる', () => {
    let fakes = 0
    for (let seed = 1; seed < 40; seed++) {
      const rand = mulberry32(seed)
      const s = createRx('senshu', rand)
      for (let i = 0; i < 600; i++) for (const e of stepRx(s, DT, rand)) if (e.type === 'fake') fakes++
    }
    expect(fakes).toBeGreaterThan(3)
  })
})

describe('ピタッと 10びょう', () => {
  it('10秒とのずれを3回はかり、いちばん近い記録が残る', () => {
    const s = createS10('otona')
    const stops = [9.5, 10.12, 10.6]
    for (const at of stops) {
      tapS10(s)
      while (s.t + DT < at) stepS10(s, DT)
      s.t = at
      tapS10(s)
      while (s.phase === 'shown') stepS10(s, DT)
    }
    expect(s.results).toEqual([500, 120, 600])
    expect(s.phase).toBe('over')
    expect(S10_TRIES).toBe(3)
  })

  it('時計は とちゅうで見えなくなる（せんしゅほど早い）', () => {
    expect(HIDE_AT.senshu).toBeLessThan(HIDE_AT.chibi)
    const s = createS10('otona')
    tapS10(s)
    stepS10(s, 2)
    expect(visible(s)).toBe(true)
    stepS10(s, 2)
    expect(visible(s)).toBe(false)
  })
})
