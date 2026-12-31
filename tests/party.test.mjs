import test from 'node:test'; import assert from 'node:assert/strict';
import { Battle, Fleet, digest, readOrders, packOrders, HELM, LEFT } from '../src/sim/match.js'; import { freeze, thaw } from '../src/net/snap.js'; import { rng } from '../src/sim/util.js';
import { sailBattle, sailFleet, sailCampaign } from '../tools/crews.mjs';

const wander = (n, seed) => { const r = rng(seed), st = Array.from({ length: n }, () => ({ s: 0 })); return () => st.map((q) => { if (r() < 0.02) q.s = HELM(r() * 2 - 1); return [q.s, packOrders({ side: r() < 0.5 ? 1 : -1, fire: r() < 0.03, brace: r() < 0.004, full: r() < 0.01, half: r() < 0.01, patch: r() < 0.01 })]; }); };
const KIT = [{ fit: { bow: 'needle', guns: 'kettleguns', keel: 'iron' } }, { fit: { bow: 'fogbell', guns: 'dough', keel: 'feather' } }, { fit: { guns: 'comb', keel: 'rocking' } }, { fit: {} }];
const games = { battle: () => new Battle({ water: 'crossing', seed: 5, crews: KIT }), fleet: () => new Fleet({ water: 'crossing', seed: 9, crews: KIT }) };

test('orders survive the trip', () => { const o = { steer: -0.5, side: -1, full: false, half: true, brace: true, fire: true, fireUp: false, patch: true, leave: false }; assert.deepEqual(readOrders(HELM(o.steer), packOrders(o)), o); assert.ok(readOrders(0, LEFT).leave); });
for (const [name, make] of Object.entries(games)) {
  test(`${name}: every computer sees the same fight, whichever ship it follows`, () => {
    const four = KIT.map((_, i) => { const m = make(); m.me = i; return m; }), next = wander(4, 3); let round = null;
    for (let i = 0; i < 9000; i++) {
      const raw = next(), o = raw.map((x) => readOrders(...x)); if (i === 5000) o[2].leave = true;
      for (const m of four) { m.world.me = m.world.players[m.me]; m.world.player = m.world.me; if (name === 'battle' && i === 6000) m.world.sinkShip(m.world.players[1]), m.world.sinkShip(m.world.players[3]); m.step(1 / 60, o); m.world.drain(); }
      if (i % 50 === 0) for (const m of four) assert.equal(digest(m), digest(four[0]), 'step ' + i); round = four[0].round;
    }
    assert.ok(name === 'fleet' || round > 1, 'a round was won');
  });
  test(`${name}: a frozen game carries on exactly`, () => {
    const a = make(), next = wander(4, 8); let b = null;
    for (let i = 0; i < 6000; i++) { const o = next().map((x) => readOrders(...x)); a.step(1 / 60, o); a.world.drain(); if (b) { b.step(1 / 60, o); b.world.drain(); assert.equal(digest(b), digest(a), 'step ' + i); } if (i % 700 === 650) b = thaw(JSON.parse(JSON.stringify(freeze(a)))); }
  });
}
test('a battle always ends, and someone wins it', () => { for (const n of [2, 3, 4]) for (const water of ['nursery', 'pan', 'deep']) { const r = sailBattle({ n, water, seed: n }); assert.ok(r.winner !== null && r.score[r.winner] === 3, `${n} in ${water}: ${r.score}`); } });
test('a battle nobody fights is settled by the storm', () => { const m = new Battle({ crews: [{}, {}], goal: 1 }); let t = 0; while (!m.done && t < 900) { m.step(1 / 30, []); m.world.drain(); t += 1 / 30; } assert.ok(m.done && t < 400, 't ' + t); });
test('when all but one leave, the battle ends', () => { const m = new Battle({ crews: [{}, {}] }); const bye = [null, { ...readOrders(0, 0), leave: true }]; m.step(1 / 60, bye); for (let i = 0; i < 900 && !m.done; i++) m.step(1 / 60, []); assert.ok(m.done); assert.equal(m.best(), 0); });
test('friends sail whole voyages, and the sunk come back', () => { let home = 0, saved = 0; for (let i = 0; i < 6; i++) { const r = sailFleet({ n: 2 + (i % 3), water: ['nursery', 'chopwater', 'crossing'][i % 3], seed: i + 1 }); assert.ok(r.how, 'finished'); home += r.how === 'home'; saved += r.rescued; if (r.how === 'home') assert.ok(r.planks > 0); } assert.ok(home >= 3, 'home ' + home); });
test('friends cannot hurt each other', () => { const m = new Fleet({ crews: [{}, {}] }), w = m.world, [a, b] = w.players; w.ships.splice(2); b.x = a.x + 20; b.z = a.z; for (let i = 0; i < 120; i++) { a.reload[1] = a.reload[-1] = 0; w.obey(a, { steer: 0, side: i % 2 ? 1 : -1, fire: true }); w.step(1 / 60); } assert.equal(b.hull, b.maxHull); assert.equal(b.sails, b.maxSails); });
// ---- the campaign with friends
import { newProfile, repair, planks, copyCaptain, newCrewCaptain } from '../src/sim/profile.js';
test('friends work their way through the waters, building as they go', () => { const r = sailCampaign({ n: 3, seed: 3, max: 5, quits: true }); assert.ok(r.ps[0].unlocked >= 3, 'waters ' + r.ps[0].unlocked); for (const p of r.ps) { assert.equal(p.unlocked, r.ps[0].unlocked); assert.equal(p.stats.voyages, r.log.length); assert.ok(p.built.length + p.hullLvl >= 3); assert.deepEqual(repair(JSON.parse(JSON.stringify(p))), JSON.parse(JSON.stringify(p)), 'saves cleanly'); } });
test('a voyage together carries on from the last choice, ship by ship', () => {
  const crews = [{ name: 'Ann' }, { name: 'Bo', hullLvl: 2 }], a = new Fleet({ water: 'pan', seed: 4, crews }), w = a.world; w.players[1].hull = 5; w.players[0].hull = 8; w.players[0].crew.hold.comb = 7; w.players[0].crew.parts.push('comb'); a.offer(); const p = newProfile(); p.unlocked = 5; p.voyage = a.profile.voyage; const v = repair(JSON.parse(JSON.stringify(p))).voyage;
  const b = new Fleet({ seed: 5, water: 'pan', crews: [crews[1], crews[0], { name: 'Cy' }], resume: v }), q = b.world.players; assert.equal(b.phase, 'choice'); assert.deepEqual(q.map((s) => s.hull), [5, 8, 10]); assert.equal(q[2].crew.hold.comb, 7); assert.equal(q[2].crew.hold, q[0].crew.hold); assert.deepEqual(q[1].crew.parts, ['comb']); b.step(1 / 60, []);
  p.voyage = { ...v, over: 'claimed' }; const c = new Fleet({ seed: 5, water: 'pan', crews, resume: repair(p).voyage }); assert.ok(c.profile.voyage.over); for (let i = 0; i < 600; i++) c.step(1 / 60, []); assert.equal(c.result.how, 'home'); assert.equal(c.result.hold.comb, 7); assert.ok(c.bossDown);
});
test('a captain for the campaign with friends is a separate one', () => { const solo = newProfile(); solo.stock = { snipe: 20 }; solo.taught.done = 1; solo.voyage = { route: 'nursery', water: 'nursery', leg: 0, hold: {} }; const c = copyCaptain(solo); c.stock.snipe = 1; c.hullPlanks[0] = 'comb'; assert.equal(planks(solo), 20); assert.equal(solo.hullPlanks[0], 'own'); assert.equal(c.voyage, null); assert.equal(newCrewCaptain(solo).taught.done, 1); assert.equal(planks(newCrewCaptain(solo)), 0); });
