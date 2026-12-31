// The home island. Ships steer around it, and it is solid if they reach it anyway.
import { clamp, angDiff, forward } from './util.js';

/** The shore at the waterline, as an oval around the light: half-widths, and how far its middle sits off the light. */
export const LAND = { rx: 37, rz: 25, cz: 2 };
const BERTH = 9, STEPS = [1, 0.5, 0, -0.5, -1];

/** Turn a rival along the shore if the way ahead runs into it. Called last, so it has the final say on the helm. */
export function skirt(L, s, t) {
  const d = s.def, a = LAND.rx + d.beam / 2 + BERTH, c = LAND.rz + d.beam / 2 + BERTH, f = forward(s.heading);
  const x = (s.x - L.x) / a, z = (s.z - L.z - LAND.cz) / c, q = Math.hypot(x, z), fx = f.x / a, fz = f.z / c;
  let hx = x, hz = z, k = 1;
  if (q > 1) { // where the bow line meets the shore, if it does, and whether that is close enough to matter
    const A = fx * fx + fz * fz, B = x * fx + z * fz, D = B * B - A * (q * q - 1); if (B >= 0 || D < 0) return;
    const far = (-B - Math.sqrt(D)) / A, reach = d.len / 2 + 1.4 * d.speed / d.turn; if (far > reach) return;
    k = 1 - far / reach; hx += fx * far; hz += fz * far;
  }
  const out = Math.atan2(hx / a, hz / c), off = angDiff(out, s.heading);
  // Pick a way round and keep to it, or a ship heading straight in would dither.
  if (!s.ai.round || t - s.ai.roundT > 2) s.ai.round = Math.sign(off) || 1; s.ai.roundT = t;
  const want = Math.PI / 2 - (q < 1 ? Math.min(0.7, (1 - q) * 4) : 0); if (Math.abs(off) < want) return;
  const helm = clamp(angDiff(s.heading, out + s.ai.round * want) * 2.5, -1, 1);
  s.steer += (helm - s.steer) * Math.min(1, 0.35 + k * 1.5); s.ai.throttle *= 1 - 0.35 * k;
}

/** The shore is solid: move a ship off it, take the way off her and swing her along it. */
export function ground(L, s, dt) {
  const a = LAND.rx + s.def.beam / 2, c = LAND.rz + s.def.beam / 2;
  for (let n = 0; n < 6; n++) {
    const f = forward(s.heading); let deep = 1, X = 0, Z = 0;
    for (const u of STEPS) { const x = s.x + f.x * u * s.def.len / 2 - L.x, z = s.z + f.z * u * s.def.len / 2 - L.z - LAND.cz, q = Math.hypot(x / a, z / c); if (q < deep) { deep = q; X = x; Z = z; } }
    if (deep > 0.9999) return;
    if (deep < 0.01) { X = -f.x; Z = -f.z; deep = Math.hypot(X / a, Z / c); }
    const gx = X / (a * a * deep), gz = Z / (c * c * deep), g = Math.hypot(gx, gz), nx = gx / g, nz = gz / g, push = (1 - deep) / g;
    s.x += nx * push; s.z += nz * push;
    const into = -(f.x * nx + f.z * nz);
    if (!n && into > 0 && s.state !== 'sunk') { const off = angDiff(Math.atan2(nx, nz), s.heading), side = s.ai.round || Math.sign(off) || 1; s.speed *= Math.exp(-4 * into * dt); s.heading += clamp(angDiff(s.heading, Math.atan2(nx, nz) + side * Math.PI / 2), -1, 1) * 1.2 * dt; }
  }
}
