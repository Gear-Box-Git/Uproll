// Saves and settings. Keeps a second copy so one bad write can't lose a career.
import { newProfile, repair } from './sim/profile.js';
const K = 'uproll.save', B = 'uproll.backup', S = 'uproll.settings';
const get = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
export const DEFAULTS = { music: 0.7, sfx: 0.85, calm: false, shake: true, dial: true, autolook: true, sens: 1, invert: false, quality: 'high', full: true, coop: false, rumble: true, mouse: true, easy: false, keys: null };
export const loadSettings = () => ({ ...DEFAULTS, ...(get(S) || {}) });
export const saveSettings = (s) => { try { localStorage.setItem(S, JSON.stringify(s)); } catch { /* full or blocked */ } };
export const hasSave = () => !!(get(K) || get(B));
export const loadProfile = () => { const ok = (q) => q && typeof q === 'object' && !Array.isArray(q) && q.stats, a = get(K), b = get(B), p = ok(a) ? a : ok(b) ? b : a || b; return p ? repair(p) : newProfile(); };
export function saveProfile(p) { try { const old = localStorage.getItem(K); if (old) localStorage.setItem(B, old); localStorage.setItem(K, JSON.stringify(p)); return true; } catch { return false; } }
export const wipe = () => { try { localStorage.removeItem(K); localStorage.removeItem(B); } catch { /* nothing to clear */ } };
