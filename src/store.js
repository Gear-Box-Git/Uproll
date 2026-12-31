// Saves and settings. Keeps a second copy so one bad write can't lose a career.
import { newProfile, repair } from './sim/profile.js'; import { WATER_ORDER, PARTS } from './sim/data.js'; import { KEYS } from './input.js';
const K = 'uproll.save', B = 'uproll.backup', S = 'uproll.settings', CREW = ['uproll.crew', 'uproll.crew.backup']; // the captain who sails with friends has a save of their own
const KINDS = ['snipe', 'kettle', 'comb', 'hush', 'bakery', 'nocturne'];
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
const get = (k) => { try { return obj(JSON.parse(localStorage.getItem(k))); } catch { return null; } };
export const DEFAULTS = { music: 0.7, sfx: 0.85, calm: false, shake: true, aim: true, autolook: true, sens: 1, invert: false, quality: 'high', full: true, coop: false, rumble: true, mouse: true, easy: false, name: '', keys: null };
const RANGE = { music: [0, 1], sfx: [0, 1], sens: [0.4, 2.4] };
/** Keep each setting only if it makes sense, so a damaged file can't stop the game starting. */
export function cleanSettings(raw) {
  const s = { ...DEFAULTS }, r = obj(raw) || {}; for (const k in DEFAULTS) { const v = r[k], d = DEFAULTS[k]; if (RANGE[k]) { if (Number.isFinite(v)) s[k] = Math.min(RANGE[k][1], Math.max(RANGE[k][0], v)); } else if (k === 'name') s.name = typeof v === 'string' ? v.slice(0, 16) : ''; else if (typeof d === 'boolean' && typeof v === 'boolean') s[k] = v; }
  if (['low', 'medium', 'high'].includes(r.quality)) s.quality = r.quality; const ks = obj(r.keys); if (ks && Object.keys(KEYS).every((a) => Array.isArray(ks[a]) && ks[a].length === 2 && ks[a].every((c) => typeof c === 'string') && ks[a].some(Boolean))) s.keys = Object.fromEntries(Object.keys(KEYS).map((a) => [a, [...ks[a]]])); return s;
}
export const loadSettings = () => cleanSettings(get(S));
export const saveSettings = (s) => { try { localStorage.setItem(S, JSON.stringify(s)); } catch { /* full or blocked */ } };
export const hasSave = () => !!(get(K) || get(B));
/** A voyage that can't be trusted is dropped. The ship and planks at home are kept. */
export function cleanVoyage(v) {
  if (!obj(v) || !obj(v.hold) || ![...WATER_ORDER, 'open'].includes(v.route) || !WATER_ORDER.includes(v.water)) return null; for (const k of ['leg', 'hull', 'sails', 'guns']) if (!Number.isFinite(v[k]) || v[k] < 0) return null;
  const hold = {}; for (const k of KINDS) if (Number.isFinite(v.hold[k]) && v.hold[k] > 0) hold[k] = Math.floor(v.hold[k]); return { ...v, leg: Math.floor(v.leg), hold, parts: (Array.isArray(v.parts) ? v.parts : []).filter((k) => PARTS[k]) };
}
export function loadProfile([K1, B1] = [K, B]) { const ok = (q) => obj(q) && q.stats, a = get(K1), b = get(B1), p = ok(a) ? a : ok(b) ? b : a || b; if (!p) return newProfile(); const out = repair(p); out.taught = obj(out.taught) || {}; out.beaten = obj(out.beaten) || {}; out.seen = obj(out.seen) || {}; out.won = [...new Set(out.won)]; for (const k in out.stats) if (!Number.isFinite(out.stats[k])) out.stats[k] = 0; for (const k in out.stock) if (!KINDS.includes(k)) delete out.stock[k]; out.voyage = cleanVoyage(out.voyage); return out; }
export const hasCrew = () => !!(get(CREW[0]) || get(CREW[1])), loadCrew = () => loadProfile(CREW), saveCrew = (p) => saveProfile(p, CREW);
export function saveProfile(p, [K1, B1] = [K, B]) { try { const old = localStorage.getItem(K1); if (old) localStorage.setItem(B1, old); localStorage.setItem(K1, JSON.stringify(p)); return true; } catch { return false; } }
export const wipe = () => { try { localStorage.removeItem(K); localStorage.removeItem(B); } catch { /* nothing to clear */ } };
