// Original generative cinematic ambience, synthesised live with Web Audio.
// Nothing is a loop of a recording, so there is no seam: the drone evolves
// continuously, and the noise beds use buffers crossfaded end-to-start.
// Playback only begins after an explicit user action (the sound toggle).

const MASTER_LEVEL = 0.55

// D minor-ish suspense progression (Hz). Each chord: bass + three pad voices.
const CHORDS = [
  [36.71, 146.83, 174.61, 220.0], // Dm
  [29.14, 116.54, 174.61, 220.0], // Bb(add)
  [24.5, 146.83, 196.0, 233.08], // Gm/D colour
  [27.5, 164.81, 220.0, 246.94], // A sus2
]

function loopNoise(ctx, seconds, kind) {
  const rate = ctx.sampleRate
  const n = Math.floor(seconds * rate)
  const fadeN = Math.floor(0.5 * rate)
  const total = n + fadeN
  const raw = new Float32Array(total)
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0
  for (let i = 0; i < total; i++) {
    const w = Math.random() * 2 - 1
    if (kind === 'brown') {
      last = (last + 0.02 * w) / 1.02
      raw[i] = last * 3.5
    } else {
      // Paul Kellet pink noise
      b0 = 0.99886 * b0 + w * 0.0555179
      b1 = 0.99332 * b1 + w * 0.0750759
      b2 = 0.969 * b2 + w * 0.153852
      b3 = 0.8665 * b3 + w * 0.3104856
      b4 = 0.55 * b4 + w * 0.5329522
      b5 = -0.7616 * b5 - w * 0.016898
      raw[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11
      b6 = w * 0.115926
    }
  }
  const buf = ctx.createBuffer(2, n, rate)
  for (let ch = 0; ch < 2; ch++) {
    const out = buf.getChannelData(ch)
    const off = ch * Math.floor(rate * 0.37) // decorrelate L/R
    for (let i = 0; i < n; i++) out[i] = raw[(i + off) % n]
    // Equal-power crossfade of the overflow tail into the head: seamless loop.
    for (let i = 0; i < fadeN; i++) {
      const t = i / fadeN
      out[i] = out[i] * Math.sin(t * Math.PI * 0.5) + raw[n + i] * Math.cos(t * Math.PI * 0.5)
    }
  }
  return buf
}

function impulse(ctx, seconds = 4.5) {
  const rate = ctx.sampleRate
  const n = Math.floor(seconds * rate)
  const buf = ctx.createBuffer(2, n, rate)
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch)
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2)
  }
  return buf
}

export class AmbientAudio {
  constructor() {
    this.ctx = null
    this.enabled = false
    this.timers = []
  }

  get supported() {
    return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext)
  }

  async enable() {
    if (!this.supported) return false
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      this.ctx = new AC({ latencyHint: 'playback' })
      this.build()
    }
    clearTimeout(this.suspendTimer)
    await this.ctx.resume()
    const now = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setValueAtTime(this.master.gain.value, now)
    this.master.gain.linearRampToValueAtTime(MASTER_LEVEL, now + 2.5)
    this.enabled = true
    return true
  }

  disable() {
    if (!this.ctx) return
    this.enabled = false
    const now = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setValueAtTime(this.master.gain.value, now)
    this.master.gain.linearRampToValueAtTime(0, now + 0.8)
    this.suspendTimer = setTimeout(() => this.ctx?.suspend(), 900)
  }

  build() {
    const ctx = this.ctx
    this.master = ctx.createGain()
    this.master.gain.value = 0
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -20
    comp.ratio.value = 3
    comp.attack.value = 0.05
    comp.release.value = 0.4
    this.master.connect(comp).connect(ctx.destination)

    this.reverb = ctx.createConvolver()
    this.reverb.buffer = impulse(ctx)
    const wet = ctx.createGain()
    wet.gain.value = 0.38
    this.reverb.connect(wet).connect(this.master)

    this.pink = loopNoise(ctx, 8, 'pink')
    this.brown = loopNoise(ctx, 8, 'brown')

    this.buildDrone()
    this.buildWind()
    this.buildEngine()
    this.scheduleShimmer()
  }

  lfo(freq, depth, target, type = 'sine') {
    const o = this.ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    const g = this.ctx.createGain()
    g.gain.value = depth
    o.connect(g).connect(target)
    o.start()
    return o
  }

  buildDrone() {
    const ctx = this.ctx
    const bus = ctx.createGain()
    bus.gain.value = 0.16
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 520
    lp.Q.value = 0.6
    this.lfo(0.031, 220, lp.frequency)
    bus.connect(lp)
    lp.connect(this.master)
    lp.connect(this.reverb)

    this.voices = CHORDS[0].map((f, i) => {
      const g = ctx.createGain()
      g.gain.value = i === 0 ? 0.9 : 0.32
      g.connect(bus)
      const oscs = (i === 0 ? [0] : [-7, 6]).map((cents) => {
        const o = ctx.createOscillator()
        o.type = i === 0 ? 'sine' : 'sawtooth'
        o.frequency.value = f
        o.detune.value = cents
        o.connect(g)
        o.start()
        return o
      })
      // Slow independent swells per voice.
      if (i > 0) this.lfo(0.05 + i * 0.017, 0.12, g.gain)
      return oscs
    })

    let idx = 0
    const step = () => {
      idx = (idx + 1) % CHORDS.length
      const t = ctx.currentTime
      CHORDS[idx].forEach((f, i) => {
        for (const o of this.voices[i]) o.frequency.setTargetAtTime(f, t, 2.4)
      })
    }
    this.timers.push(setInterval(step, 14000))
  }

  buildWind() {
    const ctx = this.ctx
    const src = ctx.createBufferSource()
    src.buffer = this.pink
    src.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = 700
    bp.Q.value = 0.55
    this.lfo(0.071, 260, bp.frequency)
    this.lfo(0.113, 170, bp.frequency, 'triangle')
    const g = ctx.createGain()
    g.gain.value = 0.2
    this.lfo(0.053, 0.07, g.gain)
    src.connect(bp).connect(g)
    g.connect(this.master)
    g.connect(this.reverb)
    src.start()
  }

  buildEngine() {
    const ctx = this.ctx
    // Low rumble
    const src = ctx.createBufferSource()
    src.buffer = this.brown
    src.loop = true
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = 140
    const g = ctx.createGain()
    g.gain.value = 0.3
    src.connect(lp).connect(g).connect(this.master)
    src.start()

    // Tonal hum with a slow beat
    const hum = ctx.createGain()
    hum.gain.value = 0.022
    hum.connect(this.master)
    for (const f of [58, 58.6, 116.4]) {
      const o = ctx.createOscillator()
      o.frequency.value = f
      o.connect(hum)
      o.start()
    }

    // Distant turbine whine, barely there
    const whine = ctx.createOscillator()
    whine.frequency.value = 1870
    this.lfo(0.27, 5, whine.frequency)
    const wg = ctx.createGain()
    wg.gain.value = 0.0035
    whine.connect(wg)
    wg.connect(this.master)
    wg.connect(this.reverb)
    whine.start()
  }

  scheduleShimmer() {
    // Rare, soft high tones for restrained suspense.
    const notes = [587.33, 698.46, 880, 523.25]
    const play = () => {
      if (!this.ctx) return
      const ctx = this.ctx
      const t = ctx.currentTime
      const o = ctx.createOscillator()
      o.type = 'sine'
      o.frequency.value = notes[Math.floor(Math.random() * notes.length)]
      const g = ctx.createGain()
      g.gain.setValueAtTime(0, t)
      g.gain.linearRampToValueAtTime(0.012, t + 3)
      g.gain.linearRampToValueAtTime(0, t + 8)
      o.connect(g).connect(this.reverb)
      o.start(t)
      o.stop(t + 8.2)
      this.shimmerTimer = setTimeout(play, 16000 + Math.random() * 14000)
    }
    this.shimmerTimer = setTimeout(play, 9000)
  }

  /** Soft air whoosh following a camera move. dir: +1 forward, -1 back. */
  whoosh(duration = 2.6, dir = 1) {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const src = ctx.createBufferSource()
    src.buffer = this.pink
    src.loop = true
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.Q.value = 1.1
    bp.frequency.setValueAtTime(260, t)
    bp.frequency.exponentialRampToValueAtTime(1500, t + duration * 0.45)
    bp.frequency.exponentialRampToValueAtTime(320, t + duration)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(0.32, t + duration * 0.42)
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null
    let node = src.connect(bp).connect(g)
    if (pan) {
      pan.pan.setValueAtTime(-0.55 * dir, t)
      pan.pan.linearRampToValueAtTime(0.55 * dir, t + duration)
      node = node.connect(pan)
    }
    node.connect(this.master)
    node.connect(this.reverb)
    src.start(t, Math.random() * 6)
    src.stop(t + duration + 0.1)
  }

  /**
   * Short, quiet interface cues. Only while sound is enabled; at most one cue
   * sounds at a time, and repeats within the cooldown are dropped, so moving
   * the pointer across several cards never piles sounds up.
   *   hover:  a soft metallic glint
   *   select: a low, rounded confirmation
   *   move:   a brief air sweep for carousel / reel steps
   */
  cue(kind = 'hover') {
    if (!this.ctx || !this.enabled) return
    const ctx = this.ctx
    const t = ctx.currentTime
    const cooldown = kind === 'hover' ? 0.22 : 0.12
    if (this.lastCue && t - this.lastCue < cooldown) return
    this.lastCue = t
    if (this.cueVoice) {
      const v = this.cueVoice
      v.gain.gain.cancelScheduledValues(t)
      v.gain.gain.setValueAtTime(v.gain.gain.value, t)
      v.gain.gain.linearRampToValueAtTime(0, t + 0.04)
      v.nodes.forEach((n) => n.stop(t + 0.05))
    }
    const gain = ctx.createGain()
    gain.connect(this.master)
    gain.connect(this.reverb)
    const nodes = []
    if (kind === 'move') {
      const src = ctx.createBufferSource()
      src.buffer = this.pink
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.Q.value = 1.4
      bp.frequency.setValueAtTime(500, t)
      bp.frequency.exponentialRampToValueAtTime(1600, t + 0.35)
      bp.frequency.exponentialRampToValueAtTime(600, t + 0.8)
      src.connect(bp).connect(gain)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.3)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85)
      src.start(t, Math.random() * 6)
      src.stop(t + 0.9)
      nodes.push(src)
    } else {
      const freqs = kind === 'select' ? [196, 293.66] : [1318.5, 1975.5]
      const peak = kind === 'select' ? 0.05 : 0.016
      const len = kind === 'select' ? 0.6 : 0.32
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(peak, t + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
      freqs.forEach((f, i) => {
        const o = ctx.createOscillator()
        o.type = 'sine'
        o.frequency.value = f
        const g = ctx.createGain()
        g.gain.value = i === 0 ? 1 : 0.45
        o.connect(g).connect(gain)
        o.start(t)
        o.stop(t + len + 0.05)
        nodes.push(o)
      })
    }
    this.cueVoice = { gain, nodes }
    nodes[0].onended = () => {
      if (this.cueVoice?.gain === gain) this.cueVoice = null
      gain.disconnect()
    }
  }

  dispose() {
    this.timers.forEach(clearInterval)
    clearTimeout(this.shimmerTimer)
    clearTimeout(this.suspendTimer)
    this.ctx?.close()
    this.ctx = null
  }
}
