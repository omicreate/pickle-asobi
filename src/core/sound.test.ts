import { describe, expect, it } from 'vitest'
import { isVoiceDucking, PB_IMPACT_HZ, PENTATONIC, setVoiceDucking } from './sound'

describe('sound UX constants & ducking', () => {
  it('USAP規格のピックルボール打球中心周波数帯(1,100〜1,250Hz)にある', () => {
    expect(PB_IMPACT_HZ).toBeGreaterThanOrEqual(1100)
    expect(PB_IMPACT_HZ).toBeLessThanOrEqual(1250)
  })

  it('Cメジャー・ペンタトニック音階が昇順で10音そろう', () => {
    expect(PENTATONIC).toHaveLength(10)
    for (let i = 1; i < PENTATONIC.length; i++) {
      expect(PENTATONIC[i]).toBeGreaterThan(PENTATONIC[i - 1])
    }
  })

  it('ボイス読み上げダッキングの状態を安全に切り替えられる', () => {
    setVoiceDucking(true)
    expect(isVoiceDucking()).toBe(true)
    setVoiceDucking(false)
    expect(isVoiceDucking()).toBe(false)
  })
})
