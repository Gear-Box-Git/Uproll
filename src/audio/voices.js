// Every instrument and noise, built from oscillators and filtered hiss.
const RND = (a, b) => a + Math.random() * (b - a);
// How loud each harmonic is. Warm sounds fall away fast.
const WAVES = {
  reed: [1, 0.62, 0.5, 0.3, 0.22, 0.13, 0.1, 0.06, 0.04], horn: [1, 0.75, 0.42, 0.2, 0.1, 0.05, 0.03], flute: [1, 0.24, 0.1, 0.03], clar: [1, 0.04, 0.42, 0.04, 0.2, 0.02, 0.07],
  fiddle: [1, 0.6, 0.42, 0.34, 0.2, 0.16, 0.1, 0.07, 0.05], strings: [1, 0.5, 0.33, 0.2, 0.12, 0.07, 0.04], glass: [1, 0, 0.12, 0.05], bass: [1, 0.55, 0.32, 0.16, 0.07], felt: [1, 0.3, 0.1],
  pluck: [1, 0.35, 0.12], pluckHi: [0, 0.25, 0.35, 0.28, 0.2, 0.14, 0.08, 0.05], piano: [1, 0.5, 0.2, 0.08], pianoHi: [0, 0, 0.18, 0.28, 0.22, 0.18, 0.12, 0.08, 0.05], tooth: [1, 0, 0, 0.5, 0, 0.35, 0, 0, 0.2] };
// attack, fade while held, release, detune of a second player, size
const BLOWN = { reed: [0.03, 0.8, 0.09, 9, 0.5], horn: [0.05, 0.85, 0.12, 5, 0.52], flute: [0.045, 0.8, 0.09, 0, 1.05], clar: [0.04, 0.85, 0.09, 0, 0.95], fiddle: [0.04, 0.9, 0.07, 6, 0.5], strings: [0.09, 0.9, 0.18, 8, 0.6], glass: [0.16, 0.6, 0.5, 3, 0.55] };
const HIT = { pluck: ['pluck', 'pluckHi', 0.35, 1], piano: ['piano', 'pianoHi', 0.4, 0.9], felt: ['felt', null, 0, 1.15] };

export class Voices {
  init(c) {
    this.ctx = c; this.waves = {}; const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // one shared wobble for every blown note
    const v = c.createOscillator(); v.frequency.value = 5.2; this.vib = c.createGain(); this.vib.gain.value = 11; v.connect(this.vib); v.start();
  }
  /** High notes get fewer harmonics, so nothing turns shrill. */
  wave(name, f) { const h = WAVES[name], n = Math.max(1, Math.min(h.length, Math.floor(5200 / f))), k = name + n; if (!this.waves[k]) { const im = new Float32Array(n + 1); for (let i = 0; i < n; i++) im[i + 1] = h[i]; if (n < 3 && !h[0]) im[1] = 0; this.waves[k] = this.ctx.createPeriodicWave(new Float32Array(n + 1), im, { disableNormalization: true }); } return this.waves[k]; }

  // ---- building blocks
  env(g, t, a, peak, d) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.min(0.0001, peak), t + a + d); g.gain.linearRampToValueAtTime(0, t + a + d + 0.02); }
  osc(type, f, t, dur, peak, { to = null, a = 0.004, out = this.bus, lp = 0, vib = 0 } = {}) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); if (WAVES[type]) o.setPeriodicWave(this.wave(type, Math.max(f, to || 0))); else o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); if (vib) this.vib.connect(o.detune); this.env(g, t, a, peak, dur); let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; o.connect(q); n = q; } n.connect(g).connect(out); o.start(t); o.stop(t + dur + a + 0.03); return o; }
  nz(t, dur, peak, { f = 1000, to = null, q = 0.8, type = 'bandpass', a = 0.002, out = this.bus } = {}) { const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = type; b.frequency.automationRate = 'k-rate'; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); this.env(g, t, a, peak, dur); n.connect(b).connect(g).connect(out); n.start(t, Math.random() * 1.5); n.stop(t + dur + a + 0.03); }

  // ---- instruments
  /** Bellows, breath or bow: swell, hold, let go. */
  blown(name, f, t, d, v, out) {
    const c = this.ctx, [a0, sag, rel, det, k] = BLOWN[name], g = c.createGain(), a = Math.min(a0, d * 0.4), hold = Math.max(a + 0.01, d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * k, t + a); g.gain.linearRampToValueAtTime(v * k * sag, t + hold); g.gain.linearRampToValueAtTime(0, t + hold + rel);
    for (const s of det ? [-0.5, 0.5] : [0]) { const o = c.createOscillator(); o.setPeriodicWave(this.wave(name, f)); o.frequency.value = f; o.detune.value = det * s; if (d > 0.3 && name !== 'reed') this.vib.connect(o.detune); o.connect(g); o.start(t); o.stop(t + hold + rel + 0.02); } g.connect(out);
  }
  /** String or hammer: a bright knock over a longer, darker note. */
  hit(name, f, t, d, v, out) { const [lo, hi, short, k] = HIT[name]; this.osc(lo, f, t, d, v * k, { out, a: name === 'felt' ? 0.012 : 0.004 }); if (hi && f < 1700) this.osc(hi, f * 1.0015, t, d * short, v * k * 0.8, { out, a: 0.003 }); }
  note(name, f, t, d, v, out) { if (BLOWN[name]) this.blown(name, f, t, d, v, out); else this.hit(name, f, t, Math.max(name === 'pluck' ? 0.7 : 1.1, d * 1.3), v * 1.5, out); }

  // ---- drums. A low skin for big speakers, a wooden knock for small ones.
  drum(kind, t, v, out) {
    const o = { out }; switch (kind) {
      case 'top': this.osc('sine', 138, t, 0.62, 0.9 * v, { to: 48, ...o }); this.osc('triangle', 248, t, 0.16, 0.34 * v, { to: 150, ...o }); this.nz(t, 0.06, 0.55 * v, { f: 950, q: 0.7, ...o }); break;
      case 'giant': this.osc('sine', 118, t, 1.25, 1.15 * v, { to: 36, ...o }); this.osc('triangle', 210, t, 0.3, 0.5 * v, { to: 105, ...o }); this.nz(t, 0.1, 0.7 * v, { f: 800, q: 0.6, ...o }); this.nz(t, 1.3, 0.16 * v, { f: 2600, to: 700, q: 0.4, ...o, a: 0.01 }); break;
      case 'low': this.osc('sine', 96, t, 0.45, 0.6 * v, { to: 44, ...o }); this.osc('triangle', 176, t, 0.11, 0.2 * v, { to: 120, ...o }); this.nz(t, 0.05, 0.2 * v, { f: 480, q: 0.7, ...o }); break;
      case 'tom': this.osc('sine', 150, t, 0.3, 0.6 * v, { to: 88, ...o }); this.nz(t, 0.04, 0.25 * v, { f: 700, ...o }); break;
      case 'tap': this.osc('sine', 265, t, 0.09, 0.3 * v, { to: 165, ...o }); this.nz(t, 0.035, 0.22 * v, { f: 1500, ...o }); break;
      case 'shake': this.nz(t, 0.05, 0.16 * v, { f: 4600, q: 0.9, a: 0.012, ...o }); break;
      case 'rim': this.nz(t, 0.03, 0.42 * v, { f: 1900, q: 4, ...o }); this.osc('triangle', 820, t, 0.025, 0.1 * v, { a: 0.002, ...o }); break;
    }
  }
}
export { RND };
