// The fight simulation: ships, shot, planks and ropes. Runs without a screen,
// so the balance tests in tools/ can sail hundreds of fights in seconds.
import { clamp, lerp, damp, smooth, angDiff, dist2d, rng, forward, portDir, DEG } from './util.js';
import { Sea } from './waves.js';
import { PLAYER, DUELLIST, LEASH, RIVALS, CAPTAINS, BOSS, LEVEL, ROLL_MAX, SHOT, BIGSHOT, zoneOf, RANGE, ARC, BRACE_TIME, BRACE_REST, BRACE_TAKES, PERFECT, PATCH_COST, PATCH_REST, CLAIM_TIME } from './data.js';
import { think } from './ai.js';

let nextId = 1;

export function makeShip(def, x, z, heading, extra = {}) {
  return {
    id: nextId++, def, kind: def.kind, name: def.name, x, z, heading, speed: 0, yaw: 0, sail: 1, steer: 0,
    roll: 0, waveRoll: 0, leanNow: 0, pitch: 0, sails: def.sails, guns: def.gunHp, hull: def.hull,
    maxSails: def.sails, maxGuns: def.gunHp, maxHull: def.hull,
    reload: { 1: 0, '-1': 0 }, brace: 0, braceRest: 0, braceAge: 9, stun: 0, stunRest: 0, pin: 0, gum: 0, wild: 0,
    tell: null, state: 'fight', stateT: 0, age: 0, reveal: def.fog ? 0 : 1, sink: 0, holes: [], ai: {}, ...extra,
  };
}

/** What belongs to one captain rather than to the sea. A ship with a crew has a person at the wheel. */
const newCrew = (seat) => ({ seat, fit: { bow: null, guns: null, keel: null }, hold: {}, parts: [], claim: null, charge: null, bell: 0, spin: 0, ran: 9, course: undefined, lookSide: 1 });

/**
 * `player` is the captain whose turn it is, and `fit`, `hold`, `claim` and the rest are that captain's.
 * Alone, that is always you. With friends, step() works through the captains one at a time, then hands
 * `player` back to `me`, the one this screen follows. `me` is the only thing that differs between
 * two computers playing together, so the rules must never read it.
 */
export class World {
  constructor(water = 'nursery', seed = 1, { captains = 1, duel = false } = {}) {
    this.sea = new Sea(water); this.r = rng(seed); this.t = 0; this.nextId = 1; this.duel = duel;
    this.balls = []; this.floats = []; this.crates = []; this.ships = []; this.events = []; this.players = [];
    for (let i = 0; i < captains; i++) { const p = makeShip(duel ? DUELLIST : PLAYER, 0, 0, 0, { id: this.nextId++, crew: newCrew(i) }); p.speed = 6; this.players.push(p); this.ships.push(p); }
    this.player = this.me = this.players[0]; this.mid = { x: 0, z: 0 };
    this.tutor = false; this.travel = 1; this.leg = 0; this.gentle = 1;
  }
  /** Whatever any captain is hauling. */
  get hauling() { return this.players.find((p) => p.crew.claim)?.crew.claim || null; }
  /** Do something as one captain. */
  as(ship, fn) { const was = this.player; this.player = ship; try { return fn(); } finally { this.player = was; } }
  /** The captain nearest a ship, afloat if anyone is. Rivals sail against this one. */
  nearest(s) { let best = null, bd = Infinity; for (const p of this.players) { const d = dist2d(s, p) + (p.state === 'fight' ? 0 : 1e6); if (d < bd) { bd = d; best = p; } } return best; }
  emit(type, data = {}) { this.events.push({ type, t: this.t, by: this.player, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }

  spawn(kind, x, z, heading, { captain = false, leg = 0, tough = 1, crowd = 1 } = {}) {
    const base = kind === 'nocturne' ? BOSS : RIVALS[kind];
    let def = { ...base };
    if (captain && !def.boss) {
      const c = CAPTAINS[kind], m = kind === 'comb' ? 1.05 : kind === 'hush' ? 1.15 : 1.35;
      def = { ...def, name: c.name, shipName: c.ship, captain: true, part: c.part, hull: def.hull * m, sails: def.sails * m, gunHp: def.gunHp * m, reload: def.reload * 0.88, planks: Math.round(def.planks * 1.5), flee: 0, len: def.len * 1.12, beam: def.beam * 1.12 };
      if (kind === 'bakery') { def.guns = 3; def.dmg = 0.5; def.reload = 8.5; }
      if (kind === 'snipe') def.lean = 0.75;
    }
    const k = tough * (1 + 0.1 * leg);
    def.hull *= k * crowd; def.sails *= k * crowd; def.gunHp *= k * crowd; def.dmg *= (1 + 0.14 * leg) * (1 + (tough - 1) * 0.7) * (this.sting || 1) * (1 + (crowd - 1) * 0.08);
    const s = makeShip(def, x, z, heading, { id: this.nextId++ });
    s.speed = def.speed * 0.8; s.captain = !!def.captain; s.tough = tough;
    s.reload[1] = s.reload[-1] = 3 + this.r() * 2;
    this.ships.push(s); this.emit('spawn', { ship: s });
    return s;
  }
  /** Friends are no one's target. In a duel every other captain is. */
  foe(s) { return s !== this.player && (!s.crew || this.duel); }
  rivals() { return this.ships.filter((s) => s.state === 'fight' && this.foe(s)); }
  live() { return this.ships.filter((s) => (s.state === 'fight' || s.state === 'crippled') && this.foe(s)); }
  holdTotal() { let n = 0; for (const k in this.hold) n += this.hold[k]; return n; }

  // ---- aiming -------------------------------------------------------------
  levelOf(ship) { return ship.crew?.fit.keel === 'rocking' ? LEVEL * 0.72 : LEVEL; }
  elevation(ship, side) { return side * ship.roll; }
  zone(ship, side) { return zoneOf(this.elevation(ship, side), this.levelOf(ship)); }
  gunCount(ship) { return Math.min(ship.def.guns, Math.max(ship.crew ? 2 : 0, Math.ceil((ship.def.guns * ship.guns) / ship.maxGuns - 0.001))); }
  /** The ship a side's guns would hit now, or null. */
  target(ship, side, slack = 0) {
    if (ship.crew && !slack) { // straight out: the ship most of our guns are pointing at
      const n = new Map(); let top = null; for (const g of this.muzzles(ship, side)) { const c = this.cast(g, 0); if (c) n.set(c.ship, (n.get(c.ship) || 0) + 1); } for (const [s, k] of n) if (!top || k > n.get(top)) top = s; return top;
    }
    const beam = ship.heading + side * Math.PI / 2; let best = null, bd = 1e9;
    const foes = ship.crew ? this.live() : [this.player];
    for (const f of foes) {
      const d = dist2d(ship, f); if (d > RANGE + slack) continue;
      const a = Math.abs(angDiff(beam, Math.atan2(f.x - ship.x, f.z - ship.z)));
      const reach = Math.atan2(f.def.len * 0.35, d);
      if (a > ARC + reach + slack * 0.01) continue;
      const score = d + a * 25 + (f.state === 'crippled' ? 60 : 0) + (f.reveal < 0.2 ? 5 : 0);
      if (score < bd) { bd = score; best = f; }
    }
    return best;
  }

  /** Where each gun on a side stands, and the way it points: straight out. */
  muzzles(ship, side, single = false) {
    const n = single ? 1 : this.gunCount(ship), p = portDir(ship.heading), f = forward(ship.heading), out = ship.def.beam * 0.55, list = [];
    for (let i = 0; i < n; i++) { const off = single ? 0 : (i - (n - 1) / 2) * Math.min(2.4, 10 / Math.max(1, n - 1)); list.push({ x: ship.x + p.x * side * out + f.x * off, z: ship.z + p.z * side * out + f.z * off, dx: p.x * side, dz: p.z * side, off }); }
    return list;
  }
  /**
   * The first ship on a gun's line, and how far off its middle is. speed 0 asks about now. Otherwise
   * it allows for how far she and we will have sailed by the time the shot gets there.
   */
  cast(g, speed) {
    const pf = forward(this.player.heading), pv = this.player.speed; let best = null;
    for (const s of this.live()) {
      const f = forward(s.heading), p = portDir(s.heading), T = speed ? dist2d(g, s) / speed : 0, x = s.x + (f.x * s.speed - pf.x * pv) * T - g.x, z = s.z + (f.z * s.speed - pf.z * pv) * T - g.z;
      // clip the line against her deck, seen as a box
      let a = 0, b = RANGE; for (const [ax, half] of [[f, s.def.len / 2 + 1], [p, s.def.beam / 2 + 1]]) { const o = x * ax.x + z * ax.z, v = g.dx * ax.x + g.dz * ax.z; if (Math.abs(v) < 1e-6) { if (Math.abs(o) > half) b = -1; continue; } const u = (o - half) / v, q = (o + half) / v; a = Math.max(a, Math.min(u, q)); b = Math.min(b, Math.max(u, q)); }
      if (a <= b && (!best || a < best.near)) best = { ship: s, near: a, d: (a + b) / 2 };
    }
    return best;
  }
  /**
   * Where each gun's shot would go if it fired now, before any spread. Ours fly straight out from the
   * side, carried along with the ship. The aiming lines are drawn from this, as things stand now.
   * With lead, it allows for the rival's own way through the water, which is what fire() needs.
   */
  aim(ship, side, single = false, lead = false) {
    const elev = this.elevation(ship, side), level = this.levelOf(ship), sy = 2.6 + elev * 2, guns = this.muzzles(ship, side, single);
    if (ship.crew) {
      const v = single ? BIGSHOT : SHOT, f = forward(ship.heading), reach = clamp(48 + elev * 190, 18, RANGE);
      return guns.map((g) => { const c = this.cast(g, lead ? v : 0), d = c ? c.d : reach, T = d / v, k = lead ? ship.speed * T : 0; return { sx: g.x, sz: g.z, sy, ex: g.x + g.dx * d + f.x * k, ez: g.z + g.dz * d + f.z * k, ey: c ? this.aimY(c.ship, elev, level) : 0, d, T, near: c ? c.near : d, tgt: c ? c.ship : null, arc: 1.2 + d * 0.03 }; });
    }
    const tgt = this.target(ship, side); // rivals still point their guns at us
    return guns.map((g) => {
      if (!tgt) { const d = clamp(48 + elev * 190, 18, RANGE); return { sx: g.x, sz: g.z, sy, ex: g.x + g.dx * d, ez: g.z + g.dz * d, ey: 0, d, tgt, arc: 1.2 + d * 0.03 }; }
      const d = dist2d(ship, tgt), k = tgt.speed * d / 66, tf = forward(tgt.heading), f = forward(ship.heading);
      return { sx: g.x, sz: g.z, sy, ex: tgt.x + tf.x * k + f.x * g.off * 0.95, ez: tgt.z + tf.z * k + f.z * g.off * 0.95, ey: this.aimY(tgt, elev, level), d, tgt, arc: 1.2 + d * 0.03 };
    });
  }
  fire(ship, side, { power = 1, single = false } = {}) {
    const elev = this.elevation(ship, side), zone = zoneOf(elev, this.levelOf(ship)), mine = !!ship.crew, p = portDir(ship.heading), wild = ship.wild > 0 ? 9 : 0, shots = this.aim(ship, side, single, true), n = shots.length;
    shots.forEach((s, i) => {
      let { ex, ez } = s; const acc = (mine ? 0.25 + s.d * 0.011 : 0.35 + s.d * 0.022) + wild;
      if (s.tgt) { ex += this.r.gauss() * acc; ez += this.r.gauss() * acc; }
      else { const q = this.r.range(-3, 3); ex += p.x * side * q; ez += p.z * side * q; }
      this.balls.push({ sx: s.sx, sz: s.sz, x: s.sx, z: s.sz, y: 2.4, sy: s.sy, ex, ez, ey: s.ey, t: -i * 0.055, T: s.T || Math.hypot(ex - s.sx, ez - s.sz) / (single ? 58 : 66), zone, dmg: ship.def.dmg * power, from: ship, tgt: s.tgt, big: single, gun: single ? 2 : i, side, elev, arc: s.arc });
    });
    this.emit('fire', { ship, side, zone, n, big: single, power, elev, tgt: mine ? shots.find((s) => s.tgt)?.tgt || null : shots[0].tgt });
    return zone;
  }

  zoneY(tgt, zone) { const k = tgt.def.boss ? 1.7 : 1; return zone === 'sails' ? 11.5 * k : zone === 'guns' ? 3 * k : 0.7; }
  /** How high up a ship a shot lands: hull at the waterline, guns at the rail, then up the sails as our side lifts. */
  aimY(tgt, elev, level) {
    const k = tgt.def.boss ? 1.7 : 1, over = clamp((Math.abs(elev) - level) / (ROLL_MAX - level), 0, 1);
    return k * (elev > level ? 5.2 + 7.6 * Math.pow(over, 0.55) : elev < -level ? 1.7 - 1.3 * Math.pow(over, 0.55) : lerp(1.7, 5.2, (elev / level + 1) / 2));
  }

  stepBalls(dt) {
    for (const b of this.balls) {
      b.t += dt; if (b.t < 0) continue;
      const u = Math.min(1, b.t / b.T);
      b.x = lerp(b.sx, b.ex, u); b.z = lerp(b.sz, b.ez, u);
      const ey = b.lane ? 1.6 : b.ey ?? (b.tgt ? this.zoneY(b.tgt, b.zone) : 0);
      const y0 = this.sea.height(b.sx, b.sz) + b.sy, y1 = this.sea.height(b.ex, b.ez) + ey;
      b.y = lerp(y0, y1, u) + b.arc * 4 * u * (1 - u);
      if (b.lane) { const p = this.players.find((q) => q.state === 'fight' && this.inside(q, b.x, b.z, 0.4)); if (p) { b.tgt = p; this.land(b); continue; } }
      // A ship that sails into the path of one of our shots stops it.
      if (!b.tgt && b.from.crew && u > 0.1 && u < 1) { const s = this.as(b.from, () => this.live()).find((q) => this.inside(q, b.x, b.z, 0.4)); if (s) { b.tgt = s; b.y = this.sea.height(b.x, b.z) + this.aimY(s, b.elev, this.levelOf(b.from)); this.land(b); continue; } }
      if (u >= 1) this.land(b);
    }
    this.balls = this.balls.filter((b) => !b.dead);
  }
  inside(ship, x, z, pad = 0) {
    const dx = x - ship.x, dz = z - ship.z, f = forward(ship.heading), p = portDir(ship.heading);
    const a = dx * f.x + dz * f.z, c = dx * p.x + dz * p.z;
    return Math.abs(a) < ship.def.len / 2 + pad && Math.abs(c) < ship.def.beam / 2 + pad ? { a, c } : null;
  }
  land(b) {
    b.dead = true;
    const t = b.tgt; const at = { x: b.x, y: b.y, z: b.z };
    const hit = t && (t.state === 'fight' || t.state === 'crippled') && this.inside(t, b.x, b.z, b.big ? 2.2 : 1.1);
    if (!hit) { this.emit('splash', { ...at, big: b.big, from: b.from }); return; }
    // A bounced ball flies home and lands wherever it was aimed.
    const mirror = t.crew ? t.crew.fit.keel === 'iron' && t.brace > 0 && t.braceAge <= PERFECT + 0.02 : t.shut > 0;
    if (mirror) { this.bounce(b, t); return; }
    this.damage(t, b.zone, b.dmg, { ...at, along: hit.a, across: hit.c, from: b.from, big: b.big });
    if (b.from.crew?.fit.guns === 'comb' && b.zone === 'sails' && !b.chained) this.chain(b, t);
  }
  chain(b, t) {
    const dir = Math.atan2(b.ex - b.sx, b.ez - b.sz); let best = null, bd = 60;
    for (const s of this.as(b.from, () => this.live())) { if (s === t) continue; const d = dist2d(t, s); const a = Math.abs(angDiff(dir, Math.atan2(s.x - t.x, s.z - t.z))); if (d < bd && a < 32 * DEG) { best = s; bd = d; } }
    if (!best) return;
    this.balls.push({ ...b, dead: false, chained: true, sx: b.x, sz: b.z, sy: 11, ey: undefined, ex: best.x + this.r.range(-4, 4), ez: best.z + this.r.range(-4, 4), t: 0, T: bd / 66 + 0.05, tgt: best, arc: 0.5 });
  }
  bounce(b, t) {
    this.emit('bounce', { x: b.x, y: b.y, z: b.z, ship: t });
    const home = b.from; if (!home) return;
    this.balls.push({ ...b, dead: false, lane: false, sx: b.x, sz: b.z, sy: 2.5, ey: undefined, ex: home.x + this.r.range(-3, 3), ez: home.z + this.r.range(-3, 3), t: 0, T: dist2d(t, home) / 74 + 0.05, tgt: home, from: t, dmg: b.dmg * (t.crew ? 1.5 : 0.7), zone: t.crew ? 'guns' : b.zone, arc: 3 });
  }

  damage(t, zone, dmg, info = {}) {
    const mine = !!t.crew, theirs = info.from?.crew; // mine: a captain's ship was hit. theirs: a captain fired it.
    if (mine) {
      dmg *= this.gentle;
      if (t.brace > 0) dmg *= BRACE_TAKES;
      if (t.crew.charge) t.crew.charge.t = Math.max(0, t.crew.charge.t - 0.3);
      // A beaten crew's last shots can hurt, but they can't take the win away.
      if (info.from && info.from !== t && zone === 'hull' && !this.as(t, () => this.live()).length) dmg = Math.min(dmg, Math.max(0, t.hull - 0.5));
    }
    let took = dmg;
    // With no guns left to break, a level shot carries on into the hull.
    const spill = zone === 'guns' && !mine && t.guns <= 0;
    if (spill) { t.hull = Math.max(0, t.hull - dmg * 0.6); }
    if (zone === 'sails') { const was = t.sails; t.sails = Math.max(0, t.sails - dmg); t.torn = (t.torn || 0) + was - t.sails; if (was > 0 && t.sails <= 0) this.emit('sailsGone', { ship: t }); }
    else if (zone === 'guns') {
      const was = t.guns; t.guns = Math.max(0, t.guns - dmg);
      if (was > 0 && t.guns <= 0) this.emit('gunsGone', { ship: t });
      if (t.def.boiler && t.stunRest <= 0) { t.boilerHeat = (t.boilerHeat || 0) + dmg; if (t.boilerHeat >= 1.9) { t.boilerHeat = 0; t.stun = 5; t.stunRest = 11; t.tell = null; this.emit('stun', { ship: t }); } }
      if (!mine && theirs?.fit.guns === 'dough') { if (t.gum <= 0) { t.gum = 5; t.reload[1] += 5; t.reload[-1] += 5; if (t.ai.toss !== undefined) t.ai.toss += 5; if (t.def.boss && !t.scale) t.rest = Math.max(0, t.rest ?? 5) + 5; if (!t.scale) t.tell = null; this.emit('gum', { ship: t }); } }
      if (mine && (theirs?.fit.guns === 'dough' || (info.from?.def.captain && info.from.kind === 'bakery')) && t.gum <= 0) { t.gum = 5; t.reload[1] += 2.5; t.reload[-1] += 2.5; this.emit('gum', { ship: t }); }
    } else {
      const armour = t.def.armour && t.stun <= 0 ? t.def.armour : 1; took = dmg * armour;
      const before = Math.floor(t.hull); t.hull = Math.max(0, t.hull - took);
      if (Math.floor(t.hull) < before || (t.hull <= 0)) { t.holes.push({ a: clamp(info.along || 0, -t.def.len * 0.4, t.def.len * 0.35), s: (info.across || 1) >= 0 ? 1 : -1 }); if (t.holes.length > 14) t.holes.shift(); }
      if (armour < 1) this.emit('clang', { ship: t, x: info.x, y: info.y, z: info.z });
    }
    if (!mine) t.hurtT = this.t;
    if (mine) t.lastHitT = this.t;
    if (t.pin > 0 && theirs) { t.pin = Math.min(t.pin, 0.6); }
    this.emit('hit', { ship: t, zone, dmg: took, braced: mine && t.brace > 0, ...info });
    if (t.hull <= 0 && t.state !== 'sunk') this.sinkShip(t);
    else if (!mine && t.state === 'fight' && t.sails <= 0 && t.guns <= 0) { t.state = 'crippled'; t.stateT = 0; t.tell = null; t.reveal = 1; this.emit('crippled', { ship: t }); }
  }

  prize(ship) { return (ship.def.planks || 0) * (1 + 0.5 * this.leg); }
  sinkShip(t) {
    t.state = 'sunk'; t.stateT = 0; t.tell = null; this.emit('sunk', { ship: t });
    for (const p of this.players) if (p.crew.claim?.ship === t) this.as(p, () => this.endClaim('sunk'));
    if (t.crew && !this.duel) return;
    const left = 1 - (t.taken || 0);
    let n = Math.round(this.prize(t) / 3 * left); if (this.players.some((p) => p.crew.fit.bow === 'ladle')) n = Math.round(n * 1.6);
    const pieces = Math.min(9, n);
    for (let i = 0; i < pieces; i++) {
      const a = (i / pieces) * 6.28 + this.r(), d = this.r.range(3, 13);
      this.floats.push({ x: t.x + Math.sin(a) * d * 0.4, z: t.z + Math.cos(a) * d * 0.4, tx: t.x + Math.sin(a) * d, tz: t.z + Math.cos(a) * d, n: Math.floor(n / pieces) + (i < n % pieces ? 1 : 0), kind: t.def.plank, t: 0, life: 75, spin: this.r() * 6 });
    }
  }

  // ---- ropes and prizes ---------------------------------------------------
  stepClaim(dt) {
    const p = this.player;
    if (!this.claim) {
      if (p.state !== 'fight' || p.sail > 0.6) return;
      for (const s of this.ships) {
        if (s.state !== 'crippled' || (s.taken || 0) >= 1 || this.players.some((o) => o.crew.claim?.ship === s)) continue;
        const d = dist2d(p, s); const wide = (p.def.beam + s.def.beam) / 2;
        if (d < wide + (s.def.boss ? 26 : 17)) {
          const pd = portDir(s.heading); const side = Math.sign((p.x - s.x) * pd.x + (p.z - s.z) * pd.z) || 1;
          const flip = Math.abs(angDiff(p.heading, s.heading)) > Math.PI / 2;
          this.claim = { ship: s, side, flip, t: (s.taken || 0) * CLAIM_TIME, near: 0, got: 0, base: s.gotPlanks || 0 };
          s.prizeTotal ??= Math.max(4, Math.round(this.prize(s) * (0.35 + 0.65 * s.hull / s.maxHull)));
          this.emit('ropes', { ship: s }); return;
        }
      }
      return;
    }
    const c = this.claim, s = c.ship;
    if (p.sail > 0.6 || p.state !== 'fight') { this.endClaim('cut'); return; }
    // Hauling draws the two ships gently together, nose to nose or nose to tail.
    // Swing out first, then in, so our bow never cuts through the other hull.
    const wide = (p.def.beam + s.def.beam) / 2 + 2.6, pd = portDir(s.heading), f = forward(s.heading), want = s.heading + (c.flip ? Math.PI : 0), skew = Math.abs(angDiff(p.heading, want));
    const a = (p.x - s.x) * f.x + (p.z - s.z) * f.z, b = ((p.x - s.x) * pd.x + (p.z - s.z) * pd.z) * c.side;
    const room = s.def.beam / 2 + 2.6 + Math.abs(Math.sin(skew)) * p.def.len / 2 + Math.abs(Math.cos(skew)) * p.def.beam / 2, clear = smooth(room * 0.6, room * 0.92, b);
    let da = -a * clear, db = (Math.abs(a) > (s.def.len + p.def.len) / 2 + 1 ? wide : room) - b; const d = Math.hypot(da, db), k = Math.min(1 - Math.exp(-1.7 * dt), 9 * dt / (d || 1)); da *= k; db *= k * c.side;
    p.x += f.x * da + pd.x * db; p.z += f.z * da + pd.z * db; p.heading += angDiff(p.heading, want) * (1 - Math.exp(-1.6 * dt)); p.steer = 0; p.yaw = damp(p.yaw, 0, 5, dt);
    p.speed = damp(p.speed, 0, 2.2, dt);
    c.near = Math.hypot(a, b - wide);
    if (c.near < 3.5) {
      c.t += dt; const u = clamp(c.t / CLAIM_TIME, 0, 1);
      const total = s.prizeTotal, now = Math.floor(total * u + 0.001);
      const add = now - (s.gotPlanks || 0);
      if (add > 0) { s.gotPlanks = now; this.addPlanks(s.def.plank, add); this.emit('haul', { ship: s, got: now, total }); }
      s.taken = u; if (u >= 1) this.endClaim('done');
    }
  }
  endClaim(how) {
    const c = this.claim; if (!c) return; this.claim = null;
    if (how === 'done') {
      const s = c.ship; s.state = 'claimed'; s.stateT = 0;
      if (s.def.part) this.parts.push(s.def.part);
      this.emit('claimed', { ship: s, planks: s.gotPlanks, part: s.def.part });
    } else this.emit('ropesCut', { ship: c.ship, got: c.ship.gotPlanks || 0, how });
  }
  addPlanks(kind, n) { this.hold[kind] = (this.hold[kind] || 0) + n; }
  takePlanks(n) { for (const k of Object.keys(this.hold)) { const g = Math.min(n, this.hold[k]); this.hold[k] -= g; n -= g; if (!this.hold[k]) delete this.hold[k]; if (n <= 0) return true; } return n <= 0; }
  canPatch() { const p = this.player; return this.t >= (p.patchT || 0) && p.state === 'fight' && p.hull < p.maxHull - 0.2 && this.holdTotal() >= PATCH_COST; }
  patch() {
    const p = this.player; if (p.state !== 'fight') return false; if (p.hull >= p.maxHull - 0.2) { this.emit('nopatch', { why: 'sound' }); return false; }
    if (this.holdTotal() < PATCH_COST) { this.emit('nopatch', { why: 'planks' }); return false; }
    if (this.t < (p.patchT || 0)) { this.emit('nopatch', { why: 'busy' }); return false; }
    if (this.rivals().length) p.patchT = this.t + PATCH_REST; // the crew needs a moment between holes in a fight
    const had = { ...this.hold }; this.takePlanks(PATCH_COST); const kinds = Object.keys(had).flatMap((k) => Array(had[k] - (this.hold[k] || 0)).fill(k)), hole = p.holes.pop(); p.hull = Math.min(p.maxHull, p.hull + 1.5);
    if (p.hull >= p.maxHull - 0.2) p.holes = [];
    this.emit('patch', { ship: p, hole, kinds }); return true;
  }

  // ---- player orders ------------------------------------------------------
  orderBrace() {
    const p = this.player; if (p.brace > 0 || p.braceRest > 0 || p.state !== 'fight') return false;
    p.brace = BRACE_TIME; p.braceAge = 0; this.charge = null; this.emit('brace', { ship: p });
    if (this.fit.bow === 'fogbell' && this.bell <= 0) { this.bell = 20; for (const s of this.rivals()) if (dist2d(s, p) < 110) s.wild = 5; this.emit('bell', {}); }
    return true;
  }
  orderFire(side) {
    const p = this.player; if (p.state !== 'fight') return null;
    if (p.brace > 0) { this.emit('nofire', { why: 'brace' }); return null; }
    if (p.reload[side] > 0) { this.emit('nofire', { why: 'reload' }); return null; }
    if (this.fit.guns === 'kettleguns') { if (!this.charge) { this.charge = { side, t: 0 }; this.emit('steam', {}); } return null; }
    return this.loose(side);
  }
  releaseFire() { if (!this.charge) return null; const c = this.charge; this.charge = null; if (this.player.brace > 0 || this.player.state !== 'fight') return null; return this.loose(c.side, clamp(c.t / 1.5, 0, 1)); }
  loose(side, steam = null) {
    const p = this.player; const zone = steam === null ? this.fire(p, side) : this.fire(p, side, { single: true, power: 1.6 + steam * 5.2 * (this.gunCount(p) / 5) });
    p.reload[side] = p.def.reload; p.firedT = this.t; return zone;
  }
  setSail(full) {
    const p = this.player, v = full ? 1 : 0.5; if (p.sail === v) return;
    p.sail = v; if (!full && this.fit.keel === 'feather' && this.ran > 1.5) this.spin = 2; this.ran = 0;
    this.emit('sail', { full });
  }

  /** Everything one captain asked for this step. */
  obey(p, o) {
    this.as(p, () => {
      p.steer = o.steer; this.lookSide = o.side;
      if (o.full) this.setSail(true); if (o.half) this.setSail(false); if (o.brace) this.orderBrace();
      if (o.fire) this.orderFire(o.side); if (o.fireUp && this.charge) this.releaseFire(); if (o.patch) this.patch();
    });
  }

  // ---- movement -----------------------------------------------------------
  /** How far our ship leans for each bit of turn. On a flat sea the helm is all the roll there is, so it does more. */
  helmLean(p = this.player) { return p.def.lean * (p.crew.fit.keel === 'rocking' ? 2.15 : 1) * (this.sea.maxAmp < 0.3 ? 1.6 : 1); }
  move(s, dt) {
    const d = s.def, mine = s.crew;
    let top, rate;
    const torn = s.maxSails ? s.sails / s.maxSails : 1;
    if (mine) {
      const u = (s.sail - 0.5) * 2; top = lerp(d.half, d.full, u) * lerp(0.5, 1, torn) * this.travel; rate = lerp(d.turnHalf, d.turnFull, u);
      if (mine.spin > 0 && s.sail < 0.6) { rate *= 2.7; top *= 0.5; }
      if (s.slow > 0) { top *= 0.4; s.slow -= dt; }
    } else { top = d.speed * lerp(0.28, 1, torn) * (s.ai.throttle ?? 1) * (s.ai.travel || 1); rate = d.turn * lerp(0.6, 1, torn); }
    if (s.stun > 0 || s.pin > 0 || s.state === 'crippled') { top = 0; rate *= 0.12; }
    if (s.state === 'sunk') { top = 0; rate = 0; }
    s.speed = damp(s.speed, top, mine ? 0.75 : 0.6, dt);
    const bite = clamp(s.speed / 3.5, 0.25, 1);
    s.yaw = damp(s.yaw, s.steer * rate * bite, mine ? 3.2 : 1.8, dt);
    s.heading += s.yaw * dt;
    if (!mine?.claim) { const f = forward(s.heading); s.x += f.x * s.speed * dt; s.z += f.z * s.speed * dt; }
    const lean = mine ? this.helmLean(s) : d.lean;
    s.leanNow = damp(s.leanNow, clamp(s.yaw * lean, -0.45, 0.45), 4, dt);
    s.waveRoll = this.sea.roll(s) * (mine && s.sail < 0.6 ? 0.82 : 1) * (d.boss ? 0.35 : s.kind === 'kettle' ? 0.8 : 1);
    s.roll = clamp(s.waveRoll + s.leanNow, -0.5, 0.5);
    s.pitch = this.sea.pitch(s) * (d.boss ? 0.4 : 1);
  }
  collide(dt) {
    const p = this.player; if (this.claim) return;
    for (const s of this.ships) {
      if (s === p || s.state === 'gone' || s.state === 'sunk' || p.state !== 'fight') continue;
      const dx = p.x - s.x, dz = p.z - s.z, f = forward(s.heading), pd = portDir(s.heading);
      const a = dx * f.x + dz * f.z, c = dx * pd.x + dz * pd.z;
      const ra = s.def.len / 2 + 5.5, rc = s.def.beam / 2 + 4; const q = Math.hypot(a / ra, c / rc);
      if (q >= 1) continue;
      const push = (1 - q) * 9 * dt + 0.02; const na = a / ra / (q || 1), nc = (c / rc / (q || 1)) || 1;
      p.x += (f.x * na * 0.5 + pd.x * nc) * push * 1.6; p.z += (f.z * na * 0.5 + pd.z * nc) * push * 1.6;
      // Both hulls give way, and our bow is turned aside so we never grind along.
      const heavy = s.def.boss ? 0.1 : 0.7, out = Math.atan2(f.x * na + pd.x * nc, f.z * na + pd.z * nc); s.x -= (f.x * na * 0.5 + pd.x * nc) * push * heavy; s.z -= (f.z * na * 0.5 + pd.z * nc) * push * heavy;
      p.heading += clamp(angDiff(p.heading, out), -1, 1) * (1 - q) * 1.6 * dt;
      if ((s.bumpT || -9) < this.t - 3) {
        s.bumpT = this.t; const facing = Math.abs(angDiff(p.heading, Math.atan2(-dx, -dz)));
        const friend = s.crew && !this.duel, ram = this.fit.bow === 'needle' && p.speed > 6.2 && facing < 0.95 && s.state === 'fight' && !friend;
        if (ram) { s.pin = s.crew ? 3.5 : 9; s.tell = null; this.emit('ram', { ship: s }); p.speed *= 0.3; }
        else { this.emit('bump', { ship: s }); p.speed *= 0.6; if (s.state === 'fight' && !friend) this.damage(p, 'hull', 0.35, { x: p.x, y: 2, z: p.z, along: 7, across: 1, soft: true }); }
      }
    }
  }
  spread(dt) {
    const rv = this.ships.filter((s) => !s.crew && s.state === 'fight');
    for (let i = 0; i < rv.length; i++) for (let j = i + 1; j < rv.length; j++) {
      const a = rv[i], b = rv[j], d = dist2d(a, b) || 1, m = (a.def.len + b.def.len) / 2 * 0.75;
      if (d < m) { const k = (m - d) / d * 0.5 * Math.min(1, dt * 2); a.x += (a.x - b.x) * k; a.z += (a.z - b.z) * k; b.x -= (a.x - b.x) * k; b.z -= (a.z - b.z) * k; }
    }
  }
  stepFloats(dt) {
    for (const f of this.floats) {
      const p = this.player = this.nearest(f), scoop = this.fit.bow === 'ladle' ? (p.sail > 0.6 ? 28 : 19) : 15; // wider than a full-sail turn, or you circle the wreck for ever
      f.t += dt; const d = dist2d(p, f);
      if (f.t > 1.2 && d < scoop && p.state === 'fight') { f.pull = (f.pull || 0) + dt; const u = Math.min(1, f.pull * 1.6); f.x = damp(f.x, p.x, 2 + u * 7, dt); f.z = damp(f.z, p.z, 2 + u * 7, dt); if (d < 4.2 || f.pull > 1.2) { f.dead = true; this.addPlanks(f.kind, f.n); this.emit('scoop', { n: f.n, kind: f.kind, x: f.x, z: f.z }); } }
      else { f.pull = 0; f.x = damp(f.x, f.tx, 1.4, dt); f.z = damp(f.z, f.tz, 1.4, dt); }
      if (f.t > f.life) f.dead = true;
    }
    this.floats = this.floats.filter((f) => !f.dead);
    for (const c of this.crates) {
      c.t += dt; const u = Math.min(1, c.t / 1.1); c.px = lerp(c.sx, c.x, u); c.pz = lerp(c.sz, c.z, u); c.py = u < 1 ? 14 * u * (1 - u) + 2 * (1 - u) : 0;
      if (u >= 1 && !c.wet) { c.wet = true; this.emit('splash', { x: c.x, y: 0, z: c.z }); }
      if (c.wet) for (const p of this.players) if (!c.dead && p.state === 'fight' && this.inside(p, c.x, c.z, 1.4)) { this.player = p; c.dead = true; p.slow = 1.6; p.speed *= 0.45; this.damage(p, 'hull', 0.18, { x: c.x, y: 1, z: c.z, along: 7, across: 1, soft: true }); this.emit('crate', { x: c.x, z: c.z }); }
      if (c.t > 40) c.dead = true;
    }
    this.crates = this.crates.filter((c) => !c.dead);
  }

  step(dt) {
    this.t += dt; const many = this.players.length > 1;
    this.sea.step(dt, many ? this.mid : this.players[0]); if (many) for (const p of this.players) { p.wasX = p.x; p.wasZ = p.z; }
    for (const p of this.players) { this.player = p; this.tend(p, dt); }
    for (const s of this.ships) {
      s.stateT += dt; s.age += dt; const p = this.player = s.crew ? s : this.nearest(s);
      if (s !== p) {
        if (s.stun > 0) s.stun -= dt; if (s.stunRest > 0) s.stunRest -= dt; if (s.pin > 0) s.pin -= dt; if (s.gum > 0) s.gum -= dt; if (s.wild > 0) s.wild -= dt;
        if (s.boilerHeat > 0) s.boilerHeat = Math.max(0, s.boilerHeat - dt * 0.4);
        for (const k of [1, -1]) if (s.reload[k] > 0) s.reload[k] -= dt;
        if (s.state === 'fight') think(this, s, dt); else { s.steer = 0; s.tell = null; }
        if (s.def.fog) { const near = dist2d(s, p) < 21 ? 0.55 : 0.07; const want = s.state === 'fight' ? near : 1; s.reveal = s.flash > 0 ? 1 : damp(s.reveal, want, want > s.reveal ? 5 : 1.1, dt); if (s.flash > 0) s.flash -= dt; }
        if (s.state === 'crippled') { const d = dist2d(s, p); if (d > 80 && d < 400) { const k = Math.min(5, (d - 80) * 0.2) * dt / d; s.x -= (s.x - p.x) * k; s.z -= (s.z - p.z) * k; } } // the current keeps a prize in reach
        if (s.state === 'sunk') { s.sink = Math.min(1, s.stateT / 5); if (s.stateT > 6.5) s.state = 'gone'; }
        if (s.state === 'claimed') { const d = dist2d(s, p) || 1; if (d < 55) { const k = Math.min(1, s.stateT) * 7 * dt / d; s.x += (s.x - p.x) * k; s.z += (s.z - p.z) * k; } }
        if (s.state === 'claimed' && s.stateT > 3) { s.speed = damp(s.speed, 2.5, 0.5, dt); if (s.stateT > 30 || dist2d(s, p) > 170) s.state = 'gone'; }
      } else if (s.state === 'sunk') { s.sink = Math.min(1, s.stateT / 5); if (many && s.stateT > 6.5) s.state = 'gone'; }
      if (s.state !== 'gone') this.move(s, dt);
    }
    for (const p of this.players) { this.player = p; this.collide(dt); } this.spread(dt); if (many) this.gather(dt);
    this.stepBalls(dt); for (const p of this.players) { this.player = p; this.stepClaim(dt); } this.stepFloats(dt); this.player = this.me;
    if (this.ships.some((s) => s.state === 'gone')) this.ships = this.ships.filter((s) => s.state !== 'gone' || s.crew);
  }
  /** A captain's own clocks: loading, bracing, mending. */
  tend(p, dt) {
    this.course = (this.course ?? p.heading) + angDiff(this.course ?? p.heading, p.heading) * Math.min(1, dt * 0.3);
    for (const k of [1, -1]) if (p.reload[k] > 0) { p.reload[k] -= dt; if (p.reload[k] <= 0) { p.reload[k] = 0; this.emit('loaded', { side: k }); } }
    p.braceAge += dt; if (p.brace > 0) { p.brace -= dt; if (p.brace <= 0) { p.brace = 0; p.braceRest = BRACE_REST; } } else if (p.braceRest > 0) p.braceRest = Math.max(0, p.braceRest - dt);
    if (p.gum > 0) p.gum -= dt; if (p.pin > 0) p.pin -= dt; if (p.wild > 0) p.wild -= dt; if (this.bell > 0) this.bell = Math.max(0, this.bell - dt); if (this.spin > 0) this.spin -= dt; if (p.sail > 0.6) this.ran += dt;
    if (this.charge) this.charge.t += dt;
    // Sails and guns mend themselves, slowly. Holes only mend with planks.
    const quiet = !this.rivals().some((s) => !s.ai.hold) && !this.claim, mend = quiet ? 0.5 : 0.07;
    if (p.state === 'fight') { p.sails = Math.min(p.maxSails, p.sails + mend * dt); p.guns = Math.min(p.maxGuns, p.guns + mend * (quiet ? 1 : 2.4) * dt); }
  }
  /**
   * With several captains the swells are anchored to the point between them, so everyone sees the same
   * sea and nobody's roll is steadier than anyone else's. It moves with them, and never jumps when one sinks.
   * A current brings back anyone who strays.
   */
  gather(dt) {
    const up = this.players.filter((p) => p.state === 'fight'); if (!up.length) return;
    for (const p of up) { this.mid.x += (p.x - p.wasX) / up.length; this.mid.z += (p.z - p.wasZ) / up.length; }
    const cx = up.reduce((n, p) => n + p.x, 0) / up.length, cz = up.reduce((n, p) => n + p.z, 0) / up.length;
    for (const p of up) { const dx = cx - p.x, dz = cz - p.z, d = Math.hypot(dx, dz); if (d < LEASH || p.crew.claim) continue; const k = Math.min(9, (d - LEASH) * 0.3) * dt / d; p.x += dx * k; p.z += dz * k; }
  }
}
for (const k of ['fit', 'hold', 'parts', 'claim', 'charge', 'bell', 'spin', 'ran', 'course', 'lookSide']) Object.defineProperty(World.prototype, k, { get() { return this.player.crew[k]; }, set(v) { this.player.crew[k] = v; } });
