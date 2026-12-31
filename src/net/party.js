// A group of friends playing together. One of them hosts. Everyone runs the whole
// fight themselves, and the host decides one thing only: which orders happen on which
// step. It sends that list out, so all the copies stay the same and no ship, wave or
// shot is ever sent. If a copy does drift, the host sends it the whole game once.
//
// No pictures or menus in here, so the tests can run a party with pretend lines.
import { Battle, Fleet, MAX_CAPTAINS, HELM, LEFT, packOrders, readOrders, cleanFit, digest, nearestCaptain } from '../sim/match.js';
import { freeze, thaw } from './snap.js'; import { repair, repairVoyage, cleanHaul } from '../sim/profile.js'; import { WATER_ORDER, SEATS } from '../sim/data.js'; import { clamp } from '../sim/util.js';

export const STEP = 1 / 60;
const CHECK = 120;          // steps between checks that everyone agrees
const BATCH = 120;          // most steps in one packet
const BEAT = 500;           // say something at least this often, in ms, so silence means trouble
const TOO_FAR = 60 * 25;    // steps a friend may fall behind before we let them go
const FAIR = 8;             // most steps the host's own orders are held back in a battle

// ---- never trust what comes down the line
export const cleanName = (n) => String(n ?? '').replace(/[^\p{L}\p{N} .'-]/gu, '').replace(/'/g, '’').replace(/\s+/g, ' ').trim().slice(0, 16) || 'Captain';
export function cleanLook(l) { const p = repair({ hullPlanks: l?.hullPlanks, mends: l?.mends }); return { hullPlanks: p.hullPlanks, mends: p.mends, fit: cleanFit(l?.fit), hullLvl: clamp(Math.floor(l?.hullLvl) || 0, 0, 6) }; }
/** port: the campaign is under way, so anyone not at sea is in harbour. sea: a voyage is out. opened, boss, tide: the host's chart. */
export function cleanPlan(c) { const water = WATER_ORDER.includes(c?.water) || (c?.kind === 'fleet' && c?.water === 'open') ? c.water : 'nursery'; return { kind: c?.kind === 'fleet' ? 'fleet' : 'battle', water, goal: clamp(Math.floor(c?.goal) || 3, 1, 5), port: !!c?.port, sea: !!c?.sea, opened: clamp(Math.floor(c?.opened) || 1, 1, WATER_ORDER.length), boss: !!c?.boss, tide: clamp(Math.floor(c?.tide) || 0, 0, 9) }; }
const cleanPlayer = (p) => ({ id: p.id | 0, colour: clamp(p.colour | 0, 0, SEATS.length - 1), name: cleanName(p.name), look: cleanLook(p.look), ship: cleanLook(p.ship), kit: cleanFit(p.kit), ready: !!p.ready, lag: !!p.lag });
const now = () => performance.now();

export class Party {
  /** look: your own ship, for battles. ship: the one you sail in the campaign. kit: parts picked for a battle.
   * hooks: changed() the group or plan changed, started(), stepped(events), ended(why), over(why) the whole party is finished. */
  constructor({ host, name, look, ship, kit, version, hooks }) {
    this.host = host; this.version = version; this.hooks = hooks; this.game = null; this.closed = false; this.nextId = 1; this.guests = new Map(); this.link = null; this.gameId = 0; this.lastBeat = 0;
    this.self = { id: 0, colour: 0, name: cleanName(name), look: cleanLook(look), ship: cleanLook(ship), kit: cleanFit(kit), ready: false, lag: false }; this.players = host ? [this.self] : []; this.plan = cleanPlan({ kind: 'battle' });
  }
  get full() { return this.players.length >= MAX_CAPTAINS; }
  get playing() { return !!this.game; }

  // ---- coming and going
  /** Host: someone's line has opened. They count once they say who they are. */
  admit(link) {
    const g = { link, player: null, have: 0, done: 0, helm: 0, side: 1, queue: [], rtt: 0 };
    link.onmessage = (m) => this.fromGuest(g, m); link.onfast = (t) => this.fastFromGuest(g, t); link.onclose = () => this.lose(g);
  }
  /** Guest: our line to the host has opened. */
  join(link) {
    this.link = link; link.onmessage = (m) => this.fromHost(m); link.onfast = (t) => this.fastFromHost(t); link.onclose = () => this.finish(this.why || 'lost');
    link.send({ t: 'hello', version: this.version, name: this.self.name, look: this.self.look, ship: this.self.ship, kit: this.self.kit });
  }
  lose(g) {
    if (!g.player) return; this.guests.delete(g.player.id); this.players = this.players.filter((p) => p !== g.player); if (this.game) { const i = this.game.crew.findIndex((c) => c.id === g.player.id); if (i >= 0) this.game.leaving.add(i); }
    this.lately = `${g.player.name} has left`; g.player = null; this.tellRoom();
  }
  /** Leave, and hang up on everyone. */
  leave() { if (this.closed) return; for (const g of this.guests.values()) g.link.send({ t: 'bye', why: 'closed' }); this.link?.send({ t: 'bye' }); this.finish('left'); }
  finish(why) { if (this.closed) return; this.closed = true; for (const g of this.guests.values()) g.link.close(); this.guests.clear(); this.link?.close(); const at = this.game; this.game = null; this.hooks.over(why, at); }

  // ---- the room
  fromGuest(g, m) {
    if (this.closed) return;
    if (m.t === 'hello' && !g.player) {
      const no = m.version !== this.version ? 'version' : this.full ? 'full' : null; if (no) { g.link.send({ t: 'bye', why: no, version: this.version }); setTimeout(() => g.link.close(), 400); return; }
      const colour = SEATS.findIndex((_, i) => !this.players.some((p) => p.colour === i)); g.player = cleanPlayer({ ...m, id: this.nextId++, colour }); this.players.push(g.player); this.guests.set(g.player.id, g); this.lately = `${g.player.name} is here`; this.tellRoom();
    } else if (!g.player) return;
    else if (m.t === 'kit') { g.player.kit = cleanFit(m.kit); this.tellRoom(); } else if (m.t === 'ship') { g.player.ship = cleanLook(m.ship); this.tellRoom(); } else if (m.t === 'ready') { g.player.ready = !!m.on; this.tellRoom(); } else if (m.t === 'resync') this.putRight(g); else if (m.t === 'bye') g.link.close();
  }
  tellRoom() { if (!this.host || this.closed) return; for (const g of this.guests.values()) g.link.send({ t: 'room', you: g.player.id, players: this.players, plan: this.plan }); this.hooks.changed(); }
  setPlan(p) { this.plan = cleanPlan({ ...this.plan, ...p }); this.tellRoom(); }
  setKit(kit) { this.self.kit = cleanFit(kit); if (this.host) this.tellRoom(); else this.link.send({ t: 'kit', kit: this.self.kit }); }

  /** Your campaign ship has changed: a new part, a thicker hull, a different captain. */
  setShip(ship) { this.self.ship = cleanLook(ship); if (this.host) this.tellRoom(); else this.link.send({ t: 'ship', ship: this.self.ship }); }
  setReady(on) { this.self.ready = on; if (this.host) this.tellRoom(); else { this.link.send({ t: 'ready', on }); this.hooks.changed(); } }
  /** Friends in harbour the host is still waiting for. */
  get busy() { return this.players.filter((p) => p !== this.self && !p.ready); }

  // ---- starting and stopping
  /** extra: { beaten, resume, easy, learn }, for the campaign. Once it is under way the host can sail on alone until friends are back. */
  start(extra = {}) {
    const duel = this.plan.kind === 'battle'; if (!this.host || this.game || (this.players.length < 2 && !this.plan.port)) return false; if (!duel) this.plan.port = this.plan.sea = true;
    const m = { t: 'start', id: ++this.gameId, plan: { ...this.plan, seed: (Math.random() * 2 ** 31) | 0, beaten: extra.beaten || {}, resume: extra.resume || null, easy: !!extra.easy, learn: !!extra.learn }, crew: this.players.map((p) => ({ id: p.id, fit: duel ? p.kit : p.ship.fit, hullLvl: p.ship.hullLvl })) };
    for (const g of this.guests.values()) { g.have = 0; g.done = 0; g.helm = 0; g.stamp = 0; g.queue = []; g.fresh = now(); g.link.send(m); } this.begin(m); if (!duel) this.tellRoom(); return true;
  }
  begin(m) {
    const plan = { ...cleanPlan(m.plan), seed: m.plan.seed | 0, easy: !!m.plan.easy, learn: !!m.plan.learn, beaten: Object.fromEntries(Object.entries(m.plan.beaten || {}).filter(([k, v]) => /^[a-z]+$/.test(k) && v > 0)) };
    plan.resume = plan.kind === 'fleet' ? repairVoyage(m.plan.resume, { unlocked: WATER_ORDER.length, boss: 1, hullLvl: 6 }) : null; if (plan.resume) plan.water = plan.resume.route; for (const p of this.players) p.ready = false; this.self.ready = false;
    const crew = m.crew.slice(0, MAX_CAPTAINS).map((c) => ({ ...(this.players.find((p) => p.id === c.id) || cleanPlayer({ id: c.id })), fit: cleanFit(c.fit), hullLvl: clamp(c.hullLvl | 0, 0, 6) })), mine = crew.findIndex((c) => c.id === this.self.id); if (mine < 0) return;
    const match = plan.kind === 'fleet' ? new Fleet({ ...plan, crews: crew }) : new Battle({ ...plan, crews: crew }); this.gameId = m.id;
    this.game = { id: m.id, match, crew, mine, plan, tick: 0, frames: [], base: 1, acc: 0, leaving: new Set(), left: new Set(), own: [], edges: 0, sums: new Map(), theirs: new Map(), pend: [], sent: 0, low: 99, lowT: 0, rate: 1, starve: 0, delay: 0 }; this.follow(); this.hooks.started();
  }
  /** Back to the room. The host can call everyone in early. why 'done': the voyage is over, and on to the harbour. Each friend is sent the steps they haven't had, so nobody misses the end. */
  stop(why = 'stopped') {
    const G = this.game; if (!G) return; if (!this.host) { this.end(why); return; } const done = why === 'done';
    for (const g of this.guests.values()) { const from = Math.max(G.base, g.have + 1); g.link.send({ t: 'stop', id: G.id, why, ...(done ? { from, rest: G.frames.slice(from - G.base), result: G.match.result } : {}) }); }
    this.end(why); if (G.plan.kind === 'fleet') { this.plan.sea = false; this.plan.port = done; this.tellRoom(); }
  }
  /** Guest: the host says it is over. Run what is left, so we see the end too. */
  stopped(m) {
    const G = this.game, done = m.why === 'done'; if (done && Array.isArray(m.rest)) for (const f of m.rest.slice(Math.max(0, G.base + G.frames.length - m.from))) if (Array.isArray(f)) G.frames.push(f);
    while (done && this.game === G && G.frames.length && !G.match.done) { G.base++; this.run(G.frames.shift()); } if (this.game !== G) return;
    if (done && !G.match.done) { G.match.done = true; G.match.result = cleanHaul(m.result); this.hooks.stepped([{ type: 'voyageOver', how: G.match.result.how }]); } // our copy had drifted: take the host's word for what is in the hold
    this.end(done ? 'done' : 'stopped');
  }
  end(why) { const g = this.game; this.game = null; this.hooks.ended(why, g); }

  /** The ship this screen follows: ours, or a friend's once ours has gone down. */
  follow() {
    const G = this.game, w = G.match.world, own = w.players[G.mine]; let at = own;
    if (own.state !== 'fight' && own.stateT > 4) { at = G.eye && w.players.includes(G.eye) && G.eye.state === 'fight' ? G.eye : nearestCaptain(w, own); G.eye = at; } w.me = w.player = at;
  }
  get own() { return this.game?.match.world.players[this.game.mine]; }

  // ---- playing. Call once a frame, or a few times a second if the window is hidden.
  /** input: { steer, side, full, half, brace, fire, fireUp, patch } */
  advance(dt, input) {
    const G = this.game; if (!G) return; const bits = packOrders(input); G.helm = HELM(input.steer); G.side = bits & 64; G.edges |= bits & 63;
    if (this.host) this.lead(dt); else this.keepUp(dt); if (this.game === G) this.pump();
  }
  lead(dt) {
    const G = this.game; G.acc = Math.min(G.acc + dt, STEP * 15);
    const slowest = Math.max(0, ...[...this.guests.values()].map((g) => g.rtt || 0)); G.delay = G.plan.kind === 'battle' ? Math.min(FAIR, Math.round(slowest / 1000 / STEP)) : 0; // in a battle the host waits as long as the slowest friend
    while (G.acc >= STEP && !G.match.done && this.game === G) {
      G.acc -= STEP; G.own.push([G.helm, G.edges | G.side]); G.edges = 0; let mine = G.own.length > G.delay ? G.own.shift() : [0, 0]; while (G.own.length > G.delay) { const n = G.own.shift(); mine = [n[0], (mine[1] & 63) | n[1]]; }
      const f = G.crew.map((c, i) => { if (i === G.mine) return mine; if (G.leaving.delete(i)) { G.left.add(i); return [0, LEFT]; } const g = this.guests.get(c.id); if (!g || G.left.has(i)) return [0, 0]; const q = g.queue.shift() || 0; return [g.helm, q | g.side]; }).flat();
      G.frames.push(f); this.run(f);
    }
    if (this.game === G && G.match.done && G.plan.kind === 'fleet') this.stop('done');
  }
  keepUp(dt) {
    const G = this.game; if (G.edges) { G.pend.push([++G.sent, G.edges]); if (G.pend.length > 40) G.pend.shift(); G.edges = 0; }
    const ready = () => G.frames.length; G.low = Math.min(G.low, ready()); G.lowT += dt; if (G.lowT > 0.5) { G.rate = G.low > 8 ? 1.1 : G.low > 2 ? 1.03 : G.low < 1 ? 0.97 : 1; G.low = 99; G.lowT = 0; }
    if (!ready()) { G.starve += dt; G.acc = 0; return; } G.starve = 0; G.acc = Math.min(G.acc + dt * G.rate, STEP * 15); let rush = Math.min(30, ready() - 45);
    while ((G.acc >= STEP || rush > 0) && ready() && this.game === G) { if (rush > 0) rush--; else G.acc -= STEP; const f = G.frames.shift(); G.base++; this.run(f); }
  }
  run(f) {
    const G = this.game, m = G.match; this.follow(); const orders = G.crew.map((_, i) => readOrders(f[i * 2] | 0, f[i * 2 + 1] | 0)); m.step(STEP, orders); G.tick++; this.follow();
    if (G.tick % CHECK === 0) { const h = digest(m); if (this.host) for (const g of this.guests.values()) g.link.send({ t: 'sum', id: G.id, k: G.tick, h }); else { G.sums.set(G.tick, h); G.sums.delete(G.tick - CHECK * 20); this.compare(G.tick); } }
    this.hooks.stepped(m.world.drain());
  }
  compare(k) { const G = this.game, a = G.sums.get(k), b = G.theirs.get(k); if (a === undefined || b === undefined) return; G.sums.delete(k); G.theirs.delete(k); if (a !== b && !G.asked) { G.asked = true; this.drift = (this.drift || 0) + 1; this.link.send({ t: 'resync', id: G.id }); } }
  putRight(g) { const G = this.game; if (G && now() - (g.righted || -9999) > 1000) { g.righted = now(); g.link.send({ t: 'snap', id: G.id, k: G.tick, m: freeze(G.match) }); } }

  fromHost(m) {
    if (this.closed) return; const G = this.game;
    if (m.t === 'room') { this.players = m.players.slice(0, MAX_CAPTAINS).map(cleanPlayer); this.plan = cleanPlan(m.plan); const me = this.players.find((p) => p.id === m.you); if (me) this.self = me; this.hooks.changed(); }
    else if (m.t === 'start') { if (G) this.end('stopped'); this.begin(m); }
    else if (m.t === 'bye') { this.why = m.why || 'closed'; this.hostVersion = String(m.version || '').slice(0, 12); this.finish(this.why); }
    else if (!G || m.id !== G.id) return;
    else if (m.t === 'stop') this.stopped(m);
    else if (m.t === 'sum') { G.theirs.set(m.k, m.h); G.theirs.delete(m.k - CHECK * 20); this.compare(m.k); }
    else if (m.t === 'snap') {
      const match = thaw(m.m), last = G.base + G.frames.length - 1; G.frames = m.k < last ? G.frames.slice(m.k + 1 - G.base) : []; if (m.k + 1 < G.base) { G.asked = false; return; } // already past it: ask again at the next check
      G.match = match; G.base = m.k + 1; G.tick = m.k; G.sums.clear(); G.theirs.clear(); G.asked = false; G.eye = null; this.follow(); this.hooks.swapped?.();
    }
  }

  // ---- the quick line: steps one way, orders the other, repeated until the other side says it has them
  pump() {
    const t = now(), G = this.game, beat = t - this.lastBeat > BEAT; if (beat) this.lastBeat = t;
    if (this.host) {
      let least = Infinity; for (const g of this.guests.values()) {
        if (g.link.quiet) { g.link.close(); continue; } const inGame = G && G.crew.some((c) => c.id === g.player.id); if (!inGame) { if (beat) g.link.fast('[0]'); continue; }
        const from = Math.max(G.base, g.have + 1), owed = G.tick - g.have; if (owed > TOO_FAR) { g.link.close(); continue; } least = Math.min(least, g.have); const lag = t - g.fresh > 1500; if (lag !== g.player.lag) g.player.lag = lag;
        if (owed > 0 || beat) g.link.fast(JSON.stringify([G.id, from, g.done, Math.round(t), G.frames.slice(from - G.base, from - G.base + BATCH)]));
      }
      if (G) { const drop = Math.min(least, G.tick) - G.base + 1; if (drop > 0) { G.frames.splice(0, drop); G.base += drop; } }
    } else if (this.link) {
      if (this.link.quiet) { this.finish('lost'); return; }
      if (!G) { if (beat) this.link.fast('[0]'); } else this.link.fast(JSON.stringify([G.id, G.base + G.frames.length - 1, G.helm || 0, G.side || 0, G.pend.slice(0, 20), G.stamp || 0, G.stamp ? Math.round(t - G.stampAt) : 0]));
    }
  }
  fastFromGuest(g, text) {
    let m; try { m = JSON.parse(text); } catch { return; } const G = this.game; if (!Array.isArray(m) || !G || m[0] !== G.id) return; const [, have, helm, side, pend, stamp, held] = m; g.fresh = now();
    if (Number.isInteger(have) && have > g.have && have <= G.tick) g.have = have; if (stamp > 0) { const r = now() - stamp - held; if (r >= 0 && r < 5000) g.rtt = g.rtt ? g.rtt + (r - g.rtt) * 0.1 : r; }
    if (stamp >= (g.stamp || 0)) { g.stamp = stamp; g.helm = clamp(helm | 0, -100, 100); g.side = side & 64; } if (Array.isArray(pend)) for (const x of pend) if (Array.isArray(x) && x[0] === g.done + 1) { g.done++; if (g.queue.length < 8) g.queue.push(x[1] & 63); else g.queue[7] |= x[1] & 63; } else if (Array.isArray(x) && x[0] > g.done + 1 && x === pend[0]) { g.done = x[0]; g.queue.push(x[1] & 63); }
  }
  fastFromHost(text) {
    let m; try { m = JSON.parse(text); } catch { return; } const G = this.game; if (!Array.isArray(m) || !G || m[0] !== G.id) return; const [, from, done, stamp, frames] = m; if (stamp > (G.stamp || 0)) { G.stamp = stamp; G.stampAt = now(); }
    G.pend = G.pend.filter((x) => x[0] > done); if (!Array.isArray(frames) || !Number.isInteger(from)) return; const next = G.base + G.frames.length; if (from <= next) for (const f of frames.slice(next - from)) if (Array.isArray(f)) G.frames.push(f);
  }
}
