// Procedural winter soundscape + interface sounds (Web Audio API).
// Nothing plays until the visitor enables sound with the global toggle.
//
// Generated audio files can replace any voice later: set the matching URL in
// ASSET_URLS and the engine plays the file instead of synthesising it.

export const ASSET_URLS = {
  ambient: null, // seamless loop: soft tones, wind, water
  whoosh: null, // camera transition
  cue: null, // building inspection
  tick: null, // selected interactive elements
};

const LEVELS = { master: 0.8, ambient: 0.55, whoosh: 0.22, cue: 0.09, tick: 0.035 };

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.listeners = new Set();
    this.last = { whoosh: 0, cue: 0, tick: 0 };
    this.voices = { cue: null, tick: null };
    this.buffers = {};
    this.timers = [];
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    for (const fn of this.listeners) fn(this.enabled);
  }

  async enable() {
    if (this.enabled) return;
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
      this.noise = this.makeNoise(4);
      await this.loadAssets();
      this.startAmbient();
    }
    await this.ctx.resume();
    this.enabled = true;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(LEVELS.master, t, 0.6);
    this.emit();
  }

  disable() {
    if (!this.enabled) return;
    this.enabled = false;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0, t, 0.18);
    setTimeout(() => { if (!this.enabled) this.ctx.suspend(); }, 900);
    this.emit();
  }

  toggle() {
    return this.enabled ? this.disable() : this.enable();
  }

  async loadAssets() {
    await Promise.all(
      Object.entries(ASSET_URLS).map(async ([k, url]) => {
        if (!url) return;
        try {
          const res = await fetch(url);
          this.buffers[k] = await this.ctx.decodeAudioData(await res.arrayBuffer());
        } catch {
          /* fall back to synthesis */
        }
      }),
    );
  }

  makeNoise(seconds) {
    const len = this.ctx.sampleRate * seconds;
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        // pinkish noise: softer than white, closer to wind and water
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029591;
        b1 = 0.985 * b1 + w * 0.032534;
        b2 = 0.95 * b2 + w * 0.048056;
        d[i] = (b0 + b1 + b2 + w * 0.05) * 1.6;
      }
    }
    return buf;
  }

  noiseSource() {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise;
    s.loop = true;
    s.loopStart = Math.random();
    return s;
  }

  lfo(freq, depth, target, offset = 0) {
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.frequency.value = freq;
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start(this.ctx.currentTime + offset);
    return o;
  }

  startAmbient() {
    const ctx = this.ctx;
    const bus = ctx.createGain();
    bus.gain.value = LEVELS.ambient;
    bus.connect(this.master);

    if (this.buffers.ambient) {
      const s = ctx.createBufferSource();
      s.buffer = this.buffers.ambient;
      s.loop = true;
      s.connect(bus);
      s.start();
      return;
    }

    // gentle wind: band-passed noise with a slowly wandering centre
    const wind = this.noiseSource();
    const wf = ctx.createBiquadFilter();
    wf.type = 'bandpass';
    wf.frequency.value = 420;
    wf.Q.value = 0.7;
    const wg = ctx.createGain();
    wg.gain.value = 0.16;
    wind.connect(wf).connect(wg).connect(bus);
    this.lfo(0.045, 240, wf.frequency);
    this.lfo(0.031, 0.07, wg.gain, 2);
    wind.start();

    // faint high air
    const air = this.noiseSource();
    const af = ctx.createBiquadFilter();
    af.type = 'bandpass';
    af.frequency.value = 2400;
    af.Q.value = 5;
    const ag = ctx.createGain();
    ag.gain.value = 0.012;
    air.connect(af).connect(ag).connect(bus);
    this.lfo(0.07, 500, af.frequency);
    air.start();

    // restrained water: low-passed noise with occasional soft laps
    const water = this.noiseSource();
    const lf = ctx.createBiquadFilter();
    lf.type = 'lowpass';
    lf.frequency.value = 520;
    const lg = ctx.createGain();
    lg.gain.value = 0.02;
    water.connect(lf).connect(lg).connect(bus);
    water.start();
    const lap = () => {
      const t = ctx.currentTime;
      const peak = 0.035 + Math.random() * 0.04;
      lg.gain.cancelScheduledValues(t);
      lg.gain.setTargetAtTime(peak, t, 0.25);
      lg.gain.setTargetAtTime(0.018, t + 0.6, 0.7);
      lf.frequency.setTargetAtTime(380 + Math.random() * 380, t, 0.4);
      this.timers.push(setTimeout(lap, 1800 + Math.random() * 3200));
    };
    lap();

    // soft atmospheric tones: two slowly alternating cold voicings
    const padBus = ctx.createGain();
    padBus.gain.value = 0.028;
    const pf = ctx.createBiquadFilter();
    pf.type = 'lowpass';
    pf.frequency.value = 900;
    padBus.connect(pf).connect(bus);
    this.lfo(0.05, 260, pf.frequency);
    const voicings = [
      [146.83, 220.0, 329.63, 369.99], // D3 A3 E4 F#4
      [130.81, 196.0, 293.66, 329.63], // C3 G3 D4 E4
    ];
    const voices = voicings[0].map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 2 ? 'sine' : 'triangle';
      o.frequency.value = f;
      o.detune.value = (i - 1.5) * 4;
      const g = ctx.createGain();
      g.gain.value = i === 0 ? 0.9 : 0.55;
      o.connect(g).connect(padBus);
      o.start();
      return o;
    });
    let v = 0;
    const change = () => {
      v = 1 - v;
      const t = ctx.currentTime;
      voices.forEach((o, i) => o.frequency.setTargetAtTime(voicings[v][i], t, 3.5));
      this.timers.push(setTimeout(change, 16000));
    };
    this.timers.push(setTimeout(change, 16000));
  }

  playBuffer(name, gain) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.buffers[name];
    const g = this.ctx.createGain();
    g.gain.value = gain;
    s.connect(g).connect(this.master);
    s.start();
    return { stop: (t) => { try { s.stop(t); } catch { /* already stopped */ } }, gain: g };
  }

  /** Soft whoosh for a camera move. Throttled so it fires once per movement. */
  whoosh(duration = 1.4) {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.last.whoosh < 700) return;
    this.last.whoosh = now;
    if (this.buffers.whoosh) { this.playBuffer('whoosh', LEVELS.whoosh); return; }
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = this.noiseSource();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.1;
    f.frequency.setValueAtTime(260, t);
    f.frequency.exponentialRampToValueAtTime(1400, t + duration * 0.45);
    f.frequency.exponentialRampToValueAtTime(380, t + duration);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.whoosh, t + duration * 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    let out = src.connect(f).connect(g);
    if (pan) {
      pan.pan.setValueAtTime(-0.35, t);
      pan.pan.linearRampToValueAtTime(0.35, t + duration);
      out = out.connect(pan);
    }
    out.connect(this.master);
    src.start(t);
    src.stop(t + duration + 0.05);
  }

  /** Delicate tonal cue for inspection. Never overlaps itself. */
  cue() {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.last.cue < 420) return;
    this.last.cue = now;
    this.voices.cue?.stop(this.ctx.currentTime + 0.05);
    if (this.buffers.cue) { this.voices.cue = this.playBuffer('cue', LEVELS.cue); return; }
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const notes = [1318.5, 1479.98, 1760, 1975.53];
    const base = notes[Math.floor(Math.random() * notes.length)];
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.cue, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
    g.connect(this.master);
    const oscs = [1, 2.01, 3.98].map((m, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = base * m;
      const og = ctx.createGain();
      og.gain.value = [1, 0.28, 0.08][i];
      o.connect(og).connect(g);
      o.start(t);
      o.stop(t + 1.35);
      return o;
    });
    this.voices.cue = { stop: (when) => { g.gain.cancelScheduledValues(when); g.gain.setTargetAtTime(0.0001, when, 0.02); oscs.forEach((o) => { try { o.stop(when + 0.1); } catch { /* done */ } }); } };
  }

  /** Very quiet tick for selected interface elements. */
  tick() {
    if (!this.enabled) return;
    const now = performance.now();
    if (now - this.last.tick < 110) return;
    this.last.tick = now;
    this.voices.tick?.stop(this.ctx.currentTime);
    if (this.buffers.tick) { this.voices.tick = this.playBuffer('tick', LEVELS.tick); return; }
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(2600, t);
    o.frequency.exponentialRampToValueAtTime(1900, t + 0.05);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(LEVELS.tick, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + 0.08);
    this.voices.tick = { stop: (when) => { try { o.stop(when); } catch { /* done */ } } };
  }
}

export const audio = new AudioEngine();
