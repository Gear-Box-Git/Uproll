// All sound is made here, live, from oscillators and noise. There are no recordings.
import { TUNES } from './tunes.js';
const TAU = Math.PI * 2; const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export class Audio {
  constructor(settings) { this.s = settings; this.ctx = null; this.tune = null; this.level = 0; this.beat = 0; this.last = 0; this.combat = 0; }
  start(ctx = null) {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = ctx || new AudioContext({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx; this.out = c.createDynamicsCompressor(); this.out.threshold.value = -14; this.out.ratio.value = 5; this.out.attack.value = 0.004; this.out.release.value = 0.18; const lim = c.createGain(); lim.gain.value = 0.9; this.out.connect(lim).connect(c.destination);
    this.mus = c.createGain(); this.fx = c.createGain(); this.duck = c.createGain(); this.mus.connect(this.duck).connect(this.out); this.fx.connect(this.out);
    const len = c.sampleRate * 2; this.noise = c.createBuffer(1, len, c.sampleRate); const d = this.noise.getChannelData(0); let x = 7; for (let i = 0; i < len; i++) { x = (x * 16807) % 2147483647; d[i] = x / 1073741823.5 - 1; }
    // a small wooden room for the band
    const ir = c.createBuffer(2, c.sampleRate * 1.6, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); for (let i = 0; i < q.length; i++) { x = (x * 16807) % 2147483647; q[i] = (x / 1073741823.5 - 1) * Math.pow(1 - i / q.length, 3.4); } } this.rev = c.createConvolver(); this.rev.buffer = ir; this.revIn = c.createGain(); this.revIn.gain.value = 0.22; this.revIn.connect(this.rev).connect(this.mus);
    this.ocean(); this.volumes();
  }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime; this.mus.gain.setTargetAtTime((this.s.music ?? 0.7) ** 1.6 * 0.95, t, 0.05); this.fx.gain.setTargetAtTime((this.s.sfx ?? 0.85) ** 1.6 * 1.1, t, 0.05); }
  ocean() { const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480; this.seaG = c.createGain(); this.seaG.gain.value = 0; this.seaF = f; n.connect(f).connect(this.seaG).connect(this.fx); n.start(); }
  /** Swell noise rises and falls with the ship. */
  seaState(rise, speed) { if (!this.ctx) return; const t = this.ctx.currentTime; this.seaG.gain.setTargetAtTime(0.05 + 0.045 * rise + speed * 0.004, t, 0.2); this.seaF.frequency.setTargetAtTime(380 + rise * 420 + speed * 30, t, 0.2); }
  hush(on) { if (this.ctx) this.duck.gain.setTargetAtTime(on ? 0.35 : 1, this.ctx.currentTime, 0.15); }

  // ---- building blocks
  env(g, t, a, peak, d, s = 0.0001) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, s), t + a + d); }
  osc(type, f, t, dur, peak, { to = null, a = 0.004, out = this.fx, pan = 0, lp = 0, det = 0 } = {}) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.detune.value = det; if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur); this.env(g, t, a, peak, dur); let n = o; if (lp) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = lp; n.connect(q); n = q; } n.connect(g); this.send(g, pan, out); o.start(t); o.stop(t + dur + a + 0.05); return o; }
  nz(t, dur, peak, { f = 1000, to = null, q = 0.8, type = 'bandpass', a = 0.002, out = this.fx, pan = 0 } = {}) { const c = this.ctx, n = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); n.buffer = this.noise; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); this.env(g, t, a, peak, dur); n.connect(b).connect(g); this.send(g, pan, out); n.start(t, Math.random() * 1.5); n.stop(t + dur + a + 0.05); }
  send(g, pan, out) { if (pan && this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = Math.max(-0.9, Math.min(0.9, pan)); g.connect(p).connect(out); } else g.connect(out); }

  // ---- effects. pan -1..1, near 0..1
  play(name, { pan = 0, near = 1, n = 1, note = 0, delay = 0 } = {}) {
    if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime + 0.005 + delay, v = near;
    switch (name) {
      case 'cannon': for (let i = 0; i < n; i++) { const q = t + i * 0.055, k = v * (i ? 0.62 : 1); this.osc('sine', 150 - i * 6, q, 0.42, 0.75 * k, { to: 36, pan }); this.nz(q, 0.24, 0.7 * k, { f: 1500, to: 180, q: 0.5, type: 'lowpass', pan }); this.nz(q, 0.05, 0.4 * k, { f: 3200, q: 0.7, pan }); } this.nz(t + 0.08, 0.9, 0.12 * v, { f: 300, to: 90, type: 'lowpass', pan }); break;
      case 'bigcannon': this.osc('sine', 110, t, 0.9, 1 * v, { to: 24, pan }); this.nz(t, 0.6, 0.9 * v, { f: 1200, to: 90, q: 0.4, type: 'lowpass', pan }); this.nz(t, 0.5, 0.35 * v, { f: 4200, to: 1800, pan }); break;
      case 'splash': this.nz(t, 0.4, 0.26 * v, { f: 900, to: 2600, q: 0.6, pan, a: 0.02 }); this.nz(t + 0.12, 0.35, 0.12 * v, { f: 4200, q: 0.5, pan, a: 0.05 }); break;
      case 'wood': this.nz(t, 0.13, 0.75 * v, { f: 620, to: 260, q: 1.4, pan }); this.osc('triangle', 190, t, 0.12, 0.5 * v, { to: 70, pan }); for (let i = 1; i < 4; i++) this.nz(t + 0.03 * i + Math.random() * 0.03, 0.05, 0.3 * v, { f: 1100 + Math.random() * 900, q: 4, pan }); break;
      case 'rip': for (let i = 0; i < 6; i++) this.nz(t + i * 0.022, 0.05, 0.3 * v, { f: 1600 + i * 420, q: 1.6, pan }); this.nz(t, 0.24, 0.22 * v, { f: 1400, to: 4400, q: 0.8, pan }); break;
      case 'clang': for (const [f, k] of [[523, 1], [1187, 0.7], [1931, 0.5], [2903, 0.3]]) this.osc('sine', f, t, 0.5, 0.2 * k * v, { pan }); this.nz(t, 0.04, 0.4 * v, { f: 3000, pan }); break;
      case 'iron': for (const [f, k] of [[311, 1], [742, 0.6], [1290, 0.4]]) this.osc('triangle', f, t, 0.7, 0.2 * k * v, { pan }); break;
      case 'steam': this.nz(t, 1.3, 0.4 * v, { f: 5200, to: 2600, q: 0.5, type: 'highpass', a: 0.08, pan }); this.osc('sine', 1500, t, 1, 0.1 * v, { to: 2100, a: 0.2, pan }); break;
      case 'charge': this.nz(t, 1.4, 0.1, { f: 1200, to: 6000, q: 1.5, a: 0.9 }); this.osc('triangle', 220, t, 1.4, 0.07, { to: 620, a: 1 }); break;
      case 'tell': for (let i = 0; i < 2; i++) { this.osc('sine', 1568, t + i * 0.13, 0.32, 0.26 * v, { pan }); this.osc('sine', 2349, t + i * 0.13, 0.22, 0.13 * v, { pan }); } this.osc('sawtooth', 130, t, 0.95, 0.09 * v, { to: 260, pan, lp: 900, a: 0.5 }); break;
      case 'tellKettle': this.nz(t, 0.95, 0.3 * v, { f: 2400, to: 6400, q: 1.2, a: 0.55, pan }); this.osc('sine', 900, t, 0.95, 0.14 * v, { to: 2000, a: 0.6, pan }); break;
      case 'tellHush': this.osc('sine', 196, t, 1, 0.34 * v, { a: 0.35, pan }); this.osc('sine', 294.5, t, 1, 0.2 * v, { a: 0.45, pan }); this.osc('sine', 1176, t + 0.5, 0.45, 0.1 * v, { pan }); break;
      case 'brace': this.osc('square', 196, t, 0.09, 0.12, { lp: 1100 }); this.osc('square', 147, t + 0.08, 0.14, 0.14, { lp: 900 }); this.nz(t + 0.06, 0.12, 0.42, { f: 240, type: 'lowpass' }); break;
      case 'blocked': this.osc('sine', 120, t, 0.16, 0.5 * v, { to: 60, pan }); this.nz(t, 0.07, 0.25 * v, { f: 420, pan }); break;
      case 'bounce': for (let i = 0; i < 3; i++) this.osc('triangle', 660 * 1.335 ** i, t + i * 0.05, 0.35, 0.28, { pan }); this.osc('sine', 88, t, 0.3, 0.5); break;
      case 'loaded': this.nz(t, 0.04, 0.3, { f: 1300, q: 3, pan }); this.nz(t + 0.09, 0.05, 0.36, { f: 760, q: 3, pan }); this.osc('triangle', 392, t + 0.1, 0.13, 0.13, { pan }); break;
      case 'nofire': this.nz(t, 0.04, 0.28, { f: 500, q: 3 }); this.osc('square', 110, t, 0.07, 0.07, { lp: 500 }); break;
      case 'sailUp': this.nz(t, 0.35, 0.2, { f: 500, to: 1700, q: 0.7, a: 0.12 }); this.nz(t + 0.27, 0.09, 0.3, { f: 700, q: 0.8 }); break;
      case 'sailDown': this.nz(t, 0.35, 0.18, { f: 1500, to: 420, q: 0.7, a: 0.05 }); break;
      case 'rope': this.nz(t, 0.24, 0.2, { f: 900, to: 1900, q: 2.5, a: 0.04 }); this.nz(t + 0.3, 0.07, 0.3, { f: 420, q: 2 }); break;
      case 'plank': this.nz(t, 0.05, 0.36, { f: 780 + (n % 6) * 90, q: 5 }); this.osc('triangle', 294 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12), t, 0.16, 0.2); break;
      case 'patch': for (let i = 0; i < 3; i++) { this.nz(t + i * 0.13, 0.05, 0.5, { f: 900, q: 3 }); this.osc('triangle', 220, t + i * 0.13, 0.07, 0.26); } break;
      case 'sink': this.nz(t, 2.6, 0.45 * v, { f: 500, to: 70, type: 'lowpass', a: 0.2, pan }); this.osc('sawtooth', 98, t, 1.9, 0.12 * v, { to: 34, lp: 420, a: 0.2, pan }); for (let i = 0; i < 9; i++) this.osc('sine', 180 + Math.random() * 240, t + 0.5 + i * 0.2, 0.12, 0.09 * v, { to: 520, pan }); break;
      case 'crack': this.nz(t, 0.35, 0.75 * v, { f: 900, to: 160, q: 0.9, pan }); this.osc('triangle', 130, t, 0.34, 0.45 * v, { to: 40, pan }); for (let i = 0; i < 5; i++) this.nz(t + 0.1 + i * 0.06, 0.05, 0.3 * v, { f: 700 + i * 200, q: 4, pan }); break;
      case 'key': { const f = mtof(note); this.piano(f, t, 1.5, 0.5 * v, this.fx, pan); this.osc('sine', 100, t, 0.3, 0.42 * v, { to: 40, pan }); this.nz(t, 0.14, 0.28 * v, { f: 900, to: 200, type: 'lowpass', pan }); break; }
      case 'lid': this.nz(t, 0.5, 1, { f: 500, to: 60, type: 'lowpass' }); this.osc('sine', 80, t, 0.8, 0.8, { to: 26 }); for (const m of [38, 41, 44, 45, 50, 56]) this.piano(mtof(m), t, 2.4, 0.15, this.fx); break;
      case 'bell': for (const [r, k] of [[1, 1], [2.01, 0.6], [2.76, 0.45], [5.4, 0.2]]) this.osc('sine', 330 * r, t, 1.8, 0.24 * k * v, { pan }); break;
      case 'dough': this.osc('sine', 220, t, 0.22, 0.4 * v, { to: 70, pan }); this.nz(t, 0.14, 0.24 * v, { f: 380, q: 1, pan }); break;
      case 'gull': for (let i = 0; i < 3; i++) this.osc('triangle', 1350 - i * 60, t + i * 0.24, 0.16, 0.035, { to: 880, pan, a: 0.03 }); break;
      case 'tick': this.osc('triangle', 520, t, 0.05, 0.14); break;
      case 'ok': this.osc('triangle', 392, t, 0.09, 0.2); this.osc('triangle', 587, t + 0.06, 0.15, 0.2); break;
      case 'back': this.osc('triangle', 440, t, 0.08, 0.16); this.osc('triangle', 294, t + 0.06, 0.13, 0.16); break;
      case 'no': this.osc('square', 147, t, 0.12, 0.09, { lp: 700 }); break;
      case 'fanfare': this.phrase([[0, 62], [0.13, 66], [0.26, 69], [0.42, 74], [0.42, 66], [0.72, 73], [0.86, 74], [0.86, 69], [0.86, 62]], t, 0.24); break;
      case 'claimed': this.phrase([[0, 67], [0.11, 71], [0.22, 74], [0.36, 79], [0.36, 71]], t, 0.2); break;
      case 'lost': this.phrase([[0, 62], [0.26, 60], [0.52, 58], [0.86, 50], [0.86, 57]], t, 0.24); break;
      case 'unlock': this.phrase([[0, 62], [0.15, 69], [0.3, 74], [0.45, 78], [0.62, 81], [0.62, 74], [0.62, 66]], t, 0.24); break;
    }
  }
  phrase(list, t, v) { for (const [dt, m] of list) this.reed(mtof(m), t + dt, 0.5, v, this.fx); }

  // ---- the band
  reed(f, t, d, v, out = this.mus) { const c = this.ctx, g = c.createGain(), lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(4200, f * 5); for (const [ty, det, k] of [['sawtooth', -7, 0.3], ['sawtooth', 8, 0.3], ['square', 0, 0.16]]) { const o = c.createOscillator(), q = c.createGain(); o.type = ty; o.frequency.value = f; o.detune.value = det; q.gain.value = k; o.connect(q).connect(lp); o.start(t); o.stop(t + d + 0.2); } g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.035); g.gain.setValueAtTime(v * 0.8, t + Math.max(0.04, d * 0.8)); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.1); lp.connect(g); g.connect(out); g.connect(this.revIn); }
  pluck(f, t, d, v, out = this.mus) { const c = this.ctx, g = c.createGain(); for (const [r, k, ty] of [[1, 1, 'triangle'], [2, 0.32, 'sine'], [4.02, 0.12, 'sine']]) { const o = c.createOscillator(), q = c.createGain(); o.type = ty; o.frequency.value = f * r; q.gain.setValueAtTime(k, t); q.gain.exponentialRampToValueAtTime(0.0001, t + d / (r * 0.6 + 0.4)); o.connect(q).connect(g); o.start(t); o.stop(t + d + 0.05); } g.gain.value = v; g.connect(out); g.connect(this.revIn); }
  flute(f, t, d, v, out = this.mus) { const c = this.ctx, o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), vib = c.createOscillator(), vg = c.createGain(), q = c.createGain(); o.type = 'sine'; o2.type = 'triangle'; o.frequency.value = f; o2.frequency.value = f; q.gain.value = 0.3; vib.frequency.value = 5.1; vg.gain.value = f * 0.007; vib.connect(vg); vg.connect(o.frequency); vg.connect(o2.frequency); o.connect(g); o2.connect(q).connect(g); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.05); g.gain.linearRampToValueAtTime(v * 0.75, t + d * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + d + 0.08); g.connect(out); g.connect(this.revIn); for (const x of [o, o2, vib]) { x.start(t); x.stop(t + d + 0.15); } }
  piano(f, t, d, v, out = this.mus, pan = 0) { const c = this.ctx, g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); for (const [r, k] of [[1, 0.6], [2.003, 0.34], [3.01, 0.17], [4.02, 0.1], [6.05, 0.04]]) { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f * r; o.type = r === 1 ? 'triangle' : 'sine'; q.gain.setValueAtTime(k, t); q.gain.exponentialRampToValueAtTime(0.0001, t + d / Math.sqrt(r)); o.connect(q).connect(g); o.start(t); o.stop(t + d + 0.05); } this.send(g, pan, out); if (out === this.mus) g.connect(this.revIn); }
  bass(f, t, d, v) { this.osc('triangle', f, t, d, v, { out: this.mus, a: 0.008, lp: 700 }); this.osc('sine', f, t, d * 0.8, v * 0.7, { out: this.mus, a: 0.006 }); }
  drum(kind, t, v) { const o = this.mus; if (kind === 'top') { this.osc('sine', 132, t, 0.6, 0.95 * v, { to: 47, out: o }); this.nz(t, 0.07, 0.4 * v, { f: 900, type: 'lowpass', out: o }); } else if (kind === 'low') { this.osc('sine', 88, t, 0.5, 0.8 * v, { to: 38, out: o }); this.nz(t, 0.05, 0.2 * v, { f: 500, type: 'lowpass', out: o }); } else if (kind === 'tap') { this.osc('sine', 260, t, 0.09, 0.26 * v, { to: 150, out: o }); this.nz(t, 0.04, 0.16 * v, { f: 1800, out: o }); } else if (kind === 'shake') this.nz(t, 0.05, 0.13 * v, { f: 7000, type: 'highpass', out: o, a: 0.012 }); else if (kind === 'rim') this.nz(t, 0.03, 0.3 * v, { f: 2100, q: 5, out: o }); }

  /** Choose the band's piece. The roll itself is the conductor. */
  setTune(name) { if (this.tune === name) return; this.tune = name; this.last = null; }
  /** phase: turns of the roll, 0 at the top of the port side. rate: turns per second. */
  conduct(phase, rate, combat = 0, dt = 0.016) {
    if (!this.ctx || this.ctx.state !== 'running' || !this.tune) return; const T = TUNES[this.tune]; if (!T) return; this.combat += (combat - this.combat) * Math.min(1, dt * 1.5);
    const S = T.steps, look = 0.11; // steps in one full roll
    const now = phase * S; if (this.last === null || Math.abs(now - this.last) > S * 0.6) { this.last = Math.ceil(now) - 1; if (this.base === undefined) this.base = 0; }
    const upto = now + look * rate * S; const t0 = this.ctx.currentTime;
    while (this.last + 1 <= upto) { this.last++; const i = this.last, at = Math.max(t0 + 0.002, t0 + (i - now) / Math.max(0.02, rate * S)); this.step(T, i, at, 1 / Math.max(0.02, rate * S)); }
  }
  step(T, i, t, d) {
    const S = T.steps, bar = Math.floor(i / S), s = ((i % S) + S) % S, C = T.chords, ch = C[((bar % C.length) + C.length) % C.length], hot = this.combat; const chord = Array.isArray(ch[0]) ? ch[s < S / 2 ? 0 : 1] : ch;
    // The big drums sit on the top of each roll: port first, starboard half way.
    if (T.drums !== false) { if (s === 0) this.drum('top', t, 0.55 + 0.4 * hot); if (s === S / 2) this.drum('low', t, 0.5 + 0.4 * hot); }
    const pat = T.pat; if (pat.bass && pat.bass[s % pat.bass.length] !== '.') this.bass(mtof(chord[0] - 12 + (pat.bass[s % pat.bass.length] === '5' ? 7 : 0)), t, d * 2.4, 0.26 + 0.08 * hot);
    if (pat.pluck && pat.pluck[s % pat.pluck.length] !== '.') { const k = +pat.pluck[s % pat.pluck.length]; const q = chord[k % chord.length] + 12 * Math.floor(k / chord.length); this[T.pluckOn || 'pluck'](mtof(q + (T.pluckUp || 0)), t, d * 4, T.pluckV || 0.15); }
    if (pat.shake && pat.shake[s % pat.shake.length] === 'x') this.drum('shake', t, 0.7 + hot * 0.5); if (hot > 0.35 && pat.tap && pat.tap[s % pat.tap.length] !== '.') this.drum(pat.tap[s % pat.tap.length] === 'r' ? 'rim' : 'tap', t, hot);
    if (pat.pad && s % (S / 2) === 0) for (const m of chord) this.reed(mtof(m), t, d * S / 2 * 0.92, 0.035 + 0.015 * hot);
    const L = T.tune.length, m = T.tune[((i % L) + L) % L]; if (m && !(T.rest && Math.floor(bar / (L / S)) % T.rest === T.rest - 1)) { let len = 1; while (len < 12 && T.tune[(((i + len) % L) + L) % L] === '-') len++; if (m !== '-') { this[T.lead](mtof(m), t, d * len * 0.94, T.leadV); if (hot > 0.5 && T.second) this[T.second](mtof(m - 12), t, d * len * 0.9, T.leadV * 0.6); } }
  }
}
