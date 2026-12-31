// Freezes a whole game in progress into plain data and brings it back, so a friend
// whose copy has drifted can be put right. Things that point at each other still do.
import { World } from '../sim/world.js'; import { Sea } from '../sim/waves.js'; import { Battle, Fleet } from '../sim/match.js'; import { rng } from '../sim/util.js';

const KINDS = { World, Sea, Battle, Fleet }, SKIP = new Set(['me', 'events']); // these belong to one screen
const ODD = { NaN, Infinity, '-Infinity': -Infinity };

export function freeze(root) {
  const ids = new Map(), out = [];
  const put = (v) => {
    if (v === undefined) return { u: 1 }; if (typeof v === 'number' && !Number.isFinite(v)) return { n: String(v) }; if (v === null || typeof v !== 'object' && typeof v !== 'function') return v;
    if (typeof v === 'function') { if (v.save) return { r: v.save() }; throw new Error('a function in the game state'); }
    if (ids.has(v)) return { o: ids.get(v) }; const id = out.length; ids.set(v, id); out.push(null);
    if (Array.isArray(v)) out[id] = v.map(put); else { const kind = Object.keys(KINDS).find((k) => v.constructor === KINDS[k]), d = {}; for (const k of Object.keys(v)) if (!SKIP.has(k)) d[k] = put(v[k]); out[id] = kind ? { d, k: kind } : { d }; }
    return { o: id };
  };
  put(root); return out;
}
export function thaw(list) {
  if (!Array.isArray(list) || !list.length) throw new Error('empty snapshot');
  const made = list.map((x) => (Array.isArray(x) ? [] : x?.k ? Object.create((Object.hasOwn(KINDS, x.k) ? KINDS[x.k] : Object).prototype) : {}));
  // Names in here go straight onto the screen, so text can't hold markup.
  const get = (v) => { if (typeof v === 'string') return v.replace(/[<>&]/g, ''); if (v === null || typeof v !== 'object') return v; if ('o' in v) return made[v.o]; if ('u' in v) return undefined; if ('n' in v) return ODD[v.n]; const r = rng(0); r.load(v.r); return r; };
  list.forEach((x, i) => { if (Array.isArray(x)) for (const v of x) made[i].push(get(v)); else for (const k of Object.keys(x.d)) if (k !== '__proto__') made[i][k] = get(x.d[k]); });
  for (const m of made) if (m instanceof World) { m.events = []; m.me = m.player; }
  return made[0];
}
