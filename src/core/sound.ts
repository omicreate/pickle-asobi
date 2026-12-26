/**
 * 効果音は Web Audio で合成する（音声ファイルを持たない＝軽い・オフラインでも鳴る）。
 * iOS は指で触れるまで音が出ないので、最初のタップで unlockAudio() を呼ぶ。
 * DynamicsCompressorNode を通し、2人同時連打でも音割れしないように保護する。
 */
import { getSettings } from './settings'

let ctx: AudioContext | null = null
let masterBus: AudioNode | null = null
let lastHapticAt = 0

/** Cメジャー・ペンタトニック（どの順で鳴らしても心地よいヨナ抜き音階） */
const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]

/** 音を鳴らす土台（効果音と声で共通。設定に関係なく作る） */
export function audioContext(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AC) return null
    ctx = new AC()
    if (typeof ctx.createDynamicsCompressor === 'function') {
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -14
      comp.knee.value = 18
      comp.ratio.value = 6
      comp.attack.value = 0.003
      comp.release.value = 0.15
      comp.connect(ctx.destination)
      masterBus = comp
    } else {
      masterBus = ctx.destination
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

function dest(a: AudioContext): AudioNode {
  return masterBus ?? a.destination
}

/** 効果音用（「おと なし」のときは鳴らさない） */
function audio(): AudioContext | null {
  return getSettings().sound ? audioContext() : null
}

export function unlockAudio(): void {
  const a = audioContext()
  if (!a) return
  // 無音を1回鳴らして iOS の制限を外す
  const buf = a.createBuffer(1, 1, 22050)
  const src = a.createBufferSource()
  src.buffer = buf
  src.connect(a.destination)
  src.start(0)
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'sine', vol = 0.25, endFreq?: number) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + start
  const osc = a.createOscillator()
  const gain = a.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.006)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  osc.connect(gain).connect(dest(a))
  osc.start(t)
  osc.stop(t + dur + 0.02)
}

function noise(start: number, dur: number, freq: number, vol = 0.3) {
  const a = audio()
  if (!a) return
  const t = a.currentTime + start
  const len = Math.max(1, Math.floor(a.sampleRate * dur))
  const buf = a.createBuffer(1, len, a.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2
  const src = a.createBufferSource()
  src.buffer = buf
  const filter = a.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = freq
  filter.Q.value = 1.2
  const gain = a.createGain()
  gain.gain.value = vol
  src.connect(filter).connect(gain).connect(dest(a))
  src.start(t)
}

export const sfx = {
  /** パドルで打った「ポコッ」（ピックルボールらしい乾いた音） */
  pop(strength = 0.5) {
    noise(0, 0.05, 1800 + strength * 900, 0.45)
    tone(900 + strength * 300, 0, 0.07, 'triangle', 0.18, 500)
  },
  /** ラリーで打った音。振りの強さで変わる：そっと当てると柔らかい「ポン」、強く振ると高く鋭い「パコーン」 */
  hit(power = 0.5) {
    const k = Math.min(1.4, Math.max(0, power))
    noise(0, 0.05 - k * 0.012, 1500 + k * 1100, 0.3 + k * 0.2)
    tone(820 + k * 380, 0, 0.07, 'triangle', 0.13 + k * 0.07, 500)
    // 強く振ったときは低い「バシッ」を重ねる
    if (k > 0.8) tone(180, 0, 0.06, 'square', 0.05 * (k - 0.6), 90)
  },
  bounce() {
    tone(260, 0, 0.09, 'sine', 0.18, 140)
  },
  /** ペンタトニック音階のマリンバ音（数える・並べる・跳ね返る操作が音楽になる） */
  note(step: number, dur = 0.24) {
    const idx = ((Math.round(step) % PENTATONIC.length) + PENTATONIC.length) % PENTATONIC.length
    const f = PENTATONIC[idx]
    tone(f, 0, dur, 'triangle', 0.22)
    tone(f * 2, 0, dur * 0.55, 'sine', 0.07)
  },
  /** 発見・つり合い・クリアの温かい Cadd9 和音 */
  chord() {
    const notes = [261.63, 329.63, 392.0, 587.33, 523.25]
    notes.forEach((f, i) => {
      tone(f, i * 0.038, 0.42, 'triangle', 0.16)
      tone(f * 2, i * 0.038, 0.22, 'sine', 0.04)
    })
  },
  /** 泣かせない優しいリカバー音「ポヨッ」（不快な矩形波ブザーの代わり） */
  poyon() {
    tone(245, 0, 0.14, 'sine', 0.2, 165)
    tone(195, 0.09, 0.16, 'triangle', 0.12, 150)
  },
  /** 極短パルス振動（Android 等のみ。iOS やデスクトップでは静かに無視） */
  haptic(ms = 12) {
    if (!getSettings().sound) return
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now()
    if (now - lastHapticAt < 50) return
    lastHapticAt = now
    try {
      const clamped = Math.max(6, Math.min(20, Math.round(ms)))
      navigator.vibrate?.(clamped)
    } catch {
      // 未対応端末では何もしない
    }
  },
  ok() {
    tone(660, 0, 0.12, 'triangle', 0.2)
    tone(880, 0.1, 0.12, 'triangle', 0.2)
    tone(1320, 0.2, 0.22, 'triangle', 0.2)
  },
  ng() {
    tone(330, 0, 0.18, 'square', 0.08, 220)
    tone(220, 0.16, 0.26, 'square', 0.08, 150)
  },
  whistle() {
    tone(2100, 0, 0.32, 'sine', 0.12, 2300)
  },
  tick() {
    tone(1200, 0, 0.05, 'sine', 0.12)
  },
  go() {
    tone(1568, 0, 0.18, 'triangle', 0.22)
  },
  fanfare() {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.24, 'triangle', 0.2))
    tone(1047, 0.48, 0.5, 'triangle', 0.18)
  },
}
