// Measures the sound. node tools/levels.mjs [music|fx|mask|load|clicks|quiet] [tune or minutes]
import { open } from './shot.mjs'; const [, , want, arg] = process.argv, T0 = Date.now(); const { b, p } = await open(); const n = (x, d = 1) => (typeof x === 'number' ? x.toFixed(d) : String(x)), row = (...c) => console.log(c.map((x, i) => (i ? String(x).padStart(8) : String(x).padEnd(18))).join(' '));
try { await p.addScriptTag({ path: 'build/listen.js' }); const get = (j, a) => p.evaluate(([j, a]) => listen(j, a), [j, a]), on = (j) => !want || want === j;
  if (on('music')) { row('music', 'peak', 'clipped', 'LUFS', 'loudest', 'centre Hz', '>5k %', 'DC', 'x speed'); for (const r of await get('music', arg)) row(r.name, n(r.peak, 2), r.over, n(r.lufs), n(r.max), n(r.mid, 0), n(r.hi, 2), n(r.dc, 5), n(r.speed, 0)); }
  if (on('fx')) { row('effect', 'peak', 'clipped', 'loudest', 'centre Hz', '>5k %', 'DC', 'length'); for (const r of await get('fx')) row(r.name, n(r.peak, 2), r.over, n(r.max), n(r.mid, 0), n(r.hi, 1), n(r.dc, 5), n(r.len, 2)); }
  if (on('mask')) { row('over the music', 'tune', 'best dB', 'at Hz', 'clear', 'side dB'); for (const r of await get('mask')) row(r.name, r.tune.slice(0, 8), n(r.best), n(r.at, 0), r.clear, n(r.side)); }
  if (on('clicks')) { row('note edges', 'start', 'end', 'peak'); for (const r of await get('clicks')) row(r.name, n(r.start, 2), n(r.end, 2), n(r.peak, 2)); }
  if (on('quiet')) console.log('quiet', JSON.stringify(await get('quiet'))); if (on('load')) console.log('load', JSON.stringify(await get('load', want ? +arg || 5 : 1)));
} finally { await b.close(); } console.log(`took ${((Date.now() - T0) / 1000).toFixed(0)} s`);
