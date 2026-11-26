// ── Procedural WebAudio: SFX synthesis + dark ambient music ─────────────
import { rand, pick } from './util.js';

let ctx = null, master = null, sfxBus = null, musBus = null;
let muted = false, started = false;
let noiseBuf = null;

function ensure() {
  if (ctx) return true;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return false; }
  master = ctx.createGain(); master.gain.value = 0.9; master.connect(ctx.destination);
  sfxBus = ctx.createGain(); sfxBus.gain.value = 0.8; sfxBus.connect(master);
  musBus = ctx.createGain(); musBus.gain.value = 0.16; musBus.connect(master);
  // 1s of white noise, reused everywhere
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}

function env(g, t0, a, peak, dec, end = 0.0001) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(peak, t0 + a);
  g.gain.exponentialRampToValueAtTime(end, t0 + a + dec);
}

function noise(t0, dur, { type = 'bandpass', f0 = 1200, f1 = null, q = 1, peak = 0.5, a = 0.005 } = {}) {
  const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
  const flt = ctx.createBiquadFilter(); flt.type = type; flt.Q.value = q;
  flt.frequency.setValueAtTime(f0, t0);
  if (f1 !== null) flt.frequency.exponentialRampToValueAtTime(Math.max(40, f1), t0 + dur);
  const g = ctx.createGain(); env(g, t0, a, peak, dur);
  src.connect(flt); flt.connect(g); g.connect(sfxBus);
  src.start(t0); src.stop(t0 + dur + 0.1);
}

function tone(t0, dur, { type = 'sine', f0 = 440, f1 = null, peak = 0.4, a = 0.004, dest = null } = {}) {
  const o = ctx.createOscillator(); o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== null) o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t0 + dur);
  const g = ctx.createGain(); env(g, t0, a, peak, dur);
  o.connect(g); g.connect(dest || sfxBus);
  o.start(t0); o.stop(t0 + dur + 0.1);
}

const now = () => ctx.currentTime;

export const AudioEngine = {
  unlock() {
    if (!ensure()) return;
    if (ctx.state === 'suspended') ctx.resume();
    if (!started) { started = true; this.startMusic(); }
  },
  get muted() { return muted; },
  toggleMute() {
    muted = !muted;
    if (master) master.gain.value = muted ? 0 : 0.9;
    return muted;
  },

  // ── SFX ────────────────────────────────────────────────
  whoosh(stage = 0) {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.14 + stage * 0.03, { f0: 900 + stage * 500 + rand(200), f1: 300, q: 2.2, peak: 0.32 + stage * 0.08, a: 0.01 });
  },
  slashHit(stage = 0, crit = false) {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.09, { type: 'highpass', f0: 2400, q: 0.8, peak: 0.35 });
    tone(t, 0.1, { type: 'square', f0: 700 + stage * 160, f1: 180, peak: 0.16 });
    tone(t, 0.16, { type: 'sine', f0: 220 + stage * 40, f1: 70, peak: 0.5 });
    if (crit) tone(t, 0.22, { type: 'sawtooth', f0: 1400, f1: 240, peak: 0.14 });
  },
  dash() {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.2, { f0: 500, f1: 3600, q: 3, peak: 0.3, a: 0.02 });
    tone(t, 0.16, { type: 'sine', f0: 300, f1: 720, peak: 0.12 });
  },
  waveCast() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.24, { type: 'sawtooth', f0: 1500, f1: 320, peak: 0.2 });
    noise(t, 0.22, { f0: 2600, f1: 700, q: 4, peak: 0.26 });
  },
  slam() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.42, { type: 'sine', f0: 160, f1: 38, peak: 0.85 });
    noise(t, 0.34, { type: 'lowpass', f0: 900, f1: 120, q: 0.7, peak: 0.6 });
    noise(t, 0.1, { type: 'highpass', f0: 3000, peak: 0.2 });
  },
  whirl() {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.16, { f0: 700 + rand(600), f1: 2200, q: 2.5, peak: 0.2 });
  },
  ultCharge() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.7, { type: 'sawtooth', f0: 90, f1: 900, peak: 0.25, a: 0.3 });
    noise(t, 0.75, { f0: 300, f1: 4200, q: 2, peak: 0.22, a: 0.4 });
  },
  ultStrike(i = 0) {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.1, { type: 'highpass', f0: 2000, peak: 0.4 });
    tone(t, 0.18, { type: 'square', f0: 900 + i * 90, f1: 160, peak: 0.2 });
    tone(t, 0.2, { type: 'sine', f0: 200, f1: 55, peak: 0.6 });
  },
  ultFinish() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.7, { type: 'sine', f0: 130, f1: 30, peak: 1 });
    noise(t, 0.6, { type: 'lowpass', f0: 1600, f1: 90, peak: 0.8 });
    noise(t, 0.16, { type: 'highpass', f0: 2600, peak: 0.35 });
  },
  hurt() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.22, { type: 'sawtooth', f0: 240, f1: 60, peak: 0.4 });
    noise(t, 0.16, { type: 'lowpass', f0: 800, f1: 200, peak: 0.45 });
  },
  enemyDie() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.26, { type: 'square', f0: rand(500, 800), f1: 60, peak: 0.18 });
    noise(t, 0.2, { f0: 1800, f1: 300, q: 1.5, peak: 0.3 });
    tone(t + 0.02, 0.3, { type: 'sine', f0: 900, f1: 1600, peak: 0.07 });
  },
  bossRoar() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.9, { type: 'sawtooth', f0: 70, f1: 45, peak: 0.55, a: 0.06 });
    tone(t, 0.9, { type: 'sawtooth', f0: 110, f1: 62, peak: 0.35, a: 0.06 });
    noise(t, 0.85, { type: 'lowpass', f0: 500, f1: 140, peak: 0.5, a: 0.08 });
  },
  spit() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.14, { type: 'sine', f0: 600, f1: 220, peak: 0.22 });
    noise(t, 0.1, { f0: 1200, f1: 500, q: 3, peak: 0.14 });
  },
  pickup(kind) {
    if (!ctx || muted) return;
    const t = now();
    const base = kind === 'hp' ? 520 : 700;
    tone(t, 0.09, { type: 'sine', f0: base, peak: 0.2 });
    tone(t + 0.07, 0.12, { type: 'sine', f0: base * 1.5, peak: 0.2 });
  },
  rankUp() {
    if (!ctx || muted) return;
    const t = now();
    [660, 880, 1100, 1320].forEach((f, i) => tone(t + i * 0.05, 0.12, { type: 'triangle', f0: f, peak: 0.16 }));
  },
  waveStart(boss = false) {
    if (!ctx || muted) return;
    const t = now();
    const chord = boss ? [110, 138.6, 164.8] : [146.8, 174.6, 220];
    chord.forEach(f => tone(t, 0.8, { type: 'sawtooth', f0: f, peak: 0.12, a: 0.05 }));
    noise(t, 0.5, { type: 'lowpass', f0: 600, f1: 100, peak: 0.25, a: 0.05 });
    if (boss) this.bossRoar();
  },
  waveClear() {
    if (!ctx || muted) return;
    const t = now();
    [523, 659, 784, 1046].forEach((f, i) => tone(t + i * 0.07, 0.25, { type: 'triangle', f0: f, peak: 0.16 }));
  },
  gameOver() {
    if (!ctx || muted) return;
    const t = now();
    [392, 311, 262, 196].forEach((f, i) => tone(t + i * 0.22, 0.5, { type: 'sawtooth', f0: f, peak: 0.14, a: 0.02 }));
    tone(t, 1.4, { type: 'sine', f0: 98, f1: 40, peak: 0.4, a: 0.1 });
  },
  jump() {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.1, { f0: 600, f1: 1800, q: 2, peak: 0.12 });
  },
  land() {
    if (!ctx || muted) return;
    const t = now();
    noise(t, 0.08, { type: 'lowpass', f0: 500, f1: 150, peak: 0.2 });
  },
  ui() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.07, { type: 'triangle', f0: 880, f1: 1200, peak: 0.12 });
  },
  denied() {
    if (!ctx || muted) return;
    const t = now();
    tone(t, 0.09, { type: 'square', f0: 220, f1: 160, peak: 0.1 });
  },

  // ── ambient music: lookahead scheduler ─────────────────
  _musTimer: null, _nextBeat: 0, _beat: 0, intensity: 0,
  startMusic() {
    if (!ctx || this._musTimer) return;
    this._nextBeat = ctx.currentTime + 0.1;
    this._beat = 0;
    this._musTimer = setInterval(() => this._schedule(), 90);
  },
  _schedule() {
    if (!ctx || muted) { if (ctx) this._nextBeat = Math.max(this._nextBeat, ctx.currentTime + 0.1); return; }
    const bpm = 96 + this.intensity * 24;
    const beatDur = 60 / bpm / 2; // eighth notes
    while (this._nextBeat < ctx.currentTime + 0.25) {
      this._playBeat(this._nextBeat, this._beat, beatDur);
      this._nextBeat += beatDur;
      this._beat++;
    }
  },
  _playBeat(t, beat, dur) {
    const step = beat % 16;
    const bar = Math.floor(beat / 16) % 4;
    // A minor-ish progression roots: A, F, C, G (Hz, low octave)
    const roots = [55, 43.65, 65.41, 49];
    const root = roots[bar];
    // pulsing bass on quarters
    if (step % 2 === 0) {
      const o = ctx.createOscillator(); o.type = 'sawtooth';
      o.frequency.value = root * (step % 8 === 6 ? 2 : 1);
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 240 + this.intensity * 500; f.Q.value = 4;
      const g = ctx.createGain();
      env(g, t, 0.01, 0.3 + this.intensity * 0.12, dur * 1.6);
      o.connect(f); f.connect(g); g.connect(musBus);
      o.start(t); o.stop(t + dur * 2);
    }
    // airy pad at bar start
    if (step === 0) {
      [root * 4, root * 6, root * 8.02].forEach((f0, i) => {
        const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f0 * (1 + rand(-0.002, 0.002));
        const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.6;
        const g = ctx.createGain();
        const barDur = dur * 16;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.035, t + barDur * 0.4);
        g.gain.linearRampToValueAtTime(0.0001, t + barDur);
        o.connect(f); f.connect(g); g.connect(musBus);
        o.start(t); o.stop(t + barDur + 0.1);
      });
    }
    // sparse arp pluck
    const scale = [root * 8, root * 9.5, root * 12, root * 16, root * 19];
    if (step % 2 === 1 && Math.random() < 0.3 + this.intensity * 0.25) {
      const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = pick(scale);
      const g = ctx.createGain(); env(g, t, 0.005, 0.06, dur * 2.4);
      o.connect(g); g.connect(musBus);
      o.start(t); o.stop(t + dur * 3);
    }
    // hat tick
    if (this.intensity > 0.3 && step % 2 === 1) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
      const g = ctx.createGain(); env(g, t, 0.002, 0.035, 0.03);
      src.connect(f); f.connect(g); g.connect(musBus);
      src.start(t); src.stop(t + 0.06);
    }
  },
};
