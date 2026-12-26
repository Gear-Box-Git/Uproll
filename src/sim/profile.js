// What a captain keeps between voyages, and everything the harbour can do.
import { PARTS, HULL_COSTS, WATER_ORDER, SLOTS, RIVALS, CAPTAINS, BOSS, PLAYER } from './data.js';

export const HULL_PLANKS = 132;
export const VERSION = 1;

export function newProfile() {
  return {
    v: VERSION, stock: {}, won: ['ladle'], built: [], fit: { bow: null, guns: null, keel: null }, hullLvl: 0,
    hullPlanks: Array.from({ length: HULL_PLANKS }, () => 'own'), unlocked: 1, water: 'nursery', beaten: {}, boss: 0, tide: 0,
    taught: {}, voyage: null, seen: {}, stats: { voyages: 0, sunk: 0, claimed: 0, lost: 0, planks: 0, fired: 0, hits: 0, time: 0, best: 0, bounces: 0 },
  };
}
const KINDS = [...Object.values(RIVALS).map((r) => r.plank), BOSS.plank];
/** Only known kinds of plank, in whole numbers. */
const pile = (from) => { const o = {}; for (const k of KINDS) { const n = Math.floor(from?.[k]); if (n > 0 && Number.isFinite(n)) o[k] = n; } return o; };
/** A saved voyage that makes no sense is dropped. You wake up in harbour with everything else intact. */
function repairVoyage(v, p, num) {
  if (!v || typeof v !== 'object' || !WATER_ORDER.includes(v.water) || !waters(p).includes(v.route) || (v.route !== 'open' && v.route !== v.water)) return null;
  const top = maxHull(p), fin = (n, f) => (Number.isFinite(n) ? n : f); return { route: v.route, water: v.water, leg: num(v.leg, 0, 1e4, 0), hull: Math.min(top, Math.max(1, fin(v.hull, top))), sails: Math.max(0, fin(v.sails, PLAYER.sails)), guns: Math.max(0, fin(v.guns, PLAYER.gunHp)), hold: pile(v.hold), parts: (Array.isArray(v.parts) ? v.parts : []).filter((k) => Object.hasOwn(PARTS, k)), ...(['claimed', 'sunk'].includes(v.over) ? { over: v.over } : {}) };
}
/** Bring an old or damaged save up to date without losing what is good in it. */
export function repair(p) {
  const d = newProfile(); if (!p || typeof p !== 'object') return d;
  const out = { ...d, ...p, stats: { ...d.stats }, taught: { ...(p.taught || {}) }, seen: { ...(p.seen || {}) }, beaten: {}, fit: { ...d.fit, ...(p.fit || {}) } };
  const once = (list, f) => [...new Set((Array.isArray(list) ? list : f).filter((k) => Object.hasOwn(PARTS, k)))]; out.won = once(p.won, d.won); out.built = once(p.built, []);
  for (const k in d.stats) if (Number.isFinite(p.stats?.[k])) out.stats[k] = p.stats[k]; for (const k in CAPTAINS) if (p.beaten?.[k] > 0) out.beaten[k] = p.beaten[k];
  if (!out.won.includes('ladle')) out.won.push('ladle');
  for (const s of SLOTS) if (out.fit[s] && (!PARTS[out.fit[s]] || !out.built.includes(out.fit[s]))) out.fit[s] = null;
  out.hullPlanks = Array.isArray(p.hullPlanks) && p.hullPlanks.length === HULL_PLANKS ? p.hullPlanks.map((k) => (KINDS.includes(k) ? k : 'own')) : d.hullPlanks;
  const num = (v, a, b, f) => (Number.isFinite(v) ? Math.min(b, Math.max(a, Math.floor(v))) : f);
  out.unlocked = num(out.unlocked, 1, 5, 1); out.hullLvl = num(out.hullLvl, 0, HULL_COSTS.length, 0); out.boss = num(out.boss, 0, 1e6, 0); out.tide = num(out.tide, 0, 9, 0);
  out.stock = pile(p.stock); if (!waters(out).includes(out.water)) out.water = WATER_ORDER[out.unlocked - 1];
  out.voyage = repairVoyage(p.voyage, out, num); out.v = VERSION; return out;
}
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
export const waters = (p) => WATER_ORDER.slice(0, p.unlocked).concat(p.boss ? ['open'] : []);
