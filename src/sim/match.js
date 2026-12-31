// The two games friends can play together. Both are plain rules, stepped with one
// set of orders per captain, so every computer that is given the same orders sees
// exactly the same fight.
import { World } from './world.js'; import { Voyage } from './voyage.js'; import { newProfile, maxHull } from './profile.js';
import { SEATS, DUEL_PLANKS, PARTS, SLOTS, WATER_ORDER } from './data.js';
import { clamp, dist2d, forward, portDir } from './util.js';

export const MAX_CAPTAINS = SEATS.length;

// ---- orders, as two small numbers: the helm (-100 to 100) and a set of flags
const FLAGS = ['full', 'half', 'brace', 'fire', 'fireUp', 'patch'], STARBOARD = 64, LEAVE = 128;
export const packOrders = (o) => FLAGS.reduce((n, k, i) => n | (o[k] ? 1 << i : 0), o.side < 0 ? STARBOARD : 0);
export const HELM = (steer) => Math.round(clamp(steer || 0, -1, 1) * 100);
export const LEFT = LEAVE;
export function readOrders(helm, bits) { const o = { steer: clamp(helm / 100, -1, 1), side: bits & STARBOARD ? -1 : 1, leave: !!(bits & LEAVE) }; FLAGS.forEach((k, i) => { o[k] = !!(bits & (1 << i)); }); return o; }

/** Only real parts, each in its own place. What a friend sends us is never trusted. */
export const cleanFit = (fit) => Object.fromEntries(SLOTS.map((s) => [s, PARTS[fit?.[s]]?.slot === s ? fit[s] : null]));

function obeyAll(w, orders) {
  w.players.forEach((p, i) => {
    const o = orders[i]; if (!o || p.left) return;
    if (o.leave) { p.left = true; p.state = 'gone'; p.stateT = 9; w.as(p, () => { w.endClaim('cut'); w.emit('left', { ship: p }); }); return; }
    if (p.state === 'fight') w.obey(p, o);
  });
}

const ROUND_END = 2.2, VICTORY = 5, STORM_AT = 150, LEAK = 0.12;
/** Captain against captain, last one afloat takes the round. crews: [{ fit }]. */
export class Battle {
  constructor({ water = 'nursery', seed = 1, crews, goal = 3 }) {
    this.kind = 'battle'; this.water = WATER_ORDER.includes(water) ? water : 'nursery'; this.seed = seed; this.crews = crews.map((c) => ({ fit: cleanFit(c.fit), name: c.name || 'Captain' })); this.goal = goal;
    this.score = crews.map(() => 0); this.gone = crews.map(() => false); this.round = 0; this.next = []; this.light = { x: 0, z: 5000, rise: 0 }; this.done = false; this.startRound();
  }
  get leg() { return Math.min(2, this.round - 1); }
  startRound() {
    this.round++; this.phase = 'fight'; this.t = 0; this.quietT = 0; this.winner = null; this.storm = false;
    const n = this.crews.length, w = this.world = new World(this.water, this.seed + this.round * 7919, { captains: n, duel: true }), R = 48 + n * 4;
    // In a ring, bows towards the middle and a little to one side, so they pass broadside to broadside.
    w.players.forEach((p, i) => { const a = ((i + (this.round % n)) / n) * Math.PI * 2; p.x = Math.sin(a) * R; p.z = Math.cos(a) * R; p.heading = a + Math.PI + w.r.pick([-1, 1]) * w.r.range(0.25, 0.6); p.name = this.crews[i].name; p.crew.fit = { ...this.crews[i].fit }; p.crew.hold = { own: DUEL_PLANKS }; p.reload[1] = p.reload[-1] = 4; if (this.gone[i]) { p.left = true; p.state = 'gone'; p.stateT = 9; } });
    w.emit('round', { n: this.round });
  }
  step(dt, orders = []) {
    const w = this.world; this.t += dt; obeyAll(w, orders); w.players.forEach((p, i) => { if (p.left) this.gone[i] = true; }); w.step(dt);
    const up = w.players.filter((p) => p.state === 'fight');
    if (this.phase === 'fight') {
      // Nobody can sail away for ever: after a while the storm opens everyone's seams.
      if (this.t > STORM_AT && up.length > 1) { if (!this.storm) { this.storm = true; w.emit('storm'); } for (const p of up) if (w.players.filter((q) => q.state === 'fight').length > 1) { p.hull = Math.max(0, p.hull - LEAK * dt * (1 + (this.t - STORM_AT) / 60)); if (p.hull <= 0) w.sinkShip(p); } }
      this.quietT = up.length < 2 ? this.quietT + dt : 0; if (this.quietT < ROUND_END) return;
      const win = up[0]; this.winner = win ? win.crew.seat : null; if (win) this.score[this.winner]++;
      this.phase = 'won'; this.t = 0; w.emit('roundWon', { seat: this.winner, ship: win });
    } else if (this.phase === 'won' && this.t > VICTORY) {
      if (this.score.some((s) => s >= this.goal) || this.gone.filter((g) => !g).length < 2) { this.phase = 'over'; this.done = true; this.t = 0; w.emit('battleOver', { seat: this.best() }); } else this.startRound();
    }
  }
  /** Who is ahead. Someone who left can't win. */
  best() { let b = null; this.score.forEach((s, i) => { if (!this.gone[i] && (b === null || s > this.score[b])) b = i; }); return b; }
}

const CROWD = 0.6, AFTER_BOSS = 9;
/**
 * A voyage of the campaign with friends. The host's ship leads: where it goes, the voyage goes. Everyone shares one hold,
 * and a captain who is sunk is fished out when the fight is won. The log it keeps is a stand-in: each player's own
 * captain is written up from the events. resume: a voyage saved at a choice. easy: gentle seas. learn: a first voyage.
 */
export class Fleet extends Voyage {
  constructor({ water = 'nursery', seed = 1, crews, tide = 0, beaten = {}, resume = null, easy = false, learn = false }) {
    const chart = newProfile(); chart.taught.done = learn ? 0 : 1; chart.unlocked = WATER_ORDER.length; chart.tide = tide; chart.beaten = { ...beaten };
    super(chart, water, { seed, crews, resume }); this.kind = 'fleet'; this.easy = !!easy; if (resume) this.comeBack(resume);
  }
  muster(crews) {
    const w = this.world, lead = w.players[0]; this.crowd = 1 + CROWD * (crews.length - 1);
    w.players.forEach((p, i) => {
      const c = crews[i], side = i % 2 ? 1 : -1, row = Math.ceil(i / 2), out = portDir(lead.heading), fwd = forward(lead.heading);
      p.x = i ? out.x * side * row * 34 - fwd.x * row * 8 : 0; p.z = i ? out.z * side * row * 34 - fwd.z * row * 8 : 0;
      p.name = c.name || 'Captain'; p.crew.fit = cleanFit(c.fit); p.maxHull = p.hull = maxHull({ hullLvl: clamp(Math.floor(c.hullLvl) || 0, 0, 6) }); p.crew.hold = lead.crew.hold; p.crew.parts = lead.crew.parts;
    });
  }
  save() { return { ...super.save(), mates: this.world.players.map((p) => ({ name: p.name, hull: p.hull, sails: p.sails, guns: p.guns })) }; }
  /** Everyone who was there finds their ship as it was. The hold is one hold again. */
  comeBack(v) {
    const ps = this.world.players, lead = ps[0], left = [...(v.mates || [])];
    for (const p of ps) {
      p.crew.hold = lead.crew.hold; p.crew.parts = lead.crew.parts; const at = left.findIndex((m) => m.name === p.name), m = at < 0 ? { hull: p.maxHull, sails: p.maxSails, guns: p.maxGuns } : left.splice(at, 1)[0];
      p.hull = clamp(m.hull, 1, p.maxHull); p.sails = Math.min(m.sails, p.maxSails); p.guns = Math.min(m.guns, p.maxGuns); p.holes = Array.from({ length: Math.floor(p.maxHull - p.hull) }, (_, i) => ({ a: (i * 5.3) % 14 - 7, s: i % 2 ? 1 : -1 }));
    }
    this.profile.voyage = v.over ? v : this.save(); // the ending is still owed
  }
  step(dt, orders = []) {
    const w = this.world; if (this.phase === 'choice') w.tutor = false; w.gentle = (this.easy ? 0.5 : 1) * (w.tutor ? 0.55 : 1); obeyAll(w, orders); w.player = this.flagship(); super.step(dt);
    if (this.phase === 'over' && this.t > AFTER_BOSS && !this.done) { w.player = this.flagship(); this.finish('home'); } w.player = w.me;
  }
  flagship() { const w = this.world; return w.players.find((p) => p.state === 'fight') || w.players[0]; }
  /** Between fights, whoever went down comes back alongside the flagship. */
  offer() {
    const w = this.world, f = w.player, out = portDir(f.heading); super.offer();
    w.players.forEach((p, i) => {
      if (p.state === 'fight' || p.left) return; const side = i % 2 ? 1 : -1, n = Math.ceil(i / 2) || 1;
      Object.assign(p, { state: 'fight', stateT: 0, sink: 0, x: f.x + out.x * side * n * 30, z: f.z + out.z * side * n * 30, heading: f.heading, speed: 4, yaw: 0, sail: 1, hull: p.maxHull / 2, sails: p.maxSails / 2, guns: p.maxGuns / 2, brace: 0, gum: 0, holes: p.holes.slice(0, 3) }); p.reload[1] = p.reload[-1] = 2; p.crew.claim = p.crew.charge = null;
      w.emit('rescued', { ship: p });
    });
  }
}

// ---- staying in step
/** A short summary of the state of play. Two computers in step always agree on it. */
export function digest(m) {
  const w = m.world, q = (n) => Math.round(n * 1000); let h = w.r.save() | 0; const add = (n) => { h = Math.imul(h ^ (n | 0), 16777619) ^ (h >>> 13); };
  add(q(w.t)); add(w.balls.length); add(w.nextId); for (const s of w.ships) { add(s.id); add(q(s.x)); add(q(s.z)); add(q(s.heading)); add(q(s.hull)); add(q(s.sails)); add(q(s.guns)); add(s.state.length); } return h | 0;
}
export const nearestCaptain = (w, me) => w.players.filter((p) => p.state === 'fight').sort((a, b) => dist2d(a, me) - dist2d(b, me))[0] || me;
