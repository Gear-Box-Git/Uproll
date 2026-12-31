// The home island: rivals go round it, and nothing can sail through it.
import test from 'node:test'; import assert from 'node:assert/strict';
import { Voyage } from '../src/sim/voyage.js'; import { newProfile } from '../src/sim/profile.js'; import { RIVALS } from '../src/sim/data.js'; import { ground } from '../src/sim/land.js'; import { sail, ashore } from '../tools/ashore.mjs';
const DT = 1 / 60, KINDS = [...Object.keys(RIVALS), 'nocturne'];
/** The island dead ahead of a ship that wants to reach us on the far side of it. */
const beyond = (kind) => { const p = newProfile(); p.taught.done = 1; const v = new Voyage(p, 'nursery', { seed: 3 }), w = v.world; w.ships.splice(1); const s = w.spawn(kind, 0, 160, Math.PI); v.next = [s]; v.phase = 'fight'; v.light = { x: 0, z: 90, rise: 1 }; w.player.maxHull = w.player.hull = 1e6; w.player.sail = 0.5; s.def.flee = 0; return { v, w, s }; };

for (const kind of KINDS) test(`${kind}: sails round the island to reach us, without touching`, () => {
  const { v, w, s } = beyond(kind); let near = 1e9;
  for (let t = 0; t < 75; t += DT) { w.player.steer = 0; w.player.speed = 0; w.player.x = w.player.z = 0; v.light.x = 0; v.light.z = 90; v.step(DT); w.drain(); assert.equal(ashore(v.light, s), 0); near = Math.min(near, Math.hypot(s.x - w.player.x, s.z - w.player.z)); }
  assert.ok(near < 80, 'got to us: ' + near);
});
for (const kind of KINDS) test(`${kind}: a ship with nobody at the helm is stopped by the shore`, () => {
  for (let h = 0; h < 6.28; h += 0.4) { const { w, s } = beyond(kind), L = { x: 0, z: 0 }; s.x = -Math.sin(h) * 80; s.z = -Math.cos(h) * 80; s.heading = h; for (let t = 0; t < 15; t += DT) { s.steer = 0; w.move(s, DT); ground(L, s, DT); assert.ok(ashore(L, s) < 0.001); assert.ok(Number.isFinite(s.x + s.z + s.heading + s.speed)); } }
});
test('the island pushes prizes and wrecks aside as it moves, even from its very middle', () => { for (const state of ['crippled', 'claimed', 'sunk']) { const { v, w, s } = beyond('kettle'); s.state = state; s.x = v.light.x; s.z = v.light.z + 2; s.heading = 0; v.step(DT); w.drain(); assert.ok(ashore(v.light, s) < 0.001, state); } });
test('fights beside the island stay off it, in every water', () => { for (const [water, leg] of [['nursery', 0], ['chopwater', 2], ['crossing', 1], ['pan', 2], ['deep', 2], ['deep', 3]]) for (const seed of [1, 2, 3]) { const r = sail(water, leg, seed, true, 60); assert.ok(r.deep < 0.001, `${water} ${leg}: ${r.deep}`); } });
