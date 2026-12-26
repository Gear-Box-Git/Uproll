// Measures the back-and-forth of a fight with a human-like captain.
// node tools/dance.mjs [fights] [skill] [sink|claim]
import { World } from '../src/sim/world.js'; import { human } from './bot.mjs'; import { angDiff, dist2d } from '../src/sim/util.js';
const N = +(process.argv[2] || 30), skill = +(process.argv[3] || 0.45), goals = process.argv[4] ? [process.argv[4]] : ['sink', 'claim'];
const rows = [['nursery', ['snipe'], 0, 0.9], ['chopwater', ['kettle'], 1, 1.15], ['crossing', ['comb', 'comb'], 1, 1.3], ['crossing', ['snipe', 'snipe'], 2, 1.3], ['pan', ['hush'], 0, 1.45], ['pan', ['bakery', 'snipe'], 1, 1.45], ['nursery', ['snipe'], 3, 0.9, 1], ['chopwater', ['kettle'], 3, 1.15, 1], ['crossing', ['comb', 'comb'], 3, 1.3, 1], ['pan', ['hush'], 3, 1.45, 1], ['pan', ['bakery'], 3, 1.45, 1], ['deep', ['nocturne'], 3, 1.35]];
const hull = { nursery: 10, chopwater: 11.5, crossing: 13, pan: 14.5, deep: 16 }, pc = (v) => (v * 100).toFixed(0).padStart(3) + '%';
for (const goal of goals) for (const [water, kinds, leg, sting, captain] of rows) {
  const M = { T: 0, crip: 0, nc: 0, fight: 0, arc: 0, ready: 0, close: 0, fore: 0, far: 0, bump: 0, gap: [], alt: 0, shots: 0, lost: 0, fled: 0, hurt: 0, foe: 0, stuck: 0, hits: 0, balls: 0, early: 0 };
  for (let i = 0; i < N; i++) {
    const w = new World(water, i * 7 + 1), p = w.player, st = {}, dt = 1 / 30; w.seed = i; w.leg = leg; w.sting = sting; p.maxHull = p.hull = hull[water]; w.setSail(true);
    kinds.forEach((k, j) => w.spawn(k, (j - 0.5) * 30, 88, Math.PI * 0.72, { leg, captain: !!captain })); let t = 0, last = -1, lastS = 0;
    for (; t < 420; t += dt) {
      human(w, dt, st, { goal, skill }); w.step(dt); const L = w.rivals(), s = L.sort((a, b) => dist2d(a, p) - dist2d(b, p))[0];
      if (s) { M.fight += dt; const d = dist2d(s, p), a = Math.abs(angDiff(p.heading, Math.atan2(s.x - p.x, s.z - p.z))); const A = [1, -1].filter((k) => w.target(p, k)); if (A.length) M.arc += dt; if (A.some((k) => p.reload[k] <= 0)) M.ready += dt; if (d < 15) M.close += dt; if (d > 80) M.far += dt; if (a < 0.6 || a > 2.54) M.fore += dt; }
      for (const e of w.drain()) { if (e.type === 'bump') M.bump++; if (e.type === 'crippled') { M.crip += t; M.nc++; } if (e.type === 'fire') { if (e.ship === p) { M.shots++; M.balls += e.n; if (last >= 0) { M.gap.push(t - last); if (lastS !== e.side) M.alt++; } last = t; lastS = e.side; } else M.foe++; } if (e.type === 'hit' && e.ship !== p) M.hits++; }
      if (p.state !== 'fight' || !w.live().length) break; if (w.live().every((q) => dist2d(q, p) > 165)) { M.fled++; break; }
    }
    if (t >= 420) M.stuck++; if (p.state !== 'fight') M.lost++; M.T += t; M.hurt += (p.maxHull - p.hull) / p.maxHull;
  }
  const g = M.gap.sort((a, b) => a - b), q = (u) => (g[Math.floor(g.length * u)] || 0).toFixed(1);
  console.log(`${goal.padEnd(5)} ${(water.slice(0, 5) + ' ' + (captain ? '*' : '') + kinds.join('+')).padEnd(19)} T${(M.T / N).toFixed(0).padStart(4)} crip${(M.crip / (M.nc || 1)).toFixed(0).padStart(4)} arc${pc(M.arc / M.fight)} loaded${pc(M.ready / M.fight)} fore/aft${pc(M.fore / M.fight)} <15${pc(M.close / M.fight)} >80${pc(M.far / M.fight)} bumps ${(M.bump / N).toFixed(1)} gap ${q(0.5)}/${q(0.9)} alt${pc(M.alt / (g.length || 1))} hits${pc(M.hits / M.balls)} foe/min ${(M.foe / M.fight * 60).toFixed(1)} hull-${pc(M.hurt / N)} lost ${M.lost} fled ${M.fled} stuck ${M.stuck}`);
}
