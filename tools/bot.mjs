// A simple robot captain, for tuning. skill 0..1 sets how well it times shots.
import { angDiff, dist2d, clamp, rng } from '../src/sim/util.js';
export function bot(w, dt, st, { goal = 'sink', skill = 0.8 } = {}) {
  st.r ??= rng(7); // its own dice, so a run can be repeated exactly
  const p = w.player; const foes = w.live(); if (!foes.length) return;
  const cr = w.claim?.ship || foes.filter((s) => s.state === 'crippled').sort((a, b) => dist2d(p, a) - dist2d(p, b))[0]; // finish the ship in hand first
  const fight = foes.filter((s) => s.state === 'fight').sort((a, b) => dist2d(p, a) - dist2d(p, b));
  const t = (goal === 'claim' && cr && !fight.length) ? cr : fight[0] || cr; const d = dist2d(p, t), to = Math.atan2(t.x - p.x, t.z - p.z);
  if (t === cr && goal === 'claim') { w.setSail(d > 40); const aim = w.claim ? p.heading : to; p.steer = clamp(angDiff(p.heading, aim) * 2, -1, 1); return; }
  const loaded = p.reload[1] <= p.reload[-1] ? 1 : -1;
  const close = d > (t.ai.run ? 45 : 70) ? 1.57 : clamp((d - 34) / 30, -0.7, 1.2); // chase straight, then turn to fire
  const want = to - loaded * (Math.PI / 2 - close);
  p.steer = clamp(angDiff(p.heading, want) * 2, -1, 1); w.setSail(d > 52);
  let zone = goal === 'sink' ? 'hull' : t.sails > 0 ? 'sails' : 'guns';
  if (goal === 'sink' && t.def.armour) zone = t.stun > 0.3 ? 'hull' : 'guns';
  for (const side of [1, -1]) {
    if (p.reload[side] > 0 || w.target(p, side) !== t) continue; const z = w.zone(p, side);
    st.wait = (st.wait || 0) + dt; const good = z === zone;
    if (t.shut > 0) continue;
    if ((good && (st.react = (st.react || 0) + dt) > (1 - skill) * 0.5) || st.wait > 6 + skill * 6) { if (w.fit.guns === 'kettleguns') { w.orderFire(side); st.rel = 1; } else w.orderFire(side); st.wait = 0; st.react = 0; } else if (!good) st.react = 0;
  }
  if (w.charge) { const z = w.zone(p, w.charge.side); if (w.charge.t > 1.5 && (z === zone || w.charge.t > 5)) w.releaseFire(); }
  // brace on incoming
  const inc = w.balls.find((b) => b.from !== p && b.t > 0 && b.T - b.t < 0.35); if (inc && !st.seen?.has(inc)) { (st.seen ??= new WeakSet()).add(inc); if (st.r() < skill && p.reload[1] + p.reload[-1] > 1) w.orderBrace(); }
}

// A more honest robot: it sees everything late, steers with keys, presses fire
// late and forgets to brace. skill 0..1. Used to judge how fights feel.
export function human(w, dt, st, { goal = 'sink', skill = 0.45 } = {}) {
  const p = w.player, R = w.r2 ??= mul(w.t * 1e6 + w.ships.length * 97 + (w.seed || 1) * 7919); st.t = (st.t || 0) + dt;
  const lag = st.lag ??= 0.4 - 0.15 * skill; const seen = st.seenQ ??= [];
  seen.push({ t: st.t, foes: w.live().map((s) => ({ s, x: s.x, z: s.z, h: s.heading, tell: s.tell, state: s.state })), z: { 1: w.zone(p, 1), '-1': w.zone(p, -1) } });
  while (seen.length > 1 && seen[1].t <= st.t - lag) seen.shift();
  const now = seen[0], foes = now.foes.filter((f) => f.s.state === 'fight' || f.s.state === 'crippled'); if (!foes.length) { p.steer *= 0.9; return; }
  const live = foes.filter((f) => f.s.state === 'fight').sort((a, b) => dist2d(p, a) - dist2d(p, b)), cr = foes.filter((f) => f.s.state === 'crippled').sort((a, b) => (b.s === w.claim?.ship) - (a.s === w.claim?.ship) || dist2d(p, a) - dist2d(p, b))[0];
  const f = live[0] || cr, t = f.s, d = dist2d(p, f), to = Math.atan2(f.x - p.x, f.z - p.z);
  // hands: a new steering choice about three times a second, full key or nothing
  if ((st.think = (st.think || 0) - dt) <= 0) {
    st.think = 0.25 + R() * 0.2; let want;
    if (!live.length && goal === 'claim') { want = w.claim ? p.heading : to; w.setSail(d > 42); if (w.claim) st.key = 0; }
    else {
      // whichever side will be ready first, with a little loyalty to the last choice
      const need = (k) => Math.max(0, p.reload[k]) + Math.abs(angDiff(p.heading + k * Math.PI / 2, to)) * 1.6 - (st.side === k ? 0.8 : 0);
      st.side = need(1) <= need(-1) ? 1 : -1; const close = clamp((d - 36) / 34, -0.6, 1.2); want = to - st.side * (Math.PI / 2 - close); w.setSail(d > 55);
    }
    const e = angDiff(p.heading, want) + (R() - 0.5) * 0.3; st.key = Math.abs(e) < 0.16 ? 0 : Math.sign(e);
  }
  let zone = goal === 'sink' ? 'hull' : t.sails > 0 ? 'sails' : 'guns'; if (goal === 'sink' && t.def.armour) zone = t.stun > 0.3 ? 'hull' : 'guns';
  // On a flat sea the only roll is the one you make by turning, so start a little wide of the
  // target and swing the guns across it: towards it to lift them, away from it to drop them.
  if (w.sea.maxAmp < 0.3 && live.length && d < 50) { const k = st.side || 1; if (p.reload[k] <= 0.6) { const off = angDiff(p.heading + k * Math.PI / 2, to) * k, dir = zone === 'sails' ? 1 : zone === 'hull' ? -1 : 0; if (!dir) st.key = Math.abs(off) < 0.08 ? 0 : k * Math.sign(off); else { if (st.wide === undefined || off * dir < -0.2) st.wide = 1; if (st.wide && off * dir > 0.5) st.wide = 0; st.key = k * dir * (st.wide ? -1 : 1); } st.think = 0.1; } }
  // steers round a crate dead ahead, when it notices
  const box = w.crates.find((c) => c.wet && dist2d(p, c) < 26 && Math.abs(angDiff(p.heading, Math.atan2(c.x - p.x, c.z - p.z))) < 0.45); if (box && ((st.sees ??= new WeakMap()).get(box) ?? (st.sees.set(box, R() < 0.5 + 0.4 * skill), st.sees.get(box)))) { st.key = angDiff(p.heading, Math.atan2(box.x - p.x, box.z - p.z)) > 0 ? -1 : 1; st.think = 0.1; }
  p.steer += (st.key - p.steer) * Math.min(1, dt * 9);
  // trigger: likes the right part of the roll, settles for less when bored
  const on = st.on ??= { 1: 0, '-1': 0 };
  for (const side of [1, -1]) {
    if (p.reload[side] > 0 || !w.target(p, side) || (t.shut > 0 && w.target(p, side) === t)) { on[side] = 0; continue; }
    if (!live.length && goal === 'claim') continue;
    on[side] += dt; if (now.z[side] === zone && on[side] > lag || on[side] > 5 + skill * 3) { w.orderFire(side); on[side] = 0; st.steam = 1.2 + R(); }
  }
  if (w.charge && w.charge.t > (st.steam || 1.5) && now.z[w.charge.side] === zone || w.charge?.t > 5) w.releaseFire();
  // brace: spots most tells, guesses when the shot will land
  for (const o of foes) if (o.tell && !(st.told ??= new WeakSet()).has(o.tell)) { st.told.add(o.tell); if (R() < 0.35 + 0.6 * skill) st.duck = st.t + clamp(0.55 + (R() + R() - 1) * (0.9 - 0.6 * skill) + (o.tell.boss ? 0.4 : 0), 0, 1.5) ; }
  if (st.duck && st.t > st.duck) { st.duck = 0; w.orderBrace(); }
}
const mul = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
