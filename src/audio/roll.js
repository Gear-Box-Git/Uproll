// Looks a few seconds ahead at the player's roll, so the band knows when each
// top is coming. It reads the ship as she is now, helm and lean included.
const TAU = Math.PI * 2, wrap = (a) => a - TAU * Math.round(a / TAU), H = 0.05;

const p0 = (w) => w.player.roll;

export class RollWatch {
  constructor() { this.w = null; }
  reset(w) { this.w = w; this.water = w.sea.water; this.t = -1; this.yd = this.pull = 0; this.off = 0; this.ph = null; this.fell = null; this.r0 = this.r1 = p0(w); }
  /** One swell set at a heading: its size and where it stands. */
  phasor(set, px, pz, ox, oz) { let re = 0, im = 0; for (const c of set) { const a = c.amp * (c.kx * px + c.kz * pz), q = c.kx * ox + c.kz * oz + c.ph; re += a * Math.cos(q); im += a * Math.sin(q); } return [Math.hypot(re, im), Math.atan2(im, re)]; }
  /**
   * tops: every true top ahead, { t, side, size } with t in seconds from now.
   * beats: the swell's own half rolls, { n, t, side, home, size }. home starts a line of music.
   * unit: seconds one half roll takes on a steady course. lines: half rolls to a line.
   */
  read(w, far = 5) {
    const p = w.player, sea = w.sea; if (this.w !== w || this.water !== sea.water || sea.t < this.t) this.reset(w);
    const step = sea.t - this.t; if (this.t >= 0 && step > 1e-6 && step < 0.5) { const y = (p.yaw - this.y0) / step; this.pull = Math.max(-10, Math.min(10, (y - this.yd) / step + 3.2 * y)); this.yd = y; this.off = wrap(p.heading - this.h0) / step - p.yaw; } if (step > 1e-6) { const s = this.r1 > this.r0 ? 1 : -1; this.fell = s * (this.r1 - this.r0) > 1e-5 && s * (p.roll - this.r1) < -1e-5 && s * this.r1 > 0 ? { side: s, size: s * this.r1 } : null; this.r0 = this.r1; this.r1 = p.roll; this.t = sea.t; this.y0 = p.yaw; this.h0 = p.heading; }
    if (Math.abs(this.off) < 0.02) this.off = 0;
    const sets = []; for (const c of sea.comps) { (sets.find((s) => s.rate === c.rate) || sets[sets.push(Object.assign([], { rate: c.rate, om: c.om })) - 1]).push(c); }
    const two = sets.length > 1, om = sets.reduce((s, q) => s + q.om, 0) / sets.length, unit = Math.PI / om, ox = p.x - sea.ax, oz = p.z - sea.az;
    const lean = p.def.lean * (w.fit.keel === 'rocking' ? 2.15 : 1), soft = p.sail < 0.6 ? 0.82 : 1, still = p.state !== 'fight';
    let h = p.heading, yaw = p.yaw, yd = this.yd, ln = p.leanNow, last = this.ph; const R = [], C = [], E = []; let big = 0;
    for (let i = 0, t = 0; t <= far; i++, t = i * H) {
      const px = Math.cos(h), pz = -Math.sin(h); let r = 0; const ph = [];
      sets.forEach((s, j) => { const [a, q] = this.phasor(s, px, pz, ox, oz); const raw = s.om * (sea.t + t) - q; ph[j] = last ? last[j] + wrap(raw - last[j]) : wrap(raw); r += a * Math.cos(ph[j]); if (!i) big += a * 1.75; });
      if (!i) this.ph = ph; last = ph; R.push(Math.max(-0.5, Math.min(0.5, r * 1.75 * soft + ln))); C.push(ph.reduce((s, x) => s + x, 0) / ph.length / Math.PI); E.push(two ? (ph[1] - ph[0]) / 2 : 0);
      for (let k = 0; k < 5; k++) { const d = H / 5; if (still) yd = 0; else yd += (this.pull * Math.exp(-(t + k * d) / 0.15) - 3.2 * yd) * d; yaw += yd * d; h += (yaw + this.off) * d; ln += (Math.max(-0.45, Math.min(0.45, yaw * lean)) - ln) * (1 - Math.exp(-4 * d)); }
    }
    const tops = [], beats = []; big = Math.max(big, 0.02); let lo = R[0], hi = R[0];
    for (let i = 1; i < R.length - 1; i++) for (const s of [1, -1]) if (s * R[i] >= s * R[i - 1] && s * R[i] > s * R[i + 1]) { const a = R[i - 1], b = R[i], c = R[i + 1], q = a - 2 * b + c; tops.push({ t: (i + (q ? (a - c) / (2 * q) : 0)) * H, side: s, size: s * b }); }
    for (let i = 0; i < C.length - 1; i++) { const n = Math.ceil(C[i] + 1e-9); if (C[i + 1] < n) continue; const f = (n - C[i]) / (C[i + 1] - C[i] || 1), e = E[i] + (E[i + 1] - E[i]) * f, side = (n % 2 ? -1 : 1) * (Math.cos(e) < 0 ? -1 : 1); const off = Math.abs(e - Math.PI * Math.round(e / Math.PI)); beats.push({ n, t: (i + f) * H, side, size: Math.abs(Math.cos(e)), home: side === 1 && (!two || off <= Math.PI / 7 + 1e-6) }); }
    return { tops, beats, unit, lines: two ? 7 : 2, big, fell: this.fell, C: C[0] };
  }
}
