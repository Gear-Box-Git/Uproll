// Counts how often rivals touch or cross the home island while a robot sails near it.
import { Voyage } from '../src/sim/voyage.js'; import { newProfile } from '../src/sim/profile.js'; import { WATER_ORDER } from '../src/sim/data.js'; import { LAND } from '../src/sim/land.js'; import { forward, angDiff } from '../src/sim/util.js'; import { autopilot } from './campaign.mjs';
/** How deep into the island the deepest part of a hull is: 0 is clear, 1 is the middle. */
export function ashore(L, s) { let deep = 0; const f = forward(s.heading); for (let i = -4; i <= 4; i++) { const k = i / 8 * s.def.len, x = s.x + f.x * k - L.x, z = s.z + f.z * k - L.z - LAND.cz; deep = Math.max(deep, 1 - Math.hypot(x / LAND.rx, z / LAND.rz)); } return deep; }
/** near: keep the fight beside the island, which is where the trouble is. */
export function sail(water, leg, seed, near, seconds = 90) {
  const p = newProfile(); p.taught.done = 1; p.unlocked = 5; p.hullLvl = 6; const v = new Voyage(p, water, { seed }), w = v.world, st = {}, r = { t: 0, on: 0, deep: 0, still: 0, shots: 0, how: '' }; if (leg) { v.leg = leg - 1; w.ships.splice(1); v.offer(); v.engage(); }
  for (; r.t < seconds && !v.done && v.phase !== 'over'; r.t += 1 / 30) {
    autopilot(v, st, 1 / 30, { skill: 0.6, greed: 9 }); const q = w.player;
    if (near) { q.hull = q.maxHull; const L = v.light, d = Math.hypot(L.x - q.x, L.z - q.z), to = Math.atan2(L.x - q.x, L.z - q.z); q.steer = Math.max(-1, Math.min(1, angDiff(q.heading, to + Math.PI / 2 - Math.max(-0.6, Math.min(1, (d - 68) / 30))) * 2)); }
    v.step(1 / 30); for (const e of w.drain()) if (e.type === 'fire' && e.ship !== q) r.shots++;
    for (const s of w.ships) if (s !== q && s.state === 'fight') { const a = ashore(v.light, s); if (a > 0.02) r.on += 1 / 30; r.deep = Math.max(r.deep, a); if (s.speed < 1.5 && !s.pin && s.stun <= 0) r.still += 1 / 30; }
  }
  r.how = v.done || v.phase; return r;
}
if (process.argv[1]?.endsWith('ashore.mjs')) for (const near of [true, false]) for (const water of WATER_ORDER) for (const leg of [0, 1, 2, 3]) { const R = Array.from({ length: 8 }, (_, i) => sail(water, leg, i + 1, near)), sum = (k) => R.reduce((n, r) => n + r[k], 0); console.log(near ? 'near' : 'open', water.padEnd(10), leg, 'ashore', sum('on').toFixed(1) + 's of', sum('t').toFixed(0), 'deepest', Math.max(...R.map((r) => r.deep)).toFixed(2), 'stopped', sum('still').toFixed(1), 'volleys', sum('shots')); }
