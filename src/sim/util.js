// Small maths helpers shared by the simulation. No rendering code in src/sim.
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Shortest signed angle from a to b. */
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dist2d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
/** Seedable random source so a fight can be replayed exactly in tests. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  const r = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  r.save = () => s; r.load = (v) => { s = v; };
  r.range = (a, b) => a + (b - a) * r();
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.gauss = () => (r() + r() + r() + r() - 2) * 0.9;
  return r;
}
// Heading 0 points at +z. Positive heading turns to port (+x).
export const forward = (h) => ({ x: Math.sin(h), z: Math.cos(h) });
export const portDir = (h) => ({ x: Math.cos(h), z: -Math.sin(h) });
export const PORT = 1, STARBOARD = -1;
