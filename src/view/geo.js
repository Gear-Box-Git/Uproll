// Builds coloured low-poly meshes from simple pieces and merges them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared } from './materials.js';

const _c = new THREE.Color();
export function paint(g, color) {
  g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1'); _c.set(color); const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([_c.r, _c.g, _c.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
export class Kit {
  constructor() { this.parts = []; }
  add(g, color, { p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1], smooth = false } = {}) {
    g = paint(g, color); if (!smooth) g.computeVertexNormals();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s]))); g.applyMatrix4(m); this.parts.push(g); return this;
  }
  box(w, h, d, color, o) { return this.add(new THREE.BoxGeometry(w, h, d), color, o); }
  cyl(a, b, h, color, o = {}) { return this.add(new THREE.CylinderGeometry(a, b, h, o.seg || 8), color, o); }
  ball(rad, color, o = {}) { return this.add(new THREE.IcosahedronGeometry(rad, o.det ?? 2), color, o); }
  cone(rad, h, color, o = {}) { return this.add(new THREE.ConeGeometry(rad, h, o.seg || 8), color, o); }
  dome(rad, color, o = {}) { return this.add(new THREE.SphereGeometry(rad, o.seg || 12, 6, 0, Math.PI * 2, 0, o.cut || Math.PI / 2), color, o); }
  /** A straight spar between two points. */
  spar(a, b, r0, r1, color, seg = 6) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), L = d.length(); const g = paint(new THREE.CylinderGeometry(r1, r0, L, seg), color); g.computeVertexNormals();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.applyMatrix4(new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1))); this.parts.push(g); return this;
  }
  /** Loose triangles: [[ax,ay,az],[b],[c]] each with a colour. */
  tris(list) {
    const pos = [], col = []; for (const [a, b, c, color] of list) { pos.push(...a, ...b, ...c); _c.set(color); for (let i = 0; i < 3; i++) col.push(_c.r, _c.g, _c.b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); this.parts.push(g); return this;
  }
  quad(a, b, c, d, color) { return this.tris([[a, b, c, color], [a, c, d, color]]); }
  geometry() { return mergeGeometries(this.parts, false); }
  mesh(mat = shared, shadow = true) { const m = new THREE.Mesh(this.geometry(), mat); m.castShadow = m.receiveShadow = shadow; return m; }
}

/** Hull shape. u: 0 stern to 1 bow. v: 0 keel to 1 rail. Returns half width, height, and z. */
export function hullForm({ len, beam, depth = 1.5, rail = 2.5, sheerBow = 1.6, sheerStern = 0.7, stern = 0.72, fine = 1.7, rake = 2.4, tuck = 0.45, sternRake = 0.9 }) {
  return (u, v) => {
    const plan = u < 0.42 ? stern + (1 - stern) * Math.sin((u / 0.42) * Math.PI / 2) : Math.pow(Math.max(0, 1 - Math.pow((u - 0.42) / 0.58, fine * 1.25)), 0.85);
    const sec = tuck + (1 - tuck) * Math.pow(v, 0.62); const top = rail + sheerBow * Math.pow(Math.max(0, (u - 0.35) / 0.65), 2) + sheerStern * Math.pow(Math.max(0, (0.4 - u) / 0.4), 2);
    const y = -depth + (top + depth) * v; const w = Math.max(0, beam / 2 * plan * sec);
    const z = -len / 2 + len * u + rake * (v - 0.7) * Math.pow(u, 4) - sternRake * (v - 0.7) * Math.pow(1 - u, 4);
    return [w, y, z];
  };
}
/** Planked hull with rail, bulwark and deck. colourAt(row, plankIndex, side) picks each plank. */
export function buildHull(kit, form, { rows = 7, stations = 26, colourAt, seam = '#6b3a2c', seamH = 0.07, rail = '#f7ead0', railW = 0.42, railH = 0.34, deck = '#dba163', deckDrop = 0.95, inner = null, plankLen = 3, transom = null, deckV = null, vs: V = null, even = () => false }) {
  V ??= Array.from({ length: rows + 1 }, (_, i) => i / rows); const T = []; const P = (side, u, v, inset = 0) => { const [w, y, z] = form(u, v); return [side * Math.max(0, w - inset), y, z]; };
  const face = (side, a, b, c, d, col) => { if (side < 0) T.push([a, b, c, col], [a, c, d, col]); else T.push([a, c, b, col], [a, d, c, col]); };
  let id = 0; for (const side of [1, -1]) for (let r = 0; r < rows; r++) {
    const v0 = V[r], v1 = V[r + 1]; const vs = v0 + seamH / 4.2; let next = (r * 7) % plankLen, col = colourAt(r, id++, side);
    for (let i = 0; i < stations; i++) {
      if (i >= next && i > 0) { col = colourAt(r, id++, side); next = even(r) ? i + 1 : i + plankLen + ((r * 5 + i * 3) % 3) - 1; }
      const u0 = i / stations, u1 = (i + 1) / stations;
      face(side, P(side, u0, vs), P(side, u1, vs), P(side, u1, v1), P(side, u0, v1), col);
      if (seam) face(side, P(side, u0, v0), P(side, u1, v0), P(side, u1, vs), P(side, u0, vs), seam);
    }
  }
  for (let r = 0; r < rows; r++) { const v0 = V[r], v1 = V[r + 1]; const c = transom || colourAt(r, 90 + r, 1); const a = P(1, 0, v0), b = P(1, 0, v1), cc = P(-1, 0, v1), d = P(-1, 0, v0); T.push([a, d, cc, c], [a, cc, b, c]); }
  const dv = (u) => { const y1 = form(u, 1)[1], y0 = form(u, 0)[1]; return deckV ?? 1 - deckDrop / (y1 - y0); };
  const deckPt = (s, u) => { const v = dv(u), [w, y, z] = form(u, v); return [s * Math.max(0, w - 0.2), y, z]; };
  for (let i = 0; i < stations; i++) {
    const u0 = i / stations, u1 = (i + 1) / stations; const c = i % 2 ? deck : deck;
    const a = deckPt(1, u0), b = deckPt(1, u1), cc = deckPt(-1, u1), d = deckPt(-1, u0); T.push([a, cc, b, c], [a, d, cc, c]);
    for (const s of [1, -1]) { const ic = inner || colourAt(rows - 1, 200 + Math.floor(i / 3) * 2 + (s > 0 ? 0 : 1), s); const p0 = deckPt(s, u0), p1 = deckPt(s, u1), q1 = P(s, u1, 1, 0.2), q0 = P(s, u0, 1, 0.2); face(-s, p0, p1, q1, q0, ic);
      // rail: a cap with thickness
      const o = railW / 2; const R = (u, off, h) => { const [w, y, z] = form(u, 1); return [s * Math.max(0, w - 0.1 + off), y + h, z]; };
      face(s, R(u0, o, 0), R(u1, o, 0), R(u1, o, railH), R(u0, o, railH), rail); face(s, R(u0, o, railH), R(u1, o, railH), R(u1, -o, railH), R(u0, -o, railH), rail); face(-s, R(u0, -o, 0), R(u1, -o, 0), R(u1, -o, railH), R(u0, -o, railH), rail);
      face(-s, R(u0, o, 0), R(u1, o, 0), R(u1, -o, 0), R(u0, -o, 0), rail);
    }
  }
  const [w0, y0, z0] = form(0, 1); kit.tris(T); kit.box(w0 * 2 + railW * 0.7, railH, railW, rail, { p: [0, y0 + railH / 2, z0] });
  const [, yb, zb] = form(1, 1); kit.box(railW, railH * 1.25, railW * 1.5, rail, { p: [0, yb + railH * 0.6, zb - 0.1] });
  return { deckY: (u) => { const v = dv(u); return form(u, v)[1]; }, deckHalf: (u) => Math.max(0, form(u, dv(u))[0] - 0.2) };
}
