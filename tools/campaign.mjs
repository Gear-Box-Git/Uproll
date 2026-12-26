// Sails whole careers with a robot captain, harbour and all, to tune the economy.
import { Voyage } from '../src/sim/voyage.js'; import { newProfile, planks, build, thicken, repair } from '../src/sim/profile.js'; import { PARTS, HULL_COSTS } from '../src/sim/data.js'; import { bot, human } from './bot.mjs'; import { angDiff, rng } from '../src/sim/util.js';
export function autopilot(v, st, dt, { skill = 0.6, greed = 3, real = false } = {}) {
  const w = v.world, p = w.player; if (p.state !== 'fight') return; st.r ??= rng(v.seed + 1);
  if (v.phase === 'choice') { const hurt = p.hull / p.maxHull; if (hurt < 0.7 && w.canPatch()) w.patch(); const push = v.leg < greed && p.hull / p.maxHull > 0.45; st.push = push; const g = push ? v.next[0] : v.light; p.steer = Math.max(-1, Math.min(1, angDiff(p.heading, Math.atan2(g.x - p.x, g.z - p.z)) * 2)); w.setSail(true); return; }
  const f = w.live(); st.goal ??= {}; const kinds = f.map((s) => s.kind).join(); st.goal[v.leg] ??= st.r() < 0.7 ? 'claim' : 'sink'; if (!f.length && w.floats.length) { const q = w.floats[0]; p.steer = Math.max(-1, Math.min(1, angDiff(p.heading, Math.atan2(q.x - p.x, q.z - p.z)) * 2)); w.setSail(false); return; }
  (real ? human : bot)(w, dt, st, { goal: st.goal[v.leg], skill }); if (p.hull < p.maxHull * 0.4 && w.canPatch()) w.patch();
}
export function shop(p) { const log = []; for (let i = 0; i < 3; i++) { const can = p.won.filter((k) => !p.built.includes(k) && PARTS[k].cost <= planks(p)).sort((a, b) => PARTS[b].cost - PARTS[a].cost)[0]; if (can) { build(p, can); log.push(can); } else if (HULL_COSTS[p.hullLvl] <= planks(p)) { thicken(p); log.push('hull'); } } return log; }
if (globalThis.process?.argv?.[1]?.endsWith('campaign.mjs')) for (const skill of [0.4, 0.75]) for (let run = 0; run < 3; run++) {
  let p = newProfile(), T = 0, n = 0; const order = ['nursery', 'chopwater', 'crossing', 'pan', 'deep']; console.log('--- skill', skill, 'career', run);
  while (n++ < 40 && !p.boss) {
    p = repair(JSON.parse(JSON.stringify(p))); const water = order[p.unlocked - 1], v = new Voyage(p, water, { seed: run * 1000 + n + skill * 1e5 }), st = {}, greed = p.unlocked === 1 && n < 2 ? 1 : 3; let t = 0; const ends = []; const dt = 1 / 30;
    while (!v.done && t < 1500) { autopilot(v, st, dt, { skill, greed }); v.step(dt); t += dt; for (const e of v.world.drain()) if (['claimed', 'sunk', 'escaped', 'captainDown', 'bossDown', 'intruder'].includes(e.type)) ends.push(e.type[0] + (e.ship ? e.ship.kind[0] + (e.ship.captain ? '*' : '') : '')); if (v.phase === 'over' && v.t > 2) v.finish('home'); }
    T += t; const r = v.result || { how: 'stuck' }; const b = shop(p); console.log(`${n} ${water} ${t.toFixed(0)}s ${r.how} legs ${r.legs} +${r.planks} [${ends.join(' ')}] parts ${r.newParts || ''} build ${b} left ${planks(p)}`);
  }
  console.log('boss', p.boss, 'after', (T / 60).toFixed(0), 'min', n - 1, 'voyages');
}
