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
