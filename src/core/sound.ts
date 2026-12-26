/**
 * 効果音は Web Audio で合成する（音声ファイルを持たない＝軽い・オフラインでも鳴る）。
 * iOS は指で触れるまで音が出ないので、最初のタップで unlockAudio() を呼ぶ。
 * DynamicsCompressorNode を通し、2人同時連打でも音割れしないように保護する。
 */
import { getSettings } from './settings'

let ctx: AudioContext | null = null
let masterBus: AudioNode | null = null
let sfxGain: GainNode | null = null
let voiceDucking = false
let lastHapticAt = 0

/** Cメジャー・ペンタトニック（どの順で鳴らしても心地よいヨナ抜き音階） */
export const PENTATONIC = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25, 587.33, 659.25, 783.99, 880.0]

/** ピックルボール実測の打球音中心周波数（Hz）。硬質ポリマー球×パドルの乾いた「パコン！」 */
export const PB_IMPACT_HZ = 1180

/** 連打の機械臭を消す微小ピッチ揺らぎ（±2.5%） */
function jitter(ratio = 0.025): number {
  return 1 + (Math.random() * 2 - 1) * ratio
}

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
      if (typeof ctx.createGain === 'function') {
        const g = ctx.createGain()
        g.gain.value = voiceDucking ? 0.42 : 1.0
        g.connect(comp)
        sfxGain = g
        masterBus = g
      } else {
        masterBus = comp
      }
    } else {
      masterBus = ctx.destination
    }
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** 読み上げ中は効果音を自動で下げて、声を聞き取りやすくする（ダッキング） */
export function setVoiceDucking(active: boolean): void {
  voiceDucking = active
  if (!ctx || !sfxGain) return
  try {
    const target = active ? 0.42 : 1.0
    sfxGain.gain.cancelScheduledValues?.(ctx.currentTime)
    sfxGain.gain.setTargetAtTime?.(target, ctx.currentTime, 0.04)
  } catch {
    sfxGain.gain.value = active ? 0.42 : 1.0
  }
}

export function isVoiceDucking(): boolean {
  return voiceDucking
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
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.0015)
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
  /** パドルで打った「パコン」（USAP規格の硬質ポリマー球 1,180Hz 鋭い立上がり） */
  pop(strength = 0.5) {
    const j = jitter(0.025)
    noise(0, 0.045, (1500 + strength * 700) * j, 0.42)
    tone((PB_IMPACT_HZ + strength * 120) * j, 0, 0.065, 'triangle', 0.2, 540 * j)
  },
  /** ラリーで打った音。そっと当てると柔らかい「ポン」、強く振ると鋭い「パコーン！」（矩形波ブザーなし） */
  hit(power = 0.5) {
    const k = Math.min(1.4, Math.max(0, power))
    const j = jitter(0.025)
    noise(0, 0.048 - k * 0.012, (1450 + k * 900) * j, 0.28 + k * 0.2)
    tone((PB_IMPACT_HZ - 80 + k * 210) * j, 0, 0.07, 'triangle', 0.14 + k * 0.08, 520 * j)
    // 強く振ったときは心地よい低域の胴鳴りを重ねる
    if (k > 0.75) tone(210 * j, 0, 0.065, 'sine', 0.12 * Math.min(1, k - 0.5), 95 * j)
  },
  bounce() {
    const j = jitter(0.03)
    tone(270 * j, 0, 0.085, 'sine', 0.18, 145 * j)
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
  /** やさしいミス音（耳に刺さる矩形波を使わず、柔らかい木琴風ダブルトーン） */
  ng() {
    tone(280, 0, 0.14, 'triangle', 0.16, 210)
    tone(200, 0.11, 0.18, 'sine', 0.14, 145)
  },
  whistle() {
    tone(2100, 0, 0.32, 'sine', 0.12, 2300)
  },
  tick() {
    const j = jitter(0.02)
    tone(1200 * j, 0, 0.045, 'sine', 0.12)
  },
  go() {
    tone(1568, 0, 0.18, 'triangle', 0.22)
  },
  fanfare() {
    ;[523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.24, 'triangle', 0.2))
    tone(1047, 0.48, 0.5, 'triangle', 0.18)
  },
}
