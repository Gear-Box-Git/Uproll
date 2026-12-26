// All sound is made here, live, from oscillators and noise. There are no recordings.
// This file is the mixer and the effects. voices.js holds the instruments, band.js the music.
import { Voices, RND } from './voices.js'; import { Band } from './band.js';
const mtof = (m) => 440 * 2 ** ((m - 69) / 12), vol = (x) => (x > 0 ? x ** 1.6 : 0);
const TELLS = { snipe: 1, kettle: 1, comb: 1, hush: 1, bakery: 1, nocturne: 1 };
// The fewest milliseconds between two of the same sound, so a broadside doesn't turn to mush.
const APART = { splash: 45, wood: 40, rip: 45, clang: 45, iron: 60, blocked: 50, plank: 40, tick: 30, dough: 60, bounce: 60 };

export class Audio extends Voices {
  constructor(settings) { super(); this.s = settings; this.ctx = null; this.band = new Band(this); this.quiet = false; this.last = {}; this.wake = -1e9; }
  start(ctx = null) {
    if (this.ctx) { if (this.ctx.state !== 'running' && !ctx) { this.wake = performance.now(); this.ctx.resume?.()?.catch?.(() => {}); } return; }
    let c; try { c = ctx || new AudioContext({ latencyHint: 'interactive' }); } catch { return; } this.init(c); this.wake = performance.now(); const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    this.master = G(1, c.destination); const clip = c.createWaveShaper(), curve = new Float32Array(2049); for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25)); } clip.curve = curve; clip.connect(this.master); const half = G(0.5, clip);
    this.out = c.createDynamicsCompressor(); this.out.threshold.value = -12; this.out.knee.value = 10; this.out.ratio.value = 4; this.out.attack.value = 0.003; this.out.release.value = 0.16; this.out.connect(half);
    // music: tune -> dip (steps back for warnings) -> volume -> duck (pause). drums skip the dip.
    this.duck = G(1, this.out); this.mus = G(vol(this.s.music ?? 0.7), this.duck); this.dip = G(1, this.mus); this.tuneIn = G(0.8, this.dip); this.skins = G(0.62, this.mus); this.fxDuck = G(1, this.out); this.fx = G(vol(this.s.sfx ?? 0.85), this.fxDuck); this.bus = this.fx;
    // a small wooden room, with the lows kept out of it
    const len = Math.floor(c.sampleRate * 1.3), ir = c.createBuffer(2, len, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const q = ir.getChannelData(ch); let y = 0; for (let i = 0; i < len; i++) { const u = i / len; y += (Math.random() * 2 - 1 - y) * (0.5 - 0.35 * u); q[i] = y * (1 - u) ** 3.6; } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 260; hp.connect(this.rev).connect(this.out); this.duck.connect(G(0.24, hp)); this.fxDuck.connect(G(0.13, hp));
    this.ocean(); this.hush(this.quiet);
    if (typeof document !== 'undefined' && !ctx) document.addEventListener('visibilitychange', () => this.hidden(document.hidden));
  }
  /** Nothing drives the music while the window is hidden, so fade out, and fade back in on return. */
  hidden(on) { if (this.ctx) this.ramp(this.master.gain, on ? 0 : 1, 0.12); if (!on) { this.band.resync(); if (this.ctx?.state !== 'running') this.ctx?.resume?.()?.catch?.(() => {}); } }
  ramp(g, v, s) { const t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(v, t + s); }
  volumes() { if (!this.ctx) return; this.ramp(this.mus.gain, vol(this.s.music ?? 0.7), 0.08); this.ramp(this.fx.gain, vol(this.s.sfx ?? 0.85), 0.08); }
  ocean() { const c = this.ctx, n = c.createBufferSource(); n.buffer = this.noise; n.loop = true; const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 480; f.Q.value = 0.3; const h = c.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 70; this.seaG = c.createGain(); this.seaG.gain.value = 0; this.seaF = f; f.frequency.automationRate = 'k-rate'; n.connect(f).connect(h).connect(this.seaG).connect(this.fx); n.start(); }
  /** Swell noise rises and falls with the ship. */
  seaState(rise, speed) { if (!this.ctx || this.ctx.state !== 'running') return; const t = this.ctx.currentTime; if (t - (this.seaT ?? -1) < 0.09) return; this.seaT = t; this.seaG.gain.setTargetAtTime(0.045 + 0.045 * rise + speed * 0.0035, t, 0.2); this.seaF.frequency.setTargetAtTime(380 + rise * 420 + speed * 30, t, 0.2); }
  hush(on) { this.quiet = on; if (this.ctx) { this.ramp(this.duck.gain, on ? 0.35 : 1, 0.3); this.ramp(this.fxDuck.gain, on ? 0.5 : 1, 0.3); } }
  /** The tune steps back while something more important speaks. */
  step(to, hold) { const g = this.dip.gain, t = this.ctx.currentTime; if (this.dipEnd > t + hold && this.dipTo <= to) return; this.dipEnd = t + hold; this.dipTo = to; g.cancelScheduledValues(t); g.setTargetAtTime(to, t, 0.025); g.setTargetAtTime(1, t + hold, 0.22); }

  // ---- music
  setTune(name) { this.band.set(name); }
  /** Madame Largo's three movements. The music stops dead for the lid, then starts again. */
  setMovement(n) { this.band.set('nocturne' + (n > 1 ? n : ''), n > 1 ? 1.1 : 0); }
  conduct(w, time = 1, fight = 0, dt = 0.016) { if (this.ctx && this.ctx.state === 'running') this.band.conduct(w, time, fight, dt); }

  // ---- effects. pan -1..1, near 0..1, kind: whose guns
  play(name, { pan = 0, near = 1, n = 1, note = 0, delay = 0, kind = '' } = {}) {
    const c = this.ctx; if (!c || (c.state !== 'running' && performance.now() - this.wake > 400)) return; let t = c.currentTime + 0.005 + delay; const gap = (APART[name] || 0) / 1000; if (gap) { const was = this.last[name] ?? -9; if (was > t + 0.2) return; t = Math.max(t, was + gap * RND(0.8, 1.3)); this.last[name] = t; }
    const fn = this[name === 'tell' ? 'tell_' + (TELLS[kind] ? kind : 'snipe') : 'fx_' + name]; if (!fn) return; if (name === 'tell') { near = 0.72 + 0.28 * near; this.step(0.42, 0.95); } else if (name === 'cannon' || name === 'bigcannon' || name === 'key') this.step(0.62, 0.3);
    // each sound gets its own little channel: distance dulls it, then it takes its place left or right
    const g = c.createGain(); g.gain.value = near; let o = g; if (near < 0.95) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 0.3; q.frequency.value = 1000 * 13 ** near; o.connect(q); o = q; } if (pan) { const p = c.createStereoPanner(); p.pan.value = Math.max(-0.92, Math.min(0.92, pan)); o.connect(p); o = p; } o.connect(this.fx);
    const was = this.bus; this.bus = g; fn.call(this, t, { n, note, kind, r: RND(0.93, 1.07) }); this.bus = was;
  }

  // Guns. Same powder, different ships: oak, needle, iron, comb teeth, fog, flour.
  fx_cannon(t, { n, kind, r }) { const gun = this['gun_' + kind] || this.gun_player; for (let i = 0; i < n; i++) gun.call(this, t + i * 0.055 + (i ? RND(-0.008, 0.008) : 0), i ? 0.58 : 1, r * RND(0.96, 1.04), i); if (kind !== 'hush') this.nz(t + 0.08, 0.9, 0.16, { f: 320, to: 100, type: 'lowpass', a: 0.03 }); }
  gun_player(t, k, r) { this.osc('sine', 155 * r, t, 0.4, 0.8 * k, { to: 38 }); this.osc('triangle', 320 * r, t, 0.12, 0.4 * k, { to: 120 }); this.nz(t, 0.24, 0.95 * k, { f: 1700 * r, to: 190, q: 0.5, type: 'lowpass' }); this.nz(t, 0.06, 0.6 * k, { f: 2300 * r, q: 0.7 }); this.nz(t + 0.05, 0.07, 0.25 * k, { f: 780 * r, q: 5 }); }
  gun_snipe(t, k, r) { this.osc('sine', 230 * r, t, 0.2, 0.6 * k, { to: 80 }); this.osc('tooth', 620 * r, t, 0.12, 0.2 * k, { to: 380 }); this.nz(t, 0.12, 0.8 * k, { f: 2600 * r, to: 500, q: 0.6, type: 'lowpass' }); this.nz(t, 0.045, 0.8 * k, { f: 2700 * r, q: 0.9 }); }
  gun_kettle(t, k, r) { this.osc('sine', 112 * r, t, 0.55, 0.9 * k, { to: 33 }); this.nz(t, 0.3, 0.85 * k, { f: 1000 * r, to: 130, q: 0.5, type: 'lowpass' }); for (const [f, q] of [[311, 0.26], [742, 0.17], [1290, 0.1]]) this.osc('triangle', f * r, t, 0.45, q * k); this.nz(t, 0.06, 0.5 * k, { f: 1700 * r, q: 0.8 }); this.nz(t + 0.04, 0.4, 0.2 * k, { f: 3000, to: 1800, q: 0.7, a: 0.03 }); }
  gun_comb(t, k, r, i) { this.osc('sine', 250 * r, t, 0.18, 0.55 * k, { to: 95 }); this.nz(t, 0.1, 0.7 * k, { f: 1900 * r, to: 420, q: 0.6, type: 'lowpass' }); for (let j = 0; j < 4; j++) this.osc('tooth', (440 + 150 * j + 70 * i) * r, t + j * 0.022, 0.16, 0.26 * k); }
  gun_hush(t, k, r) { this.osc('sine', 128 * r, t, 0.5, 0.75 * k, { to: 42, a: 0.012 }); this.nz(t, 0.4, 0.8 * k, { f: 620 * r, to: 140, q: 0.5, type: 'lowpass', a: 0.01 }); this.nz(t + 0.01, 0.5, 0.42 * k, { f: 1250 * r, to: 600, q: 0.9, a: 0.03 }); this.osc('glass', 587 * r, t, 0.5, 0.14 * k); }
  gun_bakery(t, k, r) { this.osc('sine', 420 * r, t, 0.09, 0.5 * k, { to: 150 }); this.osc('sine', 165 * r, t, 0.32, 0.7 * k, { to: 52 }); this.nz(t, 0.2, 0.7 * k, { f: 900 * r, to: 240, q: 0.6, type: 'lowpass' }); this.nz(t + 0.03, 0.35, 0.14 * k, { f: 2000, to: 900, q: 0.6, a: 0.04 }); }
  fx_bigcannon(t, { r }) { this.osc('sine', 112 * r, t, 0.95, 1.05, { to: 26 }); this.osc('triangle', 230 * r, t, 0.25, 0.5, { to: 70 }); this.nz(t, 0.6, 1.1, { f: 1500, to: 90, q: 0.4, type: 'lowpass' }); this.nz(t, 0.1, 0.6, { f: 2100, q: 0.6 }); this.nz(t + 0.05, 0.6, 0.2, { f: 3000, to: 1400, q: 0.6, a: 0.04 }); for (const f of [233, 554]) this.osc('triangle', f * r, t, 0.7, 0.12); }

  // Warnings. Each lasts the second before the guns go, swells towards the shot, and belongs to one rival.
  tell_snipe(t, { r }) { for (let i = 0; i < 5; i++) { const q = t + [0, 0.2, 0.37, 0.51, 0.62][i]; this.nz(q, 0.04, 0.6, { f: 2100 + i * 120, q: 4 }); this.osc('tooth', 780, q, 0.05, 0.22); } this.osc('flute', 1175 * r, t + 0.02, 0.3, 0.22, { a: 0.03 }); this.osc('flute', 1175 * r, t + 0.36, 0.56, 0.26, { to: 2093 * r, a: 0.3 }); }
  tell_kettle(t, { r }) { this.nz(t, 0.35, 0.44, { f: 2300, to: 3400, q: 1.5, a: 0.66 }); this.nz(t, 0.3, 0.3, { f: 900, to: 1500, q: 1.2, a: 0.6 }); this.osc('flute', 880 * r, t, 0.3, 0.24, { to: 1900 * r, a: 0.68, vib: 1 }); for (let i = 0; i < 6; i++) this.osc('triangle', RND(500, 800), t + i * 0.14, 0.05, 0.16, { to: 330 }); }
  tell_comb(t, { r }) { let q = t; for (let i = 0; i < 13; i++) { this.osc('tooth', 440 * r * 2 ** (i * 2 / 12), q, 0.2, 0.2 + 0.014 * i); this.nz(q, 0.02, 0.3, { f: 2600, q: 3 }); q += 0.105 - i * 0.005; } }
  tell_hush(t, { r }) { this.osc('horn', 233 * r, t, 0.3, 0.27, { a: 0.62, lp: 1500 }); this.osc('horn', 156 * r, t, 0.3, 0.2, { a: 0.6, lp: 900 }); this.nz(t, 0.35, 0.4, { f: 700, to: 1700, q: 1.6, a: 0.6 }); for (const [d, f] of [[0, 1175], [0.5, 1568]]) { this.osc('glass', f, t + d, 0.5, 0.3); this.osc('sine', f * 2.76, t + d, 0.16, 0.07); } }
  tell_bakery(t, { r }) { for (let i = 0; i < 2; i++) for (const [f, k] of [[1319, 0.34], [2637, 0.1], [3560, 0.05]]) this.osc('sine', f * r, t + i * 0.16, 0.5, k); for (let i = 0; i < 9; i++) this.osc('sine', 190 + i * 14, t + 0.3 + i * 0.075, 0.07, 0.12 + i * 0.03, { to: 130 }); this.nz(t + 0.3, 0.2, 0.3, { f: 500, to: 1100, q: 1.2, a: 0.5 }); }
  /** She rolls a chord up the piano, then the scale begins. */
  tell_nocturne(t) { this.band.solo = t + 5.4; const f = this.band.tune === 'nocturne2'; [36, 48, 55, 60, 63, 67, 72, 75, 79].forEach((m, i) => this.hit(f && i % 2 ? 'felt' : 'piano', mtof(m), t + i * 0.085, 1.5 - i * 0.07, 0.2 + i * 0.019)); this.nz(t, 0.3, 0.12, { f: 600, to: 1800, q: 1, a: 0.6 }); }
  /** One key, one shot: a grand piano string with powder behind it. */
  fx_key(t, { note, r }) { this.band.solo = Math.max(this.band.solo, t + 0.9); const f = mtof(note), low = this.band.tune === 'nocturne2'; this.hit('piano', f, t, 1.4, 0.55); this.hit(low ? 'felt' : 'piano', f * 2, t, 0.8, 0.24); this.osc('sine', 118 * r, t, 0.3, 0.55, { to: 42 }); this.nz(t, 0.16, 0.42, { f: 1000, to: 200, type: 'lowpass' }); this.nz(t, 0.03, 0.2, { f: 1900 }); }
  fx_lid(t) { this.nz(t, 0.5, 1.2, { f: 700, to: 60, type: 'lowpass' }); this.osc('sine', 86, t, 0.8, 0.9, { to: 28 }); this.osc('triangle', 240, t, 0.16, 0.5, { to: 90 }); this.nz(t, 0.06, 0.5, { f: 1300, q: 0.8 }); for (const m of [36, 43, 48, 51, 55, 59, 60]) this.hit('piano', mtof(m), t + 0.01, 2.2, 0.13); }

  // Hits and water.
  fx_splash(t, { r }) { this.nz(t, 0.4, 0.42, { f: 800 * r, to: 2200 * r, q: 0.6, a: 0.02 }); this.nz(t + 0.12, 0.35, 0.16, { f: 3300, to: 2000, q: 0.5, a: 0.05 }); this.osc('sine', 240 * r, t, 0.12, 0.22, { to: 95 }); this.osc('sine', RND(300, 420), t + RND(0.18, 0.3), 0.07, 0.08, { to: 620 }); }
  fx_wood(t, { r }) { this.nz(t, 0.13, 0.95, { f: 640 * r, to: 260, q: 1.2 }); this.osc('triangle', 200 * r, t, 0.13, 0.6, { to: 72 }); const m = 2 + Math.floor(Math.random() * 3); for (let i = 1; i <= m; i++) this.nz(t + 0.03 * i + RND(0, 0.03), 0.05, 0.36, { f: RND(900, 1900), q: 4 }); }
  fx_rip(t, { r }) { const m = 5 + Math.floor(Math.random() * 4); for (let i = 0; i < m; i++) this.nz(t + i * RND(0.018, 0.027), 0.05, 0.5, { f: (1100 + i * 260) * r, q: 1.6 }); this.nz(t, 0.24, 0.42, { f: 1000 * r, to: 2900, q: 0.8 }); this.osc('triangle', 170 * r, t, 0.08, 0.25, { to: 110 }); }
  fx_clang(t, { r }) { for (const [f, k] of [[523, 1], [1187, 0.65], [1931, 0.4], [2703, 0.2]]) this.osc('sine', f * r, t, 0.18 + 0.32 * k, 0.27 * k); this.nz(t, 0.05, 0.6, { f: 1900, q: 0.8 }); this.osc('triangle', 180 * r, t, 0.1, 0.4, { to: 90 }); }
  fx_iron(t, { r }) { for (const [f, k] of [[311, 1], [742, 0.6], [1290, 0.4]]) this.osc('triangle', f * r, t, 0.3 + 0.4 * k, 0.24 * k); this.nz(t, 0.04, 0.35, { f: 1500 }); }
  fx_blocked(t, { r }) { this.osc('sine', 125 * r, t, 0.18, 0.7, { to: 60 }); this.osc('triangle', 270 * r, t, 0.08, 0.3, { to: 160 }); this.nz(t, 0.08, 0.5, { f: 520, q: 1 }); }
  fx_bounce(t) { for (let i = 0; i < 3; i++) this.osc('tooth', 440 * 1.335 ** i, t + i * 0.055, 0.35, 0.26); this.osc('sine', 98, t, 0.3, 0.6, { to: 160 }); this.nz(t, 0.05, 0.4, { f: 1200 }); }
  fx_steam(t) { this.nz(t, 1.3, 0.42, { f: 2900, to: 1500, q: 0.8, a: 0.08 }); this.nz(t, 0.9, 0.25, { f: 900, to: 500, q: 0.8, a: 0.05 }); this.osc('flute', 1175, t, 1, 0.16, { to: 660, a: 0.1, vib: 1 }); }
  fx_charge(t) { this.nz(t, 0.5, 0.22, { f: 900, to: 3000, q: 1.4, a: 1.4 }); this.osc('clar', 165, t, 0.4, 0.16, { to: 440, a: 1.4, lp: 1600 }); }
  fx_crack(t, { r }) { this.nz(t, 0.35, 0.95, { f: 900 * r, to: 170, q: 0.9 }); this.osc('triangle', 135 * r, t, 0.34, 0.6, { to: 42 }); for (let i = 0; i < 6; i++) this.nz(t + 0.09 + i * RND(0.04, 0.075), 0.05, 0.4, { f: RND(650, 1700), q: 4 }); }
  fx_sink(t) { this.nz(t, 2.4, 0.6, { f: 560, to: 75, type: 'lowpass', a: 0.2 }); this.osc('fiddle', 98, t, 1.9, 0.12, { to: 36, lp: 460, a: 0.25 }); for (let i = 0; i < 10; i++) this.osc('sine', RND(180, 420), t + 0.4 + i * RND(0.16, 0.22), 0.11, 0.14, { to: 560 }); }

  // The ship and her crew.
  fx_brace(t) { this.osc('clar', 196, t, 0.1, 0.24, { lp: 1200 }); this.osc('clar', 147, t + 0.08, 0.15, 0.28, { lp: 1000 }); this.nz(t + 0.06, 0.13, 0.6, { f: 300, type: 'lowpass' }); this.nz(t + 0.06, 0.05, 0.3, { f: 850, q: 3 }); }
  fx_loaded(t) { this.nz(t, 0.05, 0.6, { f: 1200, q: 3 }); this.nz(t + 0.09, 0.06, 0.7, { f: 720, q: 3 }); this.osc('pluck', 392, t + 0.1, 0.25, 0.22); this.osc('pluck', 587, t + 0.17, 0.3, 0.2); }
  fx_nofire(t) { this.nz(t, 0.05, 0.5, { f: 520, q: 3 }); this.osc('clar', 110, t, 0.09, 0.2, { lp: 700 }); }
  fx_sailUp(t) { this.nz(t, 0.35, 0.34, { f: 480, to: 1500, q: 0.7, a: 0.14 }); this.nz(t + 0.27, 0.1, 0.5, { f: 620, q: 0.8 }); }
  fx_sailDown(t) { this.nz(t, 0.35, 0.32, { f: 1300, to: 400, q: 0.7, a: 0.06 }); }
  fx_rope(t) { this.nz(t, 0.24, 0.32, { f: 800, to: 1600, q: 2.5, a: 0.05 }); this.nz(t + 0.3, 0.08, 0.5, { f: 420, q: 2 }); this.osc('triangle', 150, t + 0.3, 0.09, 0.25, { to: 90 }); }
  fx_plank(t, { n }) { this.nz(t, 0.05, 0.5, { f: 780 + (n % 6) * 80, q: 5 }); this.osc('pluck', 294 * 2 ** ([0, 2, 4, 7, 9, 12][n % 6] / 12), t, 0.22, 0.26); }
  fx_patch(t) { for (let i = 0; i < 3; i++) { const q = t + i * 0.13 + RND(0, 0.015); this.nz(q, 0.05, 0.7, { f: 860 + i * 60, q: 3 }); this.osc('triangle', 215 + i * 12, q, 0.08, 0.34, { to: 170 }); } }
  fx_bell(t) { for (const [f, k] of [[330, 1], [663, 0.55], [911, 0.4], [1782, 0.15]]) this.osc('sine', f, t, 0.8 + k, 0.26 * k, { a: 0.003 }); this.nz(t, 0.03, 0.2, { f: 1200 }); }
  fx_dough(t, { r }) { this.osc('sine', 230 * r, t, 0.22, 0.55, { to: 75 }); this.nz(t, 0.15, 0.4, { f: 400 * r, q: 1 }); this.osc('sine', 160 * r, t + 0.12, 0.1, 0.25, { to: 300 }); }
  fx_gull(t) { for (let i = 0; i < 3; i++) this.osc('clar', 1150 - i * 60, t + i * 0.25, 0.17, 0.045, { to: 800, a: 0.04 }); }
  fx_tick(t, { r }) { this.osc('pluck', 494 * r, t, 0.07, 0.2); this.nz(t, 0.02, 0.12, { f: 1400, q: 3 }); }
  fx_ok(t) { this.osc('pluck', 392, t, 0.16, 0.3); this.osc('pluck', 587, t + 0.07, 0.24, 0.3); }
  fx_back(t) { this.osc('pluck', 440, t, 0.14, 0.26); this.osc('pluck', 294, t + 0.07, 0.22, 0.28); }
  fx_no(t) { this.osc('clar', 147, t, 0.12, 0.22, { lp: 800 }); this.nz(t, 0.05, 0.3, { f: 420, q: 2 }); }
  // little tunes for good and bad news
  phrase(t, v, list) { for (const [d, m, len = 0.32] of list) { this.blown('reed', mtof(m), t + d, len, v, this.bus); this.hit('pluck', mtof(m), t + d, 0.6, v * 0.8, this.bus); } }
  fx_fanfare(t) { this.phrase(t, 0.12, [[0, 62, 0.1], [0.13, 66, 0.1], [0.26, 69, 0.13], [0.42, 74, 0.26], [0.42, 66, 0.26], [0.72, 73, 0.1], [0.86, 74, 0.6], [0.86, 69, 0.6], [0.86, 62, 0.6]]); }
  fx_claimed(t) { this.phrase(t, 0.11, [[0, 67, 0.08], [0.11, 71, 0.08], [0.22, 74, 0.1], [0.36, 79, 0.45], [0.36, 71, 0.45]]); }
  fx_lost(t) { this.phrase(t, 0.13, [[0, 62, 0.22], [0.26, 60, 0.22], [0.52, 58, 0.3], [0.86, 50, 0.8], [0.86, 57, 0.8]]); }
  fx_unlock(t) { this.phrase(t, 0.12, [[0, 62, 0.12], [0.15, 69, 0.12], [0.3, 74, 0.12], [0.45, 78, 0.14], [0.62, 81, 0.7], [0.62, 74, 0.7], [0.62, 66, 0.7]]); }
}
