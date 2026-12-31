// Robot captains for games with friends. node tools/crews.mjs [battle|fleet|campaign] [runs] prints how fights go.
import { Battle, Fleet } from '../src/sim/match.js'; import { human } from './bot.mjs'; import { autopilot } from './campaign.mjs'; import { rng } from '../src/sim/util.js';
import { newProfile, bankCaptain, bankVoyage, repair } from '../src/sim/profile.js'; import { WATER_ORDER } from '../src/sim/data.js'; import { shop } from './campaign.mjs';
const DT = 1 / 30;
export function sailBattle({ n = 2, water = 'nursery', seed = 1, skill = null, fits = [], goal = 3 }) {
  const m = new Battle({ water, seed, goal, crews: Array.from({ length: n }, (_, i) => ({ fit: fits[i] })) }), rounds = []; let st = [], w = null, t = 0, last = 0;
  while (!m.done && t < 1800) {
    if (m.world !== w) { w = m.world; st = w.players.map((_, i) => ({ r: rng(seed * 31 + i) })); last = t; }
    w.players.forEach((p, i) => { if (p.state === 'fight') w.as(p, () => { human(w, DT, st[i], { goal: 'sink', skill: skill?.[i] ?? 0.5 }); if (p.hull < p.maxHull - 2 && w.canPatch()) w.patch(); }); });
    m.step(DT); t += DT; for (const e of w.drain()) if (e.type === 'roundWon') rounds.push(t - last);
  }
  return { winner: m.done ? m.best() : null, score: m.score, rounds, t };
}
export function sailFleet({ n = 2, water = 'nursery', seed = 1, skill = 0.5, greed = 2, fit = {}, hullLvl = 0 }) {
  const m = new Fleet({ water, seed, crews: Array.from({ length: n }, () => ({ fit, hullLvl })) }), w = m.world, st = w.players.map((_, i) => ({ r: rng(seed * 31 + i) })); let t = 0, rescued = 0, sunk = 0;
  while (!m.done && t < 1500) { w.players.forEach((p, i) => w.as(p, () => autopilot(m, st[i], DT, { skill, greed, real: true }))); m.step(DT); t += DT; for (const e of w.drain()) { if (e.type === 'rescued') rescued++; if (e.type === 'sunk' && e.ship.crew) sunk++; } }
  return { ...(m.result || {}), t, rescued, sunk, n };
}
/** The whole campaign with friends: every robot keeps its own captain and goes shopping between voyages. quits: every voyage is broken off at its second choice and carried on from the save. */
export function sailCampaign({ n = 2, seed = 1, skill = 0.5, greed = 3, max = 40, quits = false, water = null }) {
  let ps = Array.from({ length: n }, newProfile), T = 0; const log = []; while (log.length < max && !ps[0].boss) {
    ps = ps.map((p) => repair(JSON.parse(JSON.stringify(p)))); const lead = ps[0], make = (resume) => new Fleet({ water: water || WATER_ORDER[lead.unlocked - 1], seed: seed * 1000 + log.length, crews: ps.map((p, i) => ({ name: 'P' + i, fit: p.fit, hullLvl: p.hullLvl })), tide: lead.tide, beaten: lead.beaten, resume, learn: !log.length && !resume });
    let m = make(null), st = ps.map((_, i) => ({ r: rng(seed * 31 + i) })), t = 0, choices = 0, sunk = 0; const at = log.length;
    while (!m.done && t < 1800) {
      m.world.players.forEach((p, i) => m.world.as(p, () => autopilot(m, st[i], DT, { skill, greed: at ? greed : 1, real: true }))); m.step(DT); t += DT; let cut = false;
      for (const e of m.world.drain()) { if (e.type === 'captainDown') for (const p of ps) bankCaptain(p, e.kind, m.open ? null : m.water); if (e.type === 'bossDown') for (const p of ps) p.boss++; if (e.type === 'sunk' && e.ship.crew) sunk++; if (e.type === 'choice' && ++choices === 2) cut = quits; }
      if (cut) { lead.voyage = m.profile.voyage; m = make(repair(JSON.parse(JSON.stringify(lead))).voyage); st = ps.map((_, i) => ({ r: rng(seed * 57 + i) })); }
    }
    if (!m.done) throw new Error('a voyage never ended'); T += t; ps.forEach((p, i) => bankVoyage(p, m.result, m.world.players[i])); log.push({ water: m.route, how: m.result.how, planks: m.result.planks, legs: m.result.legs, t, sunk, built: ps.map(shop) });
  }
  return { ps, log, T, boss: ps[0].boss };
}
if (process.argv[1]?.endsWith('crews.mjs')) {
  const what = process.argv[2] || 'battle', N = +(process.argv[3] || 6), avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  if (what === 'battle') for (const water of ['nursery', 'chopwater', 'crossing', 'pan', 'deep']) for (const n of [2, 4]) { const all = Array.from({ length: N }, (_, i) => sailBattle({ n, water, seed: i + 1 })), r = all.flatMap((x) => x.rounds); console.log(water.padEnd(10), n, `round ${avg(r).toFixed(0)}s (${Math.min(...r).toFixed(0)} to ${Math.max(...r).toFixed(0)})`, 'wins by seat', Array.from({ length: n }, (_, s) => all.reduce((k, x) => k + x.score[s], 0)).join(' ')); }
  else if (what === 'campaign') for (const n of [1, 2, 3, 4]) for (let i = 1; i <= N; i++) { const r = sailCampaign({ n, seed: i, quits: process.argv.includes('--quits') }), by = {}; for (const v of r.log) { const b = by[v.water] ??= [0, 0]; b[0]++; if (v.how === 'home') b[1]++; } console.log(n, 'captains', r.boss ? 'beat Largo' : 'gave up', `after ${r.log.length} voyages, ${(r.T / 60).toFixed(0)} min.`, Object.entries(by).map(([w, [a, h]]) => `${w} ${h}/${a}`).join(', '), '| parts', r.ps.map((p) => p.built.length + '+' + p.hullLvl).join(' '), 'sunk', r.log.reduce((a, v) => a + v.sunk, 0)); }
  else for (const [water, lvl] of [['nursery', 0], ['chopwater', 1], ['crossing', 2], ['pan', 3], ['deep', 4]]) for (const n of [1, 2, 4]) { const all = Array.from({ length: N }, (_, i) => sailFleet({ n, water, seed: i + 1, hullLvl: lvl, greed: 3 })); console.log(water.padEnd(10), n, `home ${all.filter((x) => x.how === 'home').length}/${N}`, `${avg(all.map((x) => x.t)).toFixed(0)}s`, `planks ${avg(all.map((x) => x.planks || 0)).toFixed(0)}`, `sunk ${avg(all.map((x) => x.sunk)).toFixed(1)}`, `legs ${avg(all.map((x) => x.legs || 0)).toFixed(1)}`); }
}
