// The sea. One set of sine swells drives the picture, every ship's roll, the
// aim dial and the drums, so they can never disagree.
//
// The swells are anchored to the player: the phase under the player's keel
// depends on time alone. That keeps the roll on a steady beat whatever course
// is steered, which is what lets the drums land on the top of every roll.
import { TAU, portDir, forward } from './util.js';

export const WATERS = {
  nursery: { period: 6, comps: [
    { rate: 1, amp: 1.55, len: 78, dir: 0.35, ph: 0 },
    { rate: 1, amp: 0.95, len: 70, dir: 0.35 + Math.PI / 2, ph: Math.PI / 2 } ] },
  chopwater: { period: 3.3, comps: [
    { rate: 1, amp: 0.86, len: 44, dir: -0.5, ph: 0 },
    { rate: 1, amp: 0.56, len: 40, dir: -0.5 + Math.PI / 2, ph: Math.PI / 2 } ] },
  crossing: { period: 5.4, comps: [
    { rate: 1, amp: 0.95, len: 74, dir: 0.6, ph: 0 },
    { rate: 1, amp: 0.6, len: 66, dir: 0.6 + Math.PI / 2, ph: Math.PI / 2 },
    { rate: 4 / 3, amp: 0.8, len: 60, dir: 0.95, ph: 0 },
    { rate: 4 / 3, amp: 0.5, len: 60, dir: 0.95 + Math.PI / 2, ph: Math.PI / 2 } ] },
  pan: { period: 6, comps: [
    { rate: 1, amp: 0.09, len: 60, dir: 0.2, ph: 0 },
    { rate: 1, amp: 0.06, len: 52, dir: 0.2 + Math.PI / 2, ph: Math.PI / 2 } ] },
  deep: { period: 9, comps: [
    { rate: 1, amp: 4.3, len: 170, dir: 0.5, ph: 0 },
    { rate: 1, amp: 2.4, len: 150, dir: 0.5 + Math.PI / 2, ph: Math.PI / 2 } ] },
};

/** How strongly a slope of the sea tips a ship. */
const ROLL_GAIN = 1.75;

export class Sea {
  constructor(water = 'nursery') { this.t = 0; this.ax = 0; this.az = 0; this.set(water); }
  set(water) {
    this.water = water; this.def = WATERS[water];
    this.w = TAU / this.def.period;
    this.comps = this.def.comps.map((c) => ({ ...c, k: TAU / c.len, kx: Math.sin(c.dir) * TAU / c.len, kz: Math.cos(c.dir) * TAU / c.len, om: this.w * c.rate }));
    this.maxAmp = this.comps.reduce((s, c) => s + c.amp, 0);
  }
  step(dt, anchor) { this.t += dt; this.ax = anchor.x; this.az = anchor.z; }
  phase(c, x, z, t = this.t) { return c.kx * (x - this.ax) + c.kz * (z - this.az) - c.om * t + c.ph; }
  height(x, z) { let h = 0; for (const c of this.comps) h += c.amp * Math.sin(this.phase(c, x, z)); return h; }
  slope(x, z, dx, dz, t = this.t) {
    let s = 0;
    for (const c of this.comps) s += c.amp * (c.kx * dx + c.kz * dz) * Math.cos(this.phase(c, x, z, t));
    return s;
  }
  /** Roll in radians. Positive lifts the port side. */
  roll(ship, t = this.t) { const p = portDir(ship.heading); return this.slope(ship.x, ship.z, p.x, p.z, t) * ROLL_GAIN; }
  /** Pitch in radians. Positive lifts the bow. */
  pitch(ship) { const f = forward(ship.heading); return this.slope(ship.x, ship.z, f.x, f.z) * 1.1; }
  /** Phase of the main swell's roll for a ship: 0 is the top of the port roll. */
  rollPhase(ship) {
    // Sum of quadrature swells collapses to one sine whose phase depends on heading.
    const p = portDir(ship.heading); let re = 0, im = 0;
    for (const c of this.comps) { if (c.rate !== 1) continue; const a = c.amp * (c.kx * p.x + c.kz * p.z); const q = c.kx * (ship.x - this.ax) + c.kz * (ship.z - this.az) + c.ph; re += a * Math.cos(q); im += a * Math.sin(q); }
    return this.w * this.t - Math.atan2(im, re);
  }
}
