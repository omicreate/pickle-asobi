import { describe, expect, it } from 'vitest'
import { createZpd, touchGuardReady, zpdHit, zpdMiss } from './zpd'

describe('ZPD スキャフォールディング', () => {
  it('2連続ミスで足場が1段上がり、最大2で止まる', () => {
    let s = createZpd(0)
    s = zpdMiss(s)
    expect(s.scaffold).toBe(0)
    s = zpdMiss(s)
    expect(s.scaffold).toBe(1)
    s = zpdMiss(zpdMiss(s))
    expect(s.scaffold).toBe(2)
    s = zpdMiss(zpdMiss(s))
    expect(s.scaffold).toBe(2)
    expect(s.totalMisses).toBe(6)
  })

  it('3連続成功で足場が1段外れ、最小0で止まる', () => {
    let s = createZpd(2)
    s = zpdHit(zpdHit(s))
    expect(s.scaffold).toBe(2)
    s = zpdHit(s)
    expect(s.scaffold).toBe(1)
    s = zpdHit(zpdHit(zpdHit(s)))
    expect(s.scaffold).toBe(0)
    s = zpdHit(zpdHit(zpdHit(s)))
    expect(s.scaffold).toBe(0)
  })

  it('150ms タッチガードは 150ms 未満を弾き、150ms 以上を通す', () => {
    expect(touchGuardReady(0)).toBe(false)
    expect(touchGuardReady(149)).toBe(false)
    expect(touchGuardReady(150)).toBe(true)
    expect(touchGuardReady(250)).toBe(true)
  })
})
