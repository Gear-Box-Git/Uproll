// What a captain keeps between voyages, and everything the harbour can do.
import { PARTS, HULL_COSTS, WATER_ORDER, SLOTS, RIVALS, CAPTAINS, BOSS, PLAYER } from './data.js';

export const HULL_PLANKS = 132;
export const VERSION = 1;

export function newProfile() {
  return {
    v: VERSION, stock: {}, won: ['ladle'], built: [], fit: { bow: null, guns: null, keel: null }, hullLvl: 0,
    hullPlanks: Array.from({ length: HULL_PLANKS }, () => 'own'), unlocked: 1, water: 'nursery', beaten: {}, boss: 0, tide: 0,
    taught: {}, voyage: null, seen: {}, stats: { voyages: 0, sunk: 0, claimed: 0, lost: 0, planks: 0, fired: 0, hits: 0, time: 0, best: 0, bounces: 0 }, mends: { hull: [], sails: 0 },
  };
}
const KINDS = [...Object.values(RIVALS).map((r) => r.plank), BOSS.plank];
/** Only known kinds of plank, in whole numbers. */
const pile = (from) => { const o = {}; for (const k of KINDS) { const n = Math.floor(from?.[k]); if (n > 0 && Number.isFinite(n)) o[k] = n; } return o; };
const num = (v, a, b, f) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.floor(v))) : f);
/** A saved voyage that makes no sense is dropped. You wake up in harbour with everything else intact. */
export function repairVoyage(v, p) {
  if (!v || typeof v !== 'object' || !WATER_ORDER.includes(v.water) || !waters(p).includes(v.route) || (v.route !== 'open' && v.route !== v.water)) return null;
  const top = maxHull(p), fin = (n, f) => (Number.isFinite(n) ? n : f); return { route: v.route, water: v.water, leg: num(v.leg, 0, 1e4, 0), hull: Math.min(top, Math.max(1, fin(v.hull, top))), sails: Math.max(0, fin(v.sails, PLAYER.sails)), guns: Math.max(0, fin(v.guns, PLAYER.gunHp)), hold: pile(v.hold), parts: (Array.isArray(v.parts) ? v.parts : []).filter((k) => Object.hasOwn(PARTS, k)), ...(['claimed', 'sunk'].includes(v.over) ? { over: v.over } : {}), ...(Array.isArray(v.mates) ? { mates: v.mates.slice(0, 4).map((m) => ({ name: String(m?.name ?? '').replace(/[<>&]/g, '').slice(0, 16), hull: Math.max(1, fin(m?.hull, top)), sails: Math.max(0, fin(m?.sails, PLAYER.sails)), guns: Math.max(0, fin(m?.guns, PLAYER.gunHp)) })) } : {}) };
}
/** Bring an old or damaged save up to date without losing what is good in it. */
export function repair(p) {
  const d = newProfile(); if (!p || typeof p !== 'object') return d;
  const out = { ...d, ...p, stats: { ...d.stats }, taught: { ...(p.taught || {}) }, seen: { ...(p.seen || {}) }, beaten: {}, fit: { ...d.fit, ...(p.fit || {}) } };
  const once = (list, f) => [...new Set((Array.isArray(list) ? list : f).filter((k) => Object.hasOwn(PARTS, k)))]; out.won = once(p.won, d.won); out.built = once(p.built, []);
  for (const k in d.stats) if (Number.isFinite(p.stats?.[k])) out.stats[k] = p.stats[k]; for (const k in CAPTAINS) if (p.beaten?.[k] > 0) out.beaten[k] = p.beaten[k];
  if (!out.won.includes('ladle')) out.won.push('ladle');
  for (const s of SLOTS) if (out.fit[s] && (!PARTS[out.fit[s]] || !out.built.includes(out.fit[s]))) out.fit[s] = null;
  out.hullPlanks = Array.isArray(p.hullPlanks) && p.hullPlanks.length === HULL_PLANKS ? p.hullPlanks.map((k) => (k === 'odd' || KINDS.includes(k) ? k : 'own')) : d.hullPlanks;
  out.unlocked = num(out.unlocked, 1, 5, 1); out.hullLvl = num(out.hullLvl, 0, HULL_COSTS.length, 0); out.boss = num(out.boss, 0, 1e6, 0); out.tide = num(out.tide, 0, 9, 0);
  out.stock = pile(p.stock); if (!waters(out).includes(out.water)) out.water = WATER_ORDER[out.unlocked - 1];
  out.mends = repairMends(p.mends); if (Number.isFinite(p.stats?.mended)) out.stats.mended = p.stats.mended;
  out.voyage = repairVoyage(p.voyage, out); out.v = VERSION; return out;
}
/** The ship starts out neat. Every repair leaves a mark: odd boards over old holes and squares of cloth on the sails. */
export const MAX_BOARDS = 20, MAX_CLOTHS = 14;
/** Nail boards over a hole. a: metres from midships. s: which side. kinds: whose planks they were ('odd' is harbour timber). */
export function mendHull(p, hole, kinds) {
  const n = p.stats.mended = (p.stats.mended || 0) + 1, r = (k) => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; // the same for the same repair, so a saved ship looks the same next time
  const b = { a: Math.round((hole ? hole.a : r(1) * 13 - 7) * 10) / 10, s: hole ? hole.s : r(2) < 0.5 ? 1 : -1, v: Math.round((0.6 + r(3) * 0.26) * 100) / 100, r: Math.round((r(4) - 0.5) * 60) / 100, k: kinds.slice(0, 3) };
  p.mends.hull = p.mends.hull.filter((o) => o.s !== b.s || Math.abs(o.a - b.a) > 2.3 || Math.abs(o.v - b.v) > 0.16); p.mends.hull.push(b); // new boards replace any they would cover
  if (p.mends.hull.length > MAX_BOARDS) p.mends.hull.shift();
  // and a few whole planks along the hull are swapped out for good
  for (let i = 0; i < kinds.length; i++) { const at = Math.floor(r(5 + i) * p.hullPlanks.length); if (p.hullPlanks[at] === 'own') p.hullPlanks[at] = kinds[i]; }
}
export function mendSails(p, n = 1) { p.mends.sails = Math.min(MAX_CLOTHS, p.mends.sails + n); }
/** The harbour puts right what the voyage broke, with whatever timber and cloth it has. */
export function mendHome(p, ship, lost) {
  const n = lost ? 5 : Math.max(0, Math.ceil((ship.maxHull - ship.hull) / 1.5 - 0.2)); for (let i = 0; i < n; i++) mendHull(p, lost ? null : ship.holes[i], ['odd', 'odd']);
  mendSails(p, lost ? 2 : Math.floor((ship.torn || 0) / 5));
}
const repairMends = (m) => { const ok = ['odd', ...KINDS]; return { hull: (Array.isArray(m?.hull) ? m.hull : []).filter((b) => b && [b.a, b.v, b.r].every(Number.isFinite) && Math.abs(b.s) === 1 && Array.isArray(b.k) && b.k.length && b.k.every((k) => ok.includes(k))).slice(-MAX_BOARDS), sails: Number.isFinite(m?.sails) ? Math.min(MAX_CLOTHS, Math.max(0, Math.floor(m.sails))) : 0 }; };
export const planks = (p) => Object.values(p.stock).reduce((a, b) => a + b, 0);
export const maxHull = (p) => 10 + p.hullLvl * 1.5;
/** Spend planks. Each one is nailed onto the hull in its own colour. */
export function spend(p, n) {
  if (planks(p) < n) return false;
  const used = []; while (n > 0) { const k = Object.keys(p.stock).sort((a, b) => p.stock[b] - p.stock[a])[0]; p.stock[k]--; if (!p.stock[k]) delete p.stock[k]; used.push(k); n--; }
  // Fill bare spots first, scattered along the hull.
  const N = p.hullPlanks.length; let i = (used.length * 37 + p.stats.planks * 11) % N;
  for (const k of used) { let tries = 0; while (tries++ < N && p.hullPlanks[i] !== 'own') i = (i + 1) % N; p.hullPlanks[i] = k; i = (i + 47) % N; }
  return true;
}
export function build(p, key) {
  const part = PARTS[key]; if (!part || !p.won.includes(key) || p.built.includes(key) || !spend(p, part.cost)) return false;
  p.built.push(key); p.fit[part.slot] = key; return true;
}
export function fitPart(p, slot, key) { if (key && (!p.built.includes(key) || PARTS[key].slot !== slot)) return false; p.fit[slot] = key; return true; }
export function thicken(p) { const c = HULL_COSTS[p.hullLvl]; if (c === undefined || !spend(p, c)) return false; p.hullLvl++; return true; }
// ---- the campaign with friends. Every player has their own captain for it, and these write each voyage into that captain's log.
/** A captain is beaten. The next water opens for everyone who was there. water: null on the Long Way Round. */
export function bankCaptain(p, kind, water) {
  p.beaten[kind] = (p.beaten[kind] || 0) + 1; const at = WATER_ORDER.indexOf(water); if (at < 0 || at > 3 || at + 2 <= p.unlocked) return null;
  p.unlocked = at + 2; return WATER_ORDER[at + 1];
}
/** The end of a voyage, home or lost. Everyone brings home the whole hold: planks aren't shared out, so nobody loses by helping. Returns the parts that are new. */
export function bankVoyage(p, { how, hold, parts, planks: n }, ship) {
  const home = how === 'home'; let fresh = []; p.voyage = null; p.stats.voyages++; mendHome(p, ship, !home); if (!home) { p.stats.lost++; return fresh; }
  for (const k of KINDS) if (hold[k]) p.stock[k] = (p.stock[k] || 0) + hold[k]; p.stats.planks += n;
  fresh = [...new Set(parts)].filter((k) => PARTS[k] && !p.won.includes(k)); p.won.push(...fresh); return fresh;
}
/** Only real planks and parts, whatever a friend's computer says was in the hold. */
export function cleanHaul(r) { const hold = pile(r?.hold); return { how: r?.how === 'home' ? 'home' : 'lost', hold, planks: Object.values(hold).reduce((a, b) => a + b, 0), lost: 0, parts: (Array.isArray(r?.parts) ? r.parts : []).filter((k) => Object.hasOwn(PARTS, k)) }; }
/** A captain for the campaign with friends. The lessons aren't given twice. */
export function newCrewCaptain(solo) { const p = newProfile(); if (solo?.taught?.done) p.taught = { ...solo.taught }; return p; }
/** Take your own captain along: a copy, so the one at home is left as they were. */
export const copyCaptain = (solo) => repair({ ...JSON.parse(JSON.stringify(solo)), voyage: null });
export const waters = (p) => WATER_ORDER.slice(0, p.unlocked).concat(p.boss ? ['open'] : []);
