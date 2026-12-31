// One trip out from the harbour: ship after ship, with the light on one side
// and the next rival on the other.
import { World } from './world.js';
import { WATERINFO, WATER_ORDER, legBonus } from './data.js';
import { maxHull, mendHome } from './profile.js';
import { angDiff, dist2d, forward, clamp } from './util.js';
import { ground } from './land.js';

const HOME_AT = 50, ENGAGE_AT = 88, SIGHT = 205;

export class Voyage {
  constructor(profile, water, { seed = (Math.random() * 1e9) | 0, resume = null, crews = null } = {}) {
    this.profile = profile; this.open = water === 'open'; this.route = water;
    this.leg = resume ? resume.leg : 0; this.seed = seed;
    this.water = this.open ? (resume?.water || 'nursery') : water;
    const w = this.world = new World(this.water, seed, { captains: crews?.length || 1 }); this.crowd = 1;
    w.fit = { ...profile.fit }; const p = w.player; p.maxHull = p.hull = maxHull(profile); if (crews) this.muster(crews);
    w.sting = this.open && this.leg ? 1.3 : { nursery: 0.9, chopwater: 1.15, crossing: 1.3, pan: 1.25, deep: 1.5 }[this.water]; w.tutor = !profile.taught.done && water === 'nursery' && this.leg === 0;
    this.phase = 'out'; this.t = 0; this.light = { x: 62, z: -46, rise: 1 }; this.next = []; this.bossDown = false; this.far = 0; this.done = false; this.first = true;
    if (resume) { p.hull = clamp(resume.hull, 1, p.maxHull); p.sails = resume.sails; p.guns = resume.guns; w.hold = { ...resume.hold }; w.parts = [...resume.parts]; for (let i = 0; i < Math.floor(p.maxHull - p.hull); i++) p.holes.push({ a: (i * 5.3) % 14 - 7, s: i % 2 ? 1 : -1 });
      // Left on the last page: the ending is still owed.
      if (resume.over) { this.phase = 'over'; this.bossDown = true; this.bossClaimed = resume.over === 'claimed'; } else this.offer();
    }
    else { this.meet(0, 118, 0.1); this.phase = 'out'; }
  }
  save() { const w = this.world, p = w.player; return { route: this.route, water: this.water, leg: this.leg, hull: p.hull, sails: p.sails, guns: p.guns, hold: { ...w.hold }, parts: [...w.parts] }; }

  /** Which ships wait on a leg. Every fourth leg is a captain. */
  plan(leg) {
    const wi = WATERINFO[this.water], r = this.world.r, i = leg % 4; const lap = Math.floor(leg / 4);
    let kinds, captain = false;
    if (this.open) {
      const pool = [['snipe'], ['kettle'], ['comb', 'comb'], ['hush'], ['bakery', 'snipe'], ['snipe', 'snipe'], ['kettle', 'snipe']];
      if (i === 3) { captain = true; kinds = [r.pick(['snipe', 'kettle', 'hush', 'bakery', 'comb'])]; if (kinds[0] === 'comb') kinds.push('comb'); } else kinds = pool[Math.min(pool.length - 1, Math.floor(r() * (3 + leg)))];
    } else if (i === 3) {
      captain = true; let c = wi.captains[0]; if (wi.captains.length > 1) c = wi.captains.find((k) => !this.profile.beaten[k]) || r.pick(wi.captains);
      kinds = c === 'comb' ? ['comb', 'comb'] : [c];
    } else kinds = lap === 0 ? wi.legs[i] : r.pick(wi.legs);
    if (this.crowd > 2 && !captain && kinds.length < 3) kinds = [...kinds, 'snipe']; // three or more friends: someone else for them to shoot at
    return { kinds, captain, tough: (1 + lap * 0.25) * (1 + (this.profile.tide || 0) * 0.12) };
  }
  meet(leg, dist, bearing, hold = false) {
    const w = this.world, p = w.player, pl = this.plan(leg); w.leg = leg; this.next = [];
    const a = p.heading + bearing; pl.kinds.forEach((k, i) => {
      const s = w.spawn(k, p.x + Math.sin(a) * dist + i * 22, p.z + Math.cos(a) * dist + i * 12, a + Math.PI * 0.72, { captain: pl.captain, leg: Math.min(leg, 6), tough: pl.tough, crowd: this.crowd });
      if (pl.kinds.length > 1 && k === 'snipe') { s.def.dmg *= 0.7; s.maxHull = s.hull *= 0.85; s.maxSails = s.sails *= 0.85; s.maxGuns = s.guns *= 0.85; } // two at once hit softer
      if (pl.kinds.length > 1 && k === 'comb') s.name = i ? 'Coarse' : 'Fine';
      s.ai.hold = hold; this.next.push(s);
    });
    this.captain = pl.captain; return this.next;
  }
  prizeAhead() { return Math.round(this.next.reduce((n, s) => n + s.def.planks, 0) * legBonus(this.leg + 1)); }

  /** Put the light on one side and the next ship on the other. */
  offer() {
    const w = this.world, p = w.player; this.phase = 'choice'; w.travel = 1; this.t = 0; w.gentle = 1;
    let rel = angDiff(p.heading, Math.atan2(this.light.x - p.x, this.light.z - p.z)); const side = rel >= 0 ? 1 : -1;
    this.side = side; const b = p.heading + side * 0.58;
    this.light = { x: p.x + Math.sin(b) * SIGHT, z: p.z + Math.cos(b) * SIGHT, rise: 0 };
    this.meet(this.leg + 1, SIGHT, -side * 0.58, true); w.leg = this.leg;
    w.emit('choice', { keep: w.holdTotal(), ahead: this.prizeAhead(), ships: this.next, side });
    this.profile.voyage = this.save();
  }

  step(dt) {
    const w = this.world, p = w.player; this.t += dt;
    this.light.rise = Math.min(1, this.light.rise + dt / 2.5);
    w.shore = this.light; w.step(dt); w.player = p; const up = w.players.filter((q) => q.state === 'fight'), nigh = (s) => dist2d(s, w.nearest(s)); // with friends, p is the flagship
    const lx = this.light.x - p.x, lz = this.light.z - p.z, ld = Math.hypot(lx, lz) || 1;
    if (this.phase === 'out' || this.phase === 'fight') {
      const k = ld > SIGHT ? SIGHT / ld : 1; this.light.x = p.x + lx * k; this.light.z = p.z + lz * k;
      // The first ship can't be lost: it keeps in sight and its clock starts when you meet.
      if (this.phase === 'out') { this.keepInSight(); for (const s of this.next) s.age = 0; }
      // The harbour stays open all through a fight, once you have something to bring.
      // ...but only for a captain who means it: pointed at the light, with cause to go.
      const bound = ld < HOME_AT + 25 && !w.hauling && (w.holdTotal() > 0 || p.hull < p.maxHull * 0.5) && Math.abs(angDiff(p.heading, Math.atan2(lx, lz))) < 0.6;
      this.bound = bound ? (this.bound || 0) + dt : 0; // Mid-fight it takes a longer, steadier run, so nobody goes home by accident.
      const need = !w.rivals().some((s) => dist2d(s, p) < 90) ? 1.2 : p.hull < p.maxHull * 0.5 ? 4 : 7;
      if (ld < HOME_AT + 5 && this.bound > need) { this.tally(); return this.phase === 'over' ? undefined : this.finish('home'); }
      if (ld < HOME_AT) { const q = HOME_AT / ld; this.light.x = p.x + lx * q; this.light.z = p.z + lz * q; }
    } else if (this.phase === 'choice') {
      if (ld < HOME_AT) return this.finish('home');
      const near = Math.min(...this.next.map(nigh));
      w.travel = lerpTo(w.travel, near < 110 || ld < 75 ? 1.1 : 1.9, dt * 1.5);
      this.keepInSight();
      const kd = ld > SIGHT + 10 ? (SIGHT + 10) / ld : 1; this.light.x = p.x + lx * kd; this.light.z = p.z + lz * kd;
      if (near < ENGAGE_AT) this.engage();
    }
    if (this.phase === 'out' && this.next.some((s) => nigh(s) < 90)) { this.phase = 'fight'; this.t = 0; w.emit('engage', { ships: this.next, captain: this.captain }); }
    if (this.phase === 'fight') {
      w.travel = lerpTo(w.travel, 1, dt * 2);
      const live = w.live();
      for (const s of live) {
        const d = nigh(s);
        s.farT = d > (s.state === 'crippled' ? (w.rivals().length ? 1e9 : 150) : s.ai.run ? 125 : 165) ? (s.farT || 0) + dt : 0;
        // A chase that goes nowhere ends: a runner left unhit for 40 seconds is away.
        s.runT = s.ai.run && d > 50 && w.t - (s.hurtT ?? -99) > 1 ? (s.runT || 0) + dt : 0;
        if (s.farT > 3 || s.runT > 40) { s.state = 'gone'; w.emit('escaped', { ship: s, was: s.sails <= 0 && s.guns <= 0 }); }
      }
      // Hauling is noisy. Out in richer water it can bring company.
      if (w.hauling && this.leg >= 1 && !this.noise && !w.hauling.ship.def.boss && w.hauling.t > 0.6) { this.noise = true; if (w.r() < 0.3) { const a = p.heading + Math.PI * w.r.range(0.7, 1.3); const s = w.spawn('snipe', p.x + Math.sin(a) * 120, p.z + Math.cos(a) * 120, a + Math.PI, { leg: this.leg, crowd: this.crowd }); s.reload[1] = s.reload[-1] = 1.5; w.emit('intruder', { ship: s }); } }
      if (!w.live().length && !w.hauling && p.state === 'fight') {
        // Wait while there are planks close enough to scoop. A boss has no choice to follow, so she waits less.
        const wait = !w.floats.some((f) => nigh(f) < 90) ? 1.6 : this.next.some((s) => s.def.boss) ? 9 : 20;
        this.calm = (this.calm || 0) + dt; if (this.calm > wait) { this.calm = 0; this.closeFight(); }
      } else this.calm = 0;
    }
    // Last, once the island and every ship have moved. The leader never gets this close: the harbour takes them in first.
    for (const s of w.ships) if (s !== p && s.state !== 'gone') ground(this.light, s, dt);
    // Once she's going down there is no going back to the last choice.
    if (!up.length) this.profile.voyage = null;
    if (!up.length && w.players.every((q) => q.stateT > 3.6) && !this.done) this.finish('lost');
  }
  keepInSight() {
    const p = this.world.player, far = SIGHT + 10;
    for (const s of this.next) { const d = dist2d(s, p); if (d > far) { const k = far / d; s.x = p.x + (s.x - p.x) * k; s.z = p.z + (s.z - p.z) * k; } }
  }
  engage() {
    const w = this.world; this.tallied = false; this.phase = 'fight'; this.t = 0; this.leg++; w.leg = this.leg; this.noise = false; this.first = false;
    for (const s of this.next) { s.ai.hold = false; s.ai.tan = 0; s.age = 0; s.reload[1] = s.reload[-1] = 2.5 + w.r() * 2; }
    this.profile.stats.best = Math.max(this.profile.stats.best, this.leg + 1);
    w.emit('engage', { ships: this.next, captain: this.captain });
  }
  /** Write a beaten captain into the log, once, however the fight ended. */
  tally() {
    if (this.tallied || this.phase !== 'fight') return; this.tallied = true;
    const w = this.world, prof = this.profile, beat = this.next.filter((s) => s.state === 'claimed' || s.hull <= 0 || (s.sails <= 0 && s.guns <= 0 && (s.gotPlanks || 0) > 0));
    if (this.captain && beat.length === this.next.length) {
      const boss = this.next.find((s) => s.def.boss);
      if (boss) { prof.boss++; this.bossDown = true; this.bossClaimed ||= boss.state === 'claimed'; if (w.player.state === 'fight') { this.phase = 'over'; this.t = 0; prof.voyage = { ...this.save(), over: this.bossClaimed ? 'claimed' : 'sunk' }; } w.emit('bossDown', { ship: boss, claimed: this.bossClaimed }); }
      else {
        const kind = this.next[0].kind, first = !prof.beaten[kind]; prof.beaten[kind] = (prof.beaten[kind] || 0) + 1;
        const at = WATER_ORDER.indexOf(this.water); let opened = null;
        if (!this.open && at + 1 >= prof.unlocked && at < 4) { prof.unlocked = at + 2; opened = WATER_ORDER[at + 1]; }
        w.emit('captainDown', { kind, first, opened });
      }
    }
  }
  closeFight() {
    const w = this.world; this.tally(); if (this.phase === 'over') return;
    if (this.open) { const o = WATER_ORDER.filter((k) => k !== this.water); this.water = w.r.pick(o); w.sea.set(this.water); w.sting = 1.3; w.emit('water', { water: this.water }); }
    this.offer();
  }
  finish(how) {
    if (this.done) return; this.tally(); this.done = how; const w = this.world, prof = this.profile; prof.voyage = null; prof.stats.voyages++;
    this.result = { how, planks: how === 'home' ? w.holdTotal() : 0, lost: how === 'lost' ? w.holdTotal() : 0, hold: { ...w.hold }, parts: [...new Set(w.parts)], legs: this.leg + 1 };
    if (how === 'home') {
      for (const k in w.hold) prof.stock[k] = (prof.stock[k] || 0) + w.hold[k]; prof.stats.planks += this.result.planks;
      this.result.newParts = this.result.parts.filter((k) => !prof.won.includes(k)); for (const k of this.result.newParts) prof.won.push(k);
    } else prof.stats.lost++;
    mendHome(prof, w.player, how === 'lost');
    w.emit('voyageOver', { how });
  }
}
const lerpTo = (a, b, k) => a + (b - a) * Math.min(1, k);
