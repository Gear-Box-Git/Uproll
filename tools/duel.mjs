// Fight every rival many times and print how long it takes and what it costs.
import { World } from '../src/sim/world.js'; import { bot } from './bot.mjs';
const N = +(process.argv[2] || 40);
const rows = [['nursery', ['snipe'], 0, {}], ['chopwater', ['snipe'], 0, {}], ['chopwater', ['kettle'], 1, {}], ['crossing', ['comb', 'comb'], 1, {}], ['pan', ['hush'], 0, {}], ['pan', ['bakery', 'snipe'], 1, {}], ['nursery', ['snipe'], 3, { captain: true }], ['chopwater', ['kettle'], 3, { captain: true }], ['crossing', ['comb', 'comb'], 3, { captain: true }], ['pan', ['hush'], 3, { captain: true }], ['pan', ['bakery'], 3, { captain: true }], ['deep', ['nocturne'], 0, {}]];
for (const skill of [0.45, 0.85]) for (const goal of ['sink', 'claim']) for (const [water, kinds, leg, o] of rows) {
  let T = 0, dmg = 0, win = 0, fled = 0, lost = 0, pl = 0, hits = 0, balls = 0;
  for (let i = 0; i < N; i++) {
    const w = new World(water, i * 7 + 1); w.leg = leg; w.player.maxHull = w.player.hull = 10 + (water === 'nursery' ? 0 : water === 'deep' ? 7 : 3);
    kinds.forEach((k, j) => w.spawn(k, (j - 0.5) * 30, 85, Math.PI, { leg, ...o })); const st = {}; const dt = 1 / 30; let t = 0;
    for (; t < 400; t += dt) { bot(w, dt, st, { goal, skill }); w.step(dt); for (const e of w.drain()) { if (e.type === 'fire' && e.ship === w.player) balls += e.n; if (e.type === 'hit' && e.ship !== w.player) hits++; } if (w.player.state !== 'fight' || !w.live().length) break; if (w.live().every((s) => Math.hypot(s.x - w.player.x, s.z - w.player.z) > 170)) { fled++; break; } }
    if (w.player.state !== 'fight') lost++; else win++; T += t; dmg += w.player.maxHull - w.player.hull; pl += w.holdTotal();
  }
  console.log(`${skill} ${goal.padEnd(5)} ${water.padEnd(9)} ${(o.captain ? '*' : '') + kinds.join('+')}`.padEnd(42), `T ${(T / N).toFixed(0)}s  hullLost ${(dmg / N).toFixed(1)}  lost ${lost}/${N} fled ${fled} planks ${(pl / N).toFixed(0)} acc ${(hits / balls).toFixed(2)}`);
}
