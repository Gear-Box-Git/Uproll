// The band. The roll is the conductor: big drums land on the true top of each
// roll, and the tune bends its tempo a little to arrive with them. When a turn
// makes a roll too long or too short to bend to, the band holds or cuts a beat.
import { TUNES } from './tunes.js'; import { RollWatch } from './roll.js';
const mtof = (m) => 440 * 2 ** ((m - 69) / 12), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const SLOWEST = 1.22, FASTEST = 0.84; // how far a step may stretch or shrink
const SEAT = { lead: -0.12, second: 0.3, pluck: 0.34, bass: 0, pad: -0.3, perc: -0.24 };

export class Band {
  constructor(a) { this.a = a; this.watch = new RollWatch(); this.tune = null; this.combat = 0; this.solo = 0; this.log = null; this.dt = 0.02; this.resync(); }
  resync() { this.next = null; this.entered = 0; this.beat = -9; this.lastTop = { 1: -9, '-1': -9 }; this.done = -1e9; this.want = null; this.off = null; }
  set(name, gap = 0) {
    if (this.tune === name) return; this.tune = name; const T = TUNES[name], c = this.a.ctx; this.T = T; this.stop(gap ? 0.12 : 0.5); this.bus = null; if (!T || !c) return;
    this.f = 0; this.line = -1; this.cell = T.lines - 1; this.k = 0; this.hold = true; this.next = null; this.after = c.currentTime + (gap || 0.15); this.d = this.unit = null;
    const b = c.createGain(); b.gain.value = T.gain; b.connect(this.a.tuneIn); this.bus = { b }; for (const k in SEAT) { const p = c.createStereoPanner(); p.pan.value = SEAT[k]; p.connect(b); this.bus[k] = p; }
  }
  /** Let the old tune ring out quickly, then unplug it. */
  stop(fade) { const c = this.a.ctx, o = this.bus; if (!o || !c) return; const g = o.b.gain, t = c.currentTime; g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade); const z = c.createConstantSource(); z.onended = () => { o.b.disconnect(); z.disconnect(); }; z.connect(o.b); z.offset.value = 0; z.start(t); z.stop(t + fade + 0.1); }

  /** w: the world to follow, or null to keep time alone. time: how fast its clock runs. */
  conduct(w, time, fight, dt) {
    const c = this.a.ctx, T = this.T; if (!T) return; if (!this.bus) { const n = this.tune; this.tune = null; this.set(n); } this.combat += (fight - this.combat) * Math.min(1, dt * 1.5);
    const now = c.currentTime, lat = clamp((c.outputLatency || c.baseLatency || 0) - 0.012, 0, 0.12), look = lat + 0.03 + 1.5 * (this.dt += (Math.min(dt, 0.1) - this.dt) * (dt > this.dt ? 0.5 : 0.02)); let B = [], unit = this.unit || 2.7;
    if (w && time > 0.25) {
      const r = this.watch.read(w, Math.min(6, Math.PI / w.sea.w * 1.7)); unit = this.unit = r.unit; const s = w.sea.t;
      // Match the sea's clock to the sound card's, smoothing out frame jitter.
      if (time > 0.97) { const raw = now - s; this.off = this.off === null || Math.abs(raw - this.off) > 0.045 ? raw : this.off + (raw - this.off) * 0.08; } else this.off = null;
      const at = (x) => (this.off === null ? now + x / time : this.off + s + x) - lat;
      this.drums(r, at, now, look, w); B = this.beats(r, at, now);
    } else { this.want = null; this.done = -1e9; this.off = null; }
    this.alone = !B.length; this.soon = B.some((b) => b.home && b.at < now + unit * 1.6); this.play(T, B, unit, now, look);
  }
  /** One drum to every top. The side you are looking along gets the big one. */
  drums(r, at, now, look, w) {
    if (this.T.drums === false) return; const tops = r.fell && !r.tops.some((e) => e.side === r.fell.side && e.t < r.unit * 0.3) ? [{ ...r.fell, t: 0 }, ...r.tops] : r.tops; // a sudden helm can end a rise early
    for (const e of tops) { const t = at(e.t); if (t > now + look) break; if (e.size < Math.max(0.012, r.big * 0.14) || t < now - 0.03 || t < this.lastTop[e.side] + r.unit * (e.t ? 0.7 : 0.5)) continue; this.lastTop[e.side] = t; const mine = e.side === (w.lookSide || 1), giant = r.lines === 7 && e.size > r.big * 0.85, v = 0.34 + 0.66 * Math.min(1, e.size / 0.2), q = Math.max(now + 0.002, t); this.a.drum(giant && mine ? 'giant' : mine ? 'top' : 'low', this.beat = q, v * (mine ? 0.8 + 0.2 * this.combat : 0.75) * (giant ? 1.2 : 1), this.a.skins); this.log?.({ t: q, side: e.side, size: e.size, giant, mine }); }
  }
  /** The half rolls still to come, in the sound card's time, pulled to the true top where there is one. */
  beats(r, at, now) {
    const near = (b) => { const m = r.tops.filter((e) => e.side === b.side && e.size > r.big * 0.3 && Math.abs(e.t - b.t) < r.unit * 0.35).sort((x, y) => Math.abs(x.t - b.t) - Math.abs(y.t - b.t))[0]; return m ? m.t : b.t; };
    if (r.beats[0] && Math.abs(r.beats[0].n - this.done) > 4) { this.done = Math.floor(r.C); this.want = null; }
    const out = []; const W = this.want; if (W && W.n > this.done) { if (r.C > W.n) { const m = r.tops.find((e) => e.side === W.side && (r.C - W.n) * r.unit + e.t < r.unit * 0.35); out.push({ ...W, at: m ? at(m.t) : now }); } }
    for (const b of r.beats) if (b.n > this.done && !(out[0] && b.n <= out[0].n)) out.push({ n: b.n, side: b.side, home: b.home, size: b.size, at: at(near(b)) });
    this.want = out[0] || null;
    // In a hard turn the ship can outrun the swell. Then the tops themselves lead.
    if (!out[0] || out[0].at - now > r.unit * 1.25) { const m = r.tops.find((e) => e.size > r.big * 0.3 && at(e.t) > (this.entered || 0) + r.unit * 0.45); if (m && (!out[0] || at(m.t) < out[0].at - r.unit * 0.4)) out.unshift({ n: this.done, home: null, at: at(m.t), size: 0 }); }
    return out;
  }
  play(T, B, unit, now, look) {
    const d0 = unit / T.cell; this.d ??= d0; if (this.next === null || this.next < now - 0.06) this.next = Math.max(now + 0.01, this.after || 0); let guard = 0;
    while (this.next < now + look && guard++ < 40) {
      if (Math.abs(this.beat - this.next) < 0.45 * this.d) this.next = Math.max(this.beat, now + 0.002); // fall in with the drum
      const b = B[0], left = b ? b.at - this.next : 1e9;
      if (b && left < 0.5 * this.d) { if (left > -0.5 * this.d) this.next = Math.max(b.at, now + 0.002); this.enter(T, b.home); this.entered = this.next; this.done = b.n; B.shift(); }
      else if (this.k >= T.cell) { if (left < unit * 0.75) { this.k = T.cell - T.beat; this.hold = true; } else { this.enter(T, null); this.entered = this.next; } }
      // Aim to finish this cell just as the roll does.
      const t = B[0] ? B[0].at - this.next : 1e9, n = this.hold ? Math.max(1, Math.round(t / d0 / T.beat)) * T.beat - (this.k % T.beat) : T.cell - this.k, free = t > unit * 1.7;
      const want = free ? d0 : clamp(t / Math.max(1, n), d0 * FASTEST, d0 * SLOWEST), slew = d0 * (n <= T.beat ? 0.12 : 0.05); this.d += clamp(want - this.d, -slew, slew);
      this.step(T, this.next, this.d, B[0]); this.k++; this.next += this.d;
    }
  }
  /** On to the next cell. home: true starts a line, false is a half roll within one, null is the band carrying on alone. */
  enter(T, home) {
    const early = T.lines === 7 ? this.astray && this.cell < 3 : this.k < T.cell * 0.6 && this.cell === 0 && !this.hold; this.k = 0; this.hold = false;
    if (home === true || (home === null && this.cell >= T.lines - 1 && (T.lines === 2 || this.alone))) { if (!(home && early && this.line >= 0)) this.nextLine(T); this.cell = 0; this.astray = home === null; } else if (T.lines === 2) this.cell = 1; else if (this.cell < T.lines - 1) this.cell++; else if (this.line < 0 || this.soon) this.hold = true; else { this.nextLine(T); this.cell = 0; this.astray = true; } // no giant near: sing on, and fall back in when it comes
    if (this.line < 0) { this.hold = true; }
  }
  nextLine(T) { this.line++; if (this.line >= T.form[this.f].lines) { this.line = 0; this.f = (this.f + 1) % T.form.length; } }

  step(T, t, d, b) {
    const a = this.a, F = T.form[this.f], k = this.k, H = T.cell, line = Math.max(0, this.line), cells = F.part.cells, C = cells[(line * T.lines + this.cell) % cells.length], hot = this.combat, P = hot > 0.45 ? T.fight : T.calm, solo = t < this.solo, bus = this.bus;
    let ch = C.ch[Math.min(C.ch.length - 1, Math.floor(k / (H / C.ch.length)))]; if (solo) ch = this.tonic(T); if (this.line < 0) ch = cells[0].ch[0];
    const pat = (p) => (p ? p[(this.cell % 2 * H + k) % p.length] : '.'), loose = k ? (Math.random() - 0.5) * 0.012 : 0, q = Math.max(a.ctx.currentTime + 0.001, t + loose), v = (0.9 + Math.random() * 0.16) * (k % T.beat ? 0.9 : 1), seg = H / C.ch.length;
    const bs = pat(P.bass); if (bs !== '.') a.osc('bass', mtof(bs === '5' ? ch.five : ch.bass), q, Math.min(1.6, d * 3.4), (0.19 + 0.05 * hot) * v, { out: bus.bass, a: 0.008 });
    const pk = pat(P.pluck); if (pk !== '.') { const i = +pk - 1; a.hit(T.pluckOn || 'pluck', mtof(ch.up[i % 3] + 12 * Math.floor(i / 3)), q, clamp(d * 4, 0.5, 1.8), 0.11 * v * (T.pluckV || 1) * (solo ? 0.7 : 1), bus.pluck); }
    if (pat(P.shake) === 'x') a.drum('shake', q, (0.45 + hot * 0.4) * v, bus.perc); const tp = pat(P.tap); if (tp !== '.') a.drum(tp === 'r' ? 'rim' : 'tap', q, (0.45 + 0.35 * hot) * v, bus.perc);
    if (P.pad && k % seg === 0 && !(this.hold && k)) for (const m of ch.up) a.blown('strings', mtof(m), t, d * seg * 0.94, 0.028 + 0.01 * hot, bus.pad);
    if (P.trem) for (const m of [ch.up[k % 3], ch.up[(k + 1) % 3]]) a.blown('strings', mtof(m), q, d * 0.55, 0.04 + 0.014 * hot, bus.pad);
    // The Crossing's giants are announced by a rising roll on the toms.
    if (T.lines === 7 && b && b.home && b.at - t < d * 6.5 && b.size > 0.8) { const u = 1 - (b.at - t) / (d * 7); a.drum('tom', q, 0.16 + 0.4 * u, a.skins); if (u > 0.6) a.drum('tom', q + d / 2, 0.2 + 0.4 * u, a.skins); }
    if (this.hold || solo || !F.lead) return; const m = C.n[k]; if (!m || m === '-') return; let len = 1; while (k + len < H && C.n[k + len] === '-') len++; const L = d * len * 0.94, top = m + F.up, soft = T.soft ? 0.85 : 1;
    // A quick step from above on some long notes, never twice the same way round.
    if (len >= 3 && k && F.lead !== 'glass' && Math.random() < 0.16) { const up = [1, 2, 3].find((x) => F.part.scale.has((top + x) % 12)); a.note(F.lead, mtof(top + up), Math.max(a.ctx.currentTime, q - 0.05), 0.045, 0.06 * v, bus.lead); }
    a.note(F.lead, mtof(top), q, L, (0.105 + 0.022 * hot) * v * soft, bus.lead); this.log?.({ note: top, t: q });
    if (F.second && (hot > 0.45 || k % T.beat === 0)) { let h = 0; for (let x = 3; x < 10 && !h; x++) if (ch.pcs.includes((((top - x) % 12) + 12) % 12)) h = top - x; if (h) a.note(F.second, mtof(h), q, L, (0.05 + 0.018 * hot) * v * soft, bus.second); }
  }
  /** While Madame Largo plays, the band sits on her home chord. */
  tonic(T) { return T.parts.A.cells.at(-1).ch.at(-1).name === 'Cm' ? T.parts.A.cells.at(-1).ch.at(-1) : T.parts.A.cells[0].ch[0]; }
}
