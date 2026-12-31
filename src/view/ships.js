// Every ship in the game, built from code. Port is +x, the bow is +z.
import * as THREE from 'three';
import { Kit, hullForm, buildHull } from './geo.js';
import { shared, sharedDouble, C, PLANKS, toon } from './materials.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _c = new THREE.Color();

/** A cloth surface that tears away in jagged pieces. fn(s,t) gives points, col(s,t) colours. */
export function makeSail(fn, col, { nx = 10, ny = 12, seed = 1, mat = sharedDouble } = {}) {
  const pts = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) pts.push(...fn(i / nx, j / ny));
  const idx = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setIndex(idx); g.computeVertexNormals(); g = g.toNonIndexed();
  const N = idx.length / 3, order = [], h = (a, b) => { const x = Math.sin(a * 127.1 + b * 311.7 + seed * 74.7) * 43758.5; return x - Math.floor(x); };
  const wounds = [0, 1, 2, 3].map((k) => [0.12 + 0.76 * h(k, 1), 0.15 + 0.85 * h(k, 2)]);
  for (let k = 0; k < N; k++) { const q = k >> 1, i = q % nx, j = Math.floor(q / nx), s = (i + 0.5) / nx, t = (j + 0.5) / ny; let d = 9; wounds.forEach((w, n) => { d = Math.min(d, Math.hypot(s - w[0], t - w[1]) + n * 0.09); }); order.push([d + 0.12 * h(k, 5) - t * 0.14, k, s, t]); }
  order.sort((a, b) => b[0] - a[0]);
  const P = g.attributes.position.array, M = g.attributes.normal.array, p2 = new Float32Array(P.length), n2 = new Float32Array(P.length), c2 = new Float32Array(P.length);
  order.forEach(([, k, s, t], o) => { p2.set(P.subarray(k * 9, k * 9 + 9), o * 9); n2.set(M.subarray(k * 9, k * 9 + 9), o * 9); _c.set(col(s, t)); for (let v = 0; v < 3; v++) c2.set([_c.r, _c.g, _c.b], o * 9 + v * 3); });
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(p2, 3)); out.setAttribute('normal', new THREE.BufferAttribute(n2, 3)); out.setAttribute('color', new THREE.BufferAttribute(c2, 3));
  const m = new THREE.Mesh(out, mat); m.castShadow = m.receiveShadow = true;
  m.userData.dye = (col2) => { order.forEach(([, , s, t], o) => { _c.set(col2(s, t)); for (let v = 0; v < 3; v++) c2.set([_c.r, _c.g, _c.b], o * 9 + v * 3); }); out.attributes.color.needsUpdate = true; };
  m.userData.tear = (u) => { out.setDrawRange(0, Math.round(N * (1 - u)) * 3); }; return m;
}
const squareSail = (top, bot, h, bulge, color, patches = [], seed = 1) => makeSail((s, t) => {
  const x = (s - 0.5) * (top + (bot - top) * t), belly = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.68 + 0.07)), 0.8);
  const side = 1 - Math.pow(Math.abs(s - 0.5) * 2, 2.4) * 0.55; const lift = t * t * (1 - Math.pow((s - 0.5) * 2, 2)) * h * 0.09;
  return [x, -h * t + lift, bulge * belly * side];
}, (s, t) => { for (const [s0, s1, t0, t1, c] of patches) if (s > s0 && s < s1 && t > t0 && t < t1) return c; return color; }, { seed });
const triSail = (a, b, c, bulge, color, stripe = null, seed = 1, n = 12) => makeSail((s, t) => {
  // a: head, b: tack, c: clew
  const p = [0, 1, 2].map((i) => (a[i] * (1 - t) + b[i] * t) * (1 - s) + (a[i] * (1 - t) + c[i] * t) * s); p[0] += bulge * Math.sin(Math.PI * s) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)); return p;
}, (s, t) => (stripe ? stripe(s, t) : color), { nx: 8, ny: n, seed });

/** One sailor: a bell of a coat, a big round head and arms that swing from the shoulder. Eyes look along +z. */
export function sailor({ top = C.red, hat = C.navy, skin = C.skin1, style = 'cap', brim = null, scale = 1, sash = null }) {
  const k = new Kit(), dark = '#1b1838';
  k.cyl(0.27, 0.56, 1.12, top, { seg: 10, p: [0, 0.56, 0] }).ball(0.47, skin, { p: [0, 1.46, 0], smooth: true });
  if (sash) k.cyl(0.44, 0.49, 0.16, sash, { seg: 10, p: [0, 0.46, 0] });
  for (const s of [1, -1]) k.ball(0.065, dark, { p: [s * 0.17, 1.46, 0.43], det: 1 }).ball(0.1, skin, { p: [s * 0.46, 1.42, 0], det: 1 });
  k.ball(0.085, skin, { p: [0, 1.36, 0.47], det: 1 });
  if (style === 'cap') k.dome(0.52, hat, { p: [0, 1.55, 0], seg: 10 }).cyl(0.535, 0.535, 0.15, hat, { p: [0, 1.6, 0], seg: 10 });
  if (style === 'bun') k.dome(0.52, hat, { p: [0, 1.5, -0.06], seg: 10, cut: 1.7 }).ball(0.27, hat, { p: [0, 2.16, -0.1], det: 1 });
  if (style === 'hair') k.dome(0.53, hat, { p: [0, 1.52, -0.05], seg: 9, cut: 1.65 }).ball(0.2, hat, { p: [0.34, 1.68, 0.24], det: 1 }).ball(0.16, hat, { p: [-0.1, 1.8, 0.34], det: 1 });
  if (style === 'quiff') k.dome(0.53, hat, { p: [0, 1.52, -0.05], seg: 9, cut: 1.65 }); if (style === 'quiff') for (let i = 0; i < 4; i++) k.ball(0.3 - i * 0.035, hat, { p: [0, 2.0 + i * 0.26, 0.16 + Math.sin(i * 0.9) * 0.2], det: 1 });
  if (style === 'wide') k.cyl(0.88, 0.9, 0.09, hat, { p: [0, 1.72, 0], seg: 12 }).cyl(0.36, 0.46, 0.42, hat, { p: [0, 1.95, 0], seg: 10 }).cyl(0.475, 0.475, 0.12, brim || C.yellow, { p: [0, 1.82, 0], seg: 10 });
  if (style === 'tall') k.cyl(0.66, 0.66, 0.08, hat, { p: [0, 1.74, 0], seg: 11 }).cyl(0.48, 0.4, 0.95, hat, { p: [0, 2.2, 0], seg: 10 }).cyl(0.435, 0.425, 0.16, brim || C.gold, { p: [0, 1.88, 0], seg: 10 });
  if (style === 'chef') k.cyl(0.46, 0.43, 0.32, hat, { p: [0, 1.82, 0], seg: 10 }).ball(0.5, hat, { p: [0, 2.16, 0], s: [1.08, 0.68, 1.08], det: 1 });
  if (style === 'crown') k.dome(0.52, C.brownD, { p: [0, 1.5, -0.05], seg: 10, cut: 1.65 }).cyl(0.5, 0.43, 0.26, hat, { p: [0, 1.98, 0], seg: 10 }); if (style === 'crown') for (let i = 0; i < 5; i++) k.cone(0.15, 0.34, hat, { p: [Math.sin(i * 1.257) * 0.42, 2.22, Math.cos(i * 1.257) * 0.42], seg: 4 });
  if (style === 'hood') k.dome(0.56, hat, { p: [0, 1.46, -0.07], seg: 9, cut: 1.62 }).cone(0.44, 0.85, hat, { p: [0, 2.2, -0.16], r: [-0.2, 0, 0], seg: 8 });
  if (style === 'candle') k.cyl(0.5, 0.56, 0.95, hat, { p: [0, 2.06, 0], seg: 10 }).cyl(0.62, 0.62, 0.14, hat, { p: [0, 1.66, 0], seg: 10 }).box(0.17, 0.6, 0.2, hat, { p: [0.45, 1.5, 0.28] }).box(0.15, 0.4, 0.2, hat, { p: [-0.5, 1.55, 0.12] }).cone(0.2, 0.62, '#ffd74e', { p: [0, 2.9, 0], seg: 6 });
  const m = new THREE.Group(), arms = new Kit(); m.add(k.mesh());
  for (const s of [1, -1]) arms.spar([s * 0.24, 0, 0], [s * 0.5, -0.3, 0.42], 0.15, 0.13, top).ball(0.15, skin, { p: [s * 0.52, -0.33, 0.47], det: 1 });
  m.arms = arms.mesh(); m.arms.position.y = 0.96; m.add(m.arms); m.scale.setScalar(scale); return m;
}

const cannon = (color = C.navy, scale = 1, ring = C.navyL) => { const k = new Kit(); k.cyl(0.24, 0.32, 1.5, color, { p: [0.55, 0, 0], r: [0, 0, -Math.PI / 2] }).cyl(0.34, 0.34, 0.34, color, { p: [1.28, 0, 0], r: [0, 0, -Math.PI / 2] }).cyl(0.36, 0.36, 0.14, ring, { p: [0.62, 0, 0], r: [0, 0, -Math.PI / 2] }); const m = k.mesh(); m.scale.setScalar(scale); return m; };

/** Base class: a tilting body with guns, rig, crew and wounds. */
class Ship3D {
  constructor(form, len) {
    this.form = form; this.len = len; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.guns = { 1: [], '-1': [] }; this.masts = []; this.sails = []; this.crew = []; this.wounds = []; this.lamps = []; this.t = Math.random() * 9; this.kick = { 1: 0, '-1': 0 }; this.duck = 0; this.sinkRoll = Math.random() < 0.5 ? 1 : -1; this.furl = 1; this.smokeAt = null; this.ropes = []; this.brk = 0;
  }
  side(s, u, v, out = 0) { const [w, y, z] = this.form(u, v); return V(s * (w + out), y, z); }
  addHull(opts) { const k = new Kit(); const info = buildHull(k, this.form, opts); this.deckY = info.deckY; this.deckHalf = info.deckHalf; this.hullOpts = opts; this.hull = k.mesh(); this.body.add(this.hull); return this; }
  rebuildHull(colourAt) { const k = new Kit(); buildHull(k, this.form, { ...this.hullOpts, colourAt }); this.hull.geometry.dispose(); this.hull.geometry = k.geometry(); }
  put(kit, mat, shadow) { const m = kit.mesh(mat, shadow); this.body.add(m); return m; }
  addGuns(us, v, { lid = C.cream, color, scale = 1, ring, hole = '#17153a' } = {}) {
    const k = new Kit(); for (const s of [1, -1]) us.forEach((u) => {
      const p = this.side(s, u, v), q = this.side(s, u + 0.02, v), yaw = Math.atan2(-(q.x - p.x) * 1, q.z - p.z) * 0.6; k.box(0.24, 0.95 * scale, 1.05 * scale, hole, { p: [p.x - s * 0.02, p.y, p.z], r: [0, -yaw, 0] }).box(0.6, 0.12, 1.25 * scale, lid, { p: [p.x + s * 0.28, p.y + 0.62 * scale, p.z], r: [0, 0, s * 0.18] });
      const g = new THREE.Group(); const c = cannon(color, scale, ring); g.add(c); g.position.copy(p); g.rotation.y = s > 0 ? 0 : Math.PI; g.userData = { x: p.x, s, c, dead: false, u }; this.body.add(g); this.guns[s].push(g);
    }); this.put(k); return this;
  }
  /** A mast in two pieces, so it can snap. Everything that comes down with it hangs on userData.top. */
  addMast(z, h, { r = 0.3, color = C.brown, rake = 0, yard = [], yardColor, nest = null, base = null, flag = null, flagLen = 2.4, snap = 3.8, cloth = null, falls = true } = {}) {
    const m = new THREE.Group(), top = new THREE.Group(), y = base ?? this.deckY(z / this.len + 0.5), rs = r * (1 - 0.38 * snap / h); m.position.set(0, y, z); m.rotation.x = rake; top.position.y = snap; m.add(top);
    const low = new Kit(); low.cyl(rs, r, snap, color, { p: [0, snap / 2, 0] }); for (let i = 0; i < 5; i++) low.cone(rs * 0.42, 0.4 + (i % 3) * 0.2, color, { p: [Math.sin(i * 1.257) * rs * 0.55, snap + 0.06, Math.cos(i * 1.257) * rs * 0.55], seg: 4 }); m.add(low.mesh());
    const k = new Kit(); k.cyl(r * 0.62, rs, h - snap, color, { p: [0, (h + snap) / 2, 0] }); for (const [yy, w] of yard) k.spar([-w / 2, yy, r], [w / 2, yy, r], 0.17, 0.17, yardColor || color);
    if (nest) k.cyl(0.95, 0.62, 0.7, nest[1], { p: [0, nest[0], 0], seg: 9 }).cyl(0.8, 0.8, 0.05, C.brownD, { p: [0, nest[0] + 0.34, 0], seg: 9 });
    const km = k.mesh(); km.position.y = -snap; top.add(km); if (flag) { const f = makeSail((s, t) => [0, (0.5 - t) * (1.35 - s * 0.9) + Math.sin(s * 5) * 0.12 * s, -s * flagLen - (flagLen > 3 && Math.abs(t - 0.5) > 0.4 ? s * 0.8 : 0)], () => flag, { nx: 7, ny: 3 }); f.position.set(0, h - snap - 0.7, 0); top.add(f); this.flag = f; }
    this.body.add(m); this.masts.push(m); m.userData = { rake, top, snap, cloth, falls, z }; return m;
  }
  hang(mast, sail, x, y, z) { sail.position.set(x, y - mast.userData.snap, z); mast.userData.top.add(sail); this.sails.push(sail); return sail; }
  /** What is left once a mast has gone: its yard across the rail with the sail thrown over it like washing. */
  addDrape(m, i) {
    const u = m.userData, side = i % 2 ? -this.sinkRoll : this.sinkRoll, q = this.big ? 1.9 : 1, zu = u.z / this.len + 0.5, rail = this.form(zu, 1), A = V(-side * 0.5, u.snap - 0.5, 0.1), B = V(side * (rail[0] + 2.2 * q), rail[1] - m.position.y - 0.35, -2.6 * q), k = new Kit(); k.spar(A.toArray(), B.toArray(), 0.17 * q, 0.13 * q, C.mast, 6);
    const c1 = new THREE.Color(u.cloth), c2 = c1.clone().multiplyScalar(0.78), g = new THREE.Group(); g.add(k.mesh());
    const cloth = makeSail((s, t) => { const w = t * 2 - 1, a = Math.abs(w), x = 0.02 + s * 0.93, hem = 0.75 + 0.25 * Math.sin(s * 13 + i) + 0.2 * Math.sin(s * 31), sag = 0.18 * Math.sin(s * 17 + i * 2); return [A.x + (B.x - A.x) * x, A.y + (B.y - A.y) * x + 0.22 * q - Math.pow(a, 1.5) * (1.5 + 0.7 * Math.sin(s * 3.1)) * q * hem, A.z + (B.z - A.z) * x + (w * (1.15 + sag * a)) * q]; }, (s) => (Math.floor(s * 7) % 3 === 1 ? c2 : c1), { nx: 18, ny: 8, seed: i + 3 });
    g.add(cloth); g.userData.cloth = cloth; m.add(g); u.drape = g; this.fadeIn?.(g); return g;
  }
  rope(k, a, b) { this.ropes.push([a, b]); }
  /** Call once a ship is built: ties the shrouds into one piece that can be cut away. */
  rigged() { if (this.ropes.length) { const k = new Kit(); for (const [a, b] of this.ropes) k.spar(a, b, 0.055, 0.055, C.mast, 4); this.rig = this.put(k); } return this; }
  addCrew(o, x, z, yaw = 0, y = null, job = null) {
    const m = sailor(o), u = z / this.len + 0.5, yy = y ?? this.deckY(u), sc = m.scale.x, room = Math.max(0, this.deckHalf(u) - 0.62 * sc); if (y === null) x = Math.max(-room, Math.min(room, x));
    m.position.set(x, yy, z); m.rotation.y = yaw; m.userData = { x, y: yy, yaw, ph: Math.random() * 6, s: sc, job, rail: job === 'wheel' || y !== null ? x : (x < 0 ? -1 : 1) * room, out: job === 'wheel' || y !== null ? yaw : (x < 0 ? -1 : 1) * Math.PI / 2 }; this.body.add(m); this.crew.push(m); return m;
  }

  setFade(op) {
    if (!this.fadeMats) { this.fadeMats = []; const map = new Map(); (this.fadeIn = (part) => part.traverse((o) => { if (o.isMesh && o.material.isMeshToonMaterial) { if (!map.has(o.material)) { const c = o.material.clone(); c.transparent = true; map.set(o.material, c); this.fadeMats.push(c); } o.material = map.get(o.material); } }))(this.root); }
    for (const m of this.fadeMats) { m.opacity = op; m.depthWrite = op > 0.35; } const vis = op > 0.02, sh = op > 0.8; if (this._sh !== sh) { this._sh = sh; this.root.traverse((o) => { if (o.isMesh) o.castShadow = sh; }); } this.root.visible = vis;
  }
  /** A jagged hole with bent planks round it and seawater pouring out. */
  addWound(a, s) {
    const u = Math.min(0.9, Math.max(0.08, a / this.len + 0.5)), v = 0.52 + 0.08 * Math.sin(a * 7), q = this.big ? 1.6 : 1, at = (du, dv) => this.side(s, u + du / this.len, Math.min(0.97, v + dv / 4.2), 0.07), p = at(0, 0), T = [], n = 10, ring = [], rim = [];
    for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2, r = (i % 2 ? 0.5 : 0.98) * q; ring.push(at(Math.cos(an) * r, Math.sin(an) * r * 0.75).sub(p).toArray()); rim.push(at(Math.cos(an) * r * 1.34, Math.sin(an) * r).sub(p).multiplyScalar(0.985).toArray()); }
    const tri = (A, B, D, c) => T.push([A, B, D, c], [A, D, B, c]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri([0, 0, 0], ring[i], ring[j], '#17132f'); tri(rim[i], rim[j], ring[i], '#5e3329'); tri(rim[j], ring[j], ring[i], '#5e3329'); }
    const k = new Kit(), o = s * 0.32; for (let i = 0; i < 5; i++) { const an = i * 1.26 + a; k.box(0.13, 0.22 * q, 0.85 * q, i % 2 ? '#7a4430' : '#a5663f', { p: [s * 0.16, Math.sin(an) * 0.62 * q, Math.cos(an) * 0.86 * q], r: [an + 0.4, s * (0.5 + 0.2 * (i % 3)), 0] }); }
    // water: a bent sheet from the lip of the hole down to the sea
    const drop = p.y + 0.5, W = 0.36 * q, lip = -0.25 * q; const S = [[0, lip, W], [o * 1.7, lip - 0.5, W * 0.95], [o * 2.4, lip - drop * 0.55, W * 0.75], [o * 2.6, -drop, W * 1.25]]; for (let i = 0; i < 3; i++) { const [x0, y0, w0] = S[i], [x1, y1, w1] = S[i + 1]; for (const [z0, z1, c] of [[-1, 0.35, '#d8eefc'], [0.35, 1, '#a9d8f7']]) { tri([x0, y0, z0 * w0], [x0, y0, z1 * w0], [x1, y1, z1 * w1], c); tri([x0, y0, z0 * w0], [x1, y1, z1 * w1], [x1, y1, z0 * w1], c); } }
    k.tris(T); const m = k.mesh(); m.castShadow = false; m.position.copy(p); this.body.add(m); this.wounds.push(m); this.fadeIn?.(m); return p;
  }
  syncWounds(holes) { if (this.wounds.length > holes.length) { while (this.wounds.length > holes.length) { const m = this.wounds.pop(); m.geometry.dispose(); this.body.remove(m); } } while (this.wounds.length < Math.min(14, holes.length)) { const h = holes[this.wounds.length]; this.addWound(h.a, h.s); } }
  muzzle(side, i) { const g = this.guns[side][Math.min(i, this.guns[side].length - 1)]; const v = V(0, 0, 0); if (!g) return this.root.getWorldPosition(v); v.set(1.7, 0, 0); return g.localToWorld(v); }

  /** Match the picture to the simulation. */
  update(s, sea, dt, calm = 1) {
    this.t += dt; const y = sea.height(s.x, s.z) * calm; const low = s.maxHull ? (1 - s.hull / s.maxHull) * 0.55 : 0, sink = s.sink || 0;
    this.root.position.set(s.x, y - low - sink * sink * 17, s.z); this.root.rotation.y = s.heading;
    const roll = s.waveRoll * calm + s.leanNow * (0.5 + 0.5 * calm); this.body.rotation.set(-s.pitch * calm * 0.8 - sink * 0.55, 0, roll + sink * 0.5 * this.sinkRoll + (s.stun > 0 ? Math.sin(this.t * 31) * 0.012 : 0), 'YXZ');
    const torn = 1 - (s.maxSails ? s.sails / s.maxSails : 1); this.torn = torn;
    const n = this.sails.length; this.sails.forEach((m, i) => { const u = Math.min(1, Math.max(0, torn * (1 + (n - 1) * 0.35) - i * 0.35 * torn)); m.userData.tear(Math.min(0.94, u * 0.8)); });
    const wind = 0.75 + 0.25 * Math.min(1, s.speed / 8) + 0.05 * Math.sin(this.t * 3.1); for (const m of this.sails) if (!m.userData.tri) m.scale.z = wind * (0.55 + 0.45 * this.furl); else m.scale.x = (m.userData.lee || 1) * (0.8 + 0.2 * Math.sin(this.t * 2.2 + m.position.z)); if (this.flag) { this.flag.rotation.y = Math.sin(this.t * 5) * 0.25; }
    const alive = s.maxGuns ? s.guns / s.maxGuns : 1; for (const k of [1, -1]) { this.kick[k] = Math.max(0, this.kick[k] - dt * 2.4); const gs = this.guns[k], n = Math.ceil(gs.length * alive - 0.001); gs.forEach((g, i) => { const d = (i * 2) % gs.length + ((gs.length % 2 === 0 && i * 2 >= gs.length) ? 1 : 0) >= n; g.userData.dead = d; g.position.x = g.userData.x - k * this.kick[k] * 0.8; g.rotation.z += ((d ? -0.75 : 0) - g.rotation.z) * Math.min(1, dt * 6); g.rotation.x = d ? 0.4 : 0; g.rotation.y = (k > 0 ? 0 : Math.PI) + (d ? (i % 2 ? 0.45 : -0.35) : 0); }); }
    this.duck += (((s.brace > 0 || (s.tell && s.kind !== 'player')) ? 1 : 0) - this.duck) * Math.min(1, dt * 16);
    const K = this.duck, T = this.t; for (const c of this.crew) {
      const u = c.userData, hop = u.cheer > 0 ? Math.abs(Math.sin(u.cheer * 9 + u.ph)) : 0; if (u.cheer > 0) u.cheer -= dt;
      c.scale.y = u.s * (1 - 0.34 * K); c.position.x = u.x + (u.rail - u.x) * K; c.position.y = u.y + Math.abs(Math.sin(T * 2.4 + u.ph)) * 0.07 * (1 - K) + hop * 0.6; c.rotation.y = u.yaw + (u.out - u.yaw) * K + (u.job ? 0 : Math.sin(T * 0.5 + u.ph) * 0.35 * (1 - K)); c.rotation.z = -roll * 0.55;
      const busy = u.job === 'haul' ? -0.75 - 0.6 * Math.sin(T * 3.4 + u.ph) : u.job === 'wheel' ? -0.45 + 0.12 * Math.sin(T * 1.7) : -0.12 * Math.sin(T * 1.3 + u.ph); c.arms.rotation.x = hop > 0 || u.cheer > 0 ? -2.3 + hop * 0.4 : busy + (-2.15 - busy) * K; c.rotation.x = u.job === 'haul' ? 0.1 * Math.sin(T * 3.4 + u.ph) * (1 - K) : 0;
    }
    this.breakRig(dt, this.torn >= 0.999);     this.extra?.(s, dt);
  }
  /** Masts topple over the side, then lie there under their own sails. */
  breakRig(dt, down) {
    if (!down && !this.brk) return; const was = this.brk; this.brk = down ? Math.min(1, this.brk + dt / 0.9) : 0; let fell = false;
    this.masts.forEach((m, i) => { const u = m.userData; if (!u.falls) return; fell = true; const e = Math.max(0, Math.min(1, this.brk * 1.25 - (i % 2) * 0.25)), a = e * e, side = i % 2 ? -this.sinkRoll : this.sinkRoll;
      if (u.stay) { u.top.rotation.x = 1.05 * a; u.top.rotation.z = -0.5 * a * side; return; } u.top.rotation.z = -side * 1.75 * a; u.top.rotation.x = -0.35 * a; u.top.visible = e < 1;
      if (u.cloth) { if (e >= 1 && !u.drape) this.addDrape(m, i); if (u.drape) { u.drape.visible = e >= 1; u.drape.userData.cloth.scale.y = 1 + 0.03 * Math.sin(this.t * 2.6 + i); } } });
    if (fell && this.rig && (was > 0.15) !== (this.brk > 0.15)) this.rig.visible = this.brk <= 0.15;
  }
  cheer() { for (const c of this.crew) c.userData.cheer = 2.4; }
  dispose() { discard(this.root); for (const m of this.fadeMats || []) m.dispose(); }
}

/** Take a model away and free what it held on the graphics card. */
export function discard(g) { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); g.removeFromParent(); }

// ---- parts you can see ----------------------------------------------------
/** A long feather from quill tip to plume, seen from either side. */
function quill(k, a, b, wide, c1, c2, axis = [1, 0, 0]) {
  const A = V(...a), B = V(...b), X = V(...axis), n = 7, T = []; k.spar(a, b, 0.13, 0.05, C.fogD, 5);
  for (let i = 0; i < n; i++) { const t0 = 0.2 + i * 0.112, t1 = t0 + 0.1, w0 = Math.sin(Math.PI * Math.min(1, (t0 - 0.12) * 1.02)) * wide, w1 = Math.sin(Math.PI * Math.min(1, (t1 - 0.12) * 1.02)) * wide; for (const s of [1, -1]) { const p = A.clone().lerp(B, t0), q = A.clone().lerp(B, t1), r = A.clone().lerp(B, t0 + 0.1).addScaledVector(X, s * w0), r2 = A.clone().lerp(B, t1 + 0.1).addScaledVector(X, s * w1), c = i % 3 === 2 ? c2 : c1; for (const [x, y, z] of [[p, r, r2], [p, r2, q]]) T.push([x.toArray(), y.toArray(), z.toArray(), c], [x.toArray(), z.toArray(), y.toArray(), c]); } }
  k.tris(T);
}
/** Bolt a part onto a ship. Returns the group so it can be swapped later. */
export function partModel(key, ship) {
  const g = new THREE.Group(), k = new Kit(); const L = ship.len, bow = ship.form(1, 1), by = bow[1], bz = bow[2];
  const sprit = (sag = 1) => k.spar([0, by + 0.1, bz - 1.6], [0, by + 0.1 + 1.6 * sag, bz + 3], 0.27, 0.2, C.brown);
  const ladle = (q) => { sprit(); const cy = by + 1.5 - 0.3 * q, cz = bz + 3 + q * 0.7; k.cyl(1.05 * q, 0.6 * q, 0.95 * q, '#c9cde9', { p: [0, cy, cz], seg: 11 }).cyl(1.12 * q, 1.12 * q, 0.13 * q, '#e4e7f6', { p: [0, cy + 0.44 * q, cz], seg: 11 }).cyl(0.92 * q, 0.92 * q, 0.03, '#8d94c2', { p: [0, cy + 0.52 * q, cz], seg: 11 }).ball(0.3, C.brown, { p: [0, by + 1.72, bz + 2.95], det: 1 }); };
  if (key === 'spoon') ladle(1);
  if (key === 'ladle') { ladle(1.8); k.box(0.8, 0.35, 1, C.gold, { p: [0, by + 0.55, bz - 0.2], r: [-0.33, 0, 0] }); }
  if (key === 'needle') { const y = by - 1.7; k.cyl(0.95, 0.95, 1.25, C.yellow, { p: [0, y, bz + 0.1], r: [Math.PI / 2, 0, 0], seg: 12 }).cyl(1.05, 1.05, 0.22, C.gold, { p: [0, y, bz + 0.72], r: [Math.PI / 2, 0, 0], seg: 12 }).cone(0.78, 6, C.purple, { p: [0, y, bz + 3.8], r: [Math.PI / 2, 0, 0], seg: 6 }); for (const s of [1, -1]) { const p = ship.side(s, 0.9, 0.62); k.spar([s * 0.8, y, bz], [p.x + s * 0.1, p.y, p.z], 0.16, 0.14, C.gold, 5); } }
  if (key === 'fogbell') { sprit(1.5); const by2 = by + 0.55, cz = bz + 2.1; k.spar([0, by + 2.1, cz], [0, by2 + 0.9, cz], 0.09, 0.09, C.navy, 5).cyl(0.2, 0.62, 0.55, C.gold, { p: [0, by2 + 0.72, cz], seg: 11 }).cyl(0.62, 1.02, 1, C.gold, { p: [0, by2 - 0.05, cz], seg: 11 }).cyl(1.18, 1.18, 0.2, C.yellow, { p: [0, by2 - 0.6, cz], seg: 11 }).ball(0.32, C.navy, { p: [0, by2 - 0.85, cz], det: 1 }).cyl(0.84, 0.88, 0.16, C.fogL, { p: [0, by2 + 0.05, cz], seg: 11 }); }
  if (key === 'kettleguns') for (const s of [1, -1]) {
    const p = ship.side(s, 0.48, 0.62), dy = ship.deckY(0.48), bx = s * (ship.deckHalf(0.48) - 0.95); k.cyl(0.66, 0.98, 2.5, C.kettle, { p: [p.x + s * 0.95, p.y, p.z], r: [0, 0, -s * Math.PI / 2], seg: 12 }).cyl(0.86, 0.86, 0.5, C.navy, { p: [p.x + s * 2.2, p.y, p.z], r: [0, 0, -s * Math.PI / 2], seg: 12 }).cyl(0.62, 0.62, 0.06, '#0f0d28', { p: [p.x + s * 2.46, p.y, p.z], r: [0, 0, -s * Math.PI / 2], seg: 12 }).cyl(1.06, 1.06, 0.26, C.navy, { p: [p.x + s * 0.28, p.y, p.z], r: [0, 0, -s * Math.PI / 2], seg: 12 });
    k.ball(0.92, C.kettle, { p: [bx, dy + 0.72, p.z], s: [1, 0.92, 1] }).cyl(0.36, 0.44, 0.16, C.kettleD, { p: [bx, dy + 1.56, p.z] }).ball(0.17, C.navy, { p: [bx, dy + 1.74, p.z], det: 1 }); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, b = (i + 1) / 6 * Math.PI; k.spar([bx, dy + 0.95 + Math.sin(a) * 1.15, p.z + Math.cos(a) * 0.85], [bx, dy + 0.95 + Math.sin(b) * 1.15, p.z + Math.cos(b) * 0.85], 0.08, 0.08, C.navy, 4); }
  }
  if (key === 'comb') for (const s of [1, -1]) {
    for (let i = 0; i < 9; i++) { const u0 = 0.2 + i * 0.066, a = ship.side(s, u0, 0.9, 0.12), b = ship.side(s, u0 + 0.066, 0.9, 0.12); k.spar(a.toArray(), b.toArray(), 0.17, 0.17, C.pink, 6); for (const q of [0.2, 0.7]) { const t = ship.side(s, u0 + 0.066 * q, 0.9, 0.12), e = ship.side(s, u0 + 0.066 * q, 0.76, 0.2); k.spar(t.toArray(), e.toArray(), 0.11, 0.05, C.pink, 4); } }
    let last = null; for (const g2 of ship.guns[s]) { const p = g2.position, x = p.x + s * 1.3; k.cyl(0.44, 0.44, 0.3, C.pink, { p: [x, p.y, p.z], r: [0, 0, Math.PI / 2], seg: 9 }); if (last) { let q = null; for (let i = 0; i <= 6; i++) { const t = i / 6, e = [last[0] + (x - last[0]) * t, last[1] + (p.y - last[1]) * t - 0.36 - Math.sin(Math.PI * t) * 0.6, last[2] + (p.z - last[2]) * t]; if (q) k.spar(q, e, 0.12, 0.12, C.mint, 5); q = e; if (i % 2) k.ball(0.2, C.mintD, { p: e, det: 0 }); } } last = [x, p.y, p.z]; }
  }
  if (key === 'dough') { for (const s of [1, -1]) for (const g2 of ship.guns[s]) { const p = g2.position, i = ship.guns[s].indexOf(g2), x = p.x + s * 1.42; k.ball(0.58, C.dough, { p: [x, p.y + 0.03, p.z], det: 2, s: [0.75, 1, 1], smooth: true }).ball(0.26, C.dough, { p: [x + s * 0.02, p.y - 0.62, p.z + 0.12], det: 1, s: [0.8, 1.5, 0.8], smooth: true }).ball(0.17, '#fff0cc', { p: [x + s * 0.3, p.y + 0.22, p.z - 0.15 + (i % 2) * 0.3], det: 1 }); } if (ship.fitted) { const z = 6.9, y = ship.deckY(z / L + 0.5); k.cyl(0.85, 0.68, 0.85, C.brown, { p: [0, y + 0.42, z], seg: 10 }).cyl(0.9, 0.9, 0.12, C.sand, { p: [0, y + 0.72, z], seg: 10 }).ball(0.8, C.dough, { p: [0, y + 0.95, z], s: [1, 0.6, 1], smooth: true }); } }
  if (key === 'rocking') for (const s of [1, -1]) { let last = null; const w = ship.side(1, 0.45, 0.35).x; for (let i = 0; i <= 14; i++) { const u = i / 14, z = (u - 0.5) * L * 1.06, q = Math.abs(u - 0.5) * 2, y = -0.75 + Math.pow(q, 2.2) * 3.2, x = s * (w + 0.75 - Math.pow(Math.max(0, u - 0.5) * 2, 2) * 1.9); if (last) k.spar(last, [x, y, z], 0.3, 0.3, C.purpleL, 7); last = [x, y, z]; if (i === 0 || i === 14) k.ball(0.45, C.gold, { p: last, det: 1 }); } for (const u of [0.2, 0.4, 0.62, 0.8]) { const p = ship.side(s, u, 0.42), q = Math.abs(u - 0.5) * 2; k.spar([p.x, p.y, p.z], [s * (w + 0.75 - Math.pow(Math.max(0, u - 0.5) * 2, 2) * 1.9), -0.75 + Math.pow(q, 2.2) * 3.2, p.z], 0.15, 0.15, C.gold, 5); } }
  if (key === 'iron') for (const s of [1, -1]) for (let i = 0; i < 12; i++) { const u0 = 0.015 + i * 0.08, a = ship.side(s, u0, 0.16, 0.12), b = ship.side(s, u0 + 0.077, 0.16, 0.12), c = ship.side(s, u0 + 0.077, 0.5, 0.16), d = ship.side(s, u0, 0.5, 0.16); const q = [a, b, c, d].map((v) => v.toArray()), col = i % 2 ? '#8792bd' : '#6d78a6'; if (s < 0) k.quad(...q, col); else k.quad(q[3], q[2], q[1], q[0], col); k.spar(q[3], q[2], 0.1, 0.1, C.ironD, 4); for (const t of [0.2, 0.8]) k.ball(0.12, C.gold, { p: [d.x + (c.x - d.x) * t + s * 0.03, d.y + (c.y - d.y) * t - 0.36, d.z + (c.z - d.z) * t], det: 0 }); }
  if (key === 'feather') { const st = ship.form(0, 1), y = st[1], z = st[2]; quill(k, [0, y - 3.4, z - 0.1], [0, y + 5.4, z - 3.6], 1.9, C.white, C.fog); k.cyl(0.34, 0.34, 0.5, C.gold, { p: [0, y - 0.6, z - 1.2], r: [0.38, 0, 0], seg: 8 }); }
  if (k.parts.length) g.add(k.mesh()); return g;
}

// ---- the Second Helping ---------------------------------------------------
export function buildPlayer(profile) {
  const s = new Ship3D(hullForm({ len: 21, beam: 6.4, rail: 2.6, sheerBow: 1.7, sheerStern: 0.75, depth: 1.5, stern: 0.74 }), 21);
  const colourAt = colourFrom(profile.hullPlanks);
  s.addHull({ rows: 8, stations: 28, colourAt, plankLen: 4, rail: C.cream, deck: C.deck, transom: C.redL });
  s.addGuns([0.27, 0.375, 0.48, 0.585, 0.69], 0.6);
  const k = new Kit(), dz = -7.3, dy = s.deckY(0.15);
  k.box(4.1, 2.3, 4.1, C.sand, { p: [0, dy + 1.15, dz] }).box(5, 0.3, 5, C.teal, { p: [0, dy + 2.35, dz] });
  k.tris(roof(5, 5, 1.1, C.teal).map(([a, b, c, col]) => [a, b, c].map((p) => [p[0], p[1] + dy + 2.5, p[2] + dz]).concat(col)));
  for (const x of [-1.25, 0, 1.25]) k.box(0.85, 0.85, 0.08, C.yellow, { p: [x, dy + 1.25, dz - 2.06] }); for (const sd of [1, -1]) for (const z of [-1, 0.6]) k.box(0.08, 0.95, 0.95, C.yellow, { p: [sd * 2.06, dy + 1.3, dz + z] });
  k.cyl(0.34, 0.34, 2.2, C.navy, { p: [1.25, dy + 4, dz - 0.3] }).cone(0.72, 0.6, C.navy, { p: [1.25, dy + 5.3, dz - 0.3], seg: 9 }); s.smokeAt = V(1.25, dy + 5.7, dz - 0.3);
  // the wheel
  const wz = -3.5, wy = s.deckY(0.33); k.box(0.24, 1, 0.24, C.brownD, { p: [0, wy + 0.5, wz] }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; k.spar([Math.cos(a) * 0.62, wy + 1.25 + Math.sin(a) * 0.62, wz], [Math.cos(b) * 0.62, wy + 1.25 + Math.sin(b) * 0.62, wz], 0.09, 0.09, C.orange); if (i < 4) k.spar([Math.cos(a) * 0.8, wy + 1.25 + Math.sin(a) * 0.8, wz], [-Math.cos(a) * 0.8, wy + 1.25 - Math.sin(a) * 0.8, wz], 0.05, 0.05, C.brown); }
  // hatch, soup pot, barrels
  k.box(2, 0.3, 1.8, C.brownD, { p: [0, s.deckY(0.55) + 0.15, 1.3] }).cyl(0.75, 0.6, 0.9, C.navy, { p: [0, s.deckY(0.55) + 0.7, 1.3], seg: 10 }).cyl(0.62, 0.62, 0.04, C.orange, { p: [0, s.deckY(0.55) + 1.16, 1.3], seg: 10 });
  const rl = (u, sd) => s.side(sd, u, 0.99).toArray(); for (const sd of [1, -1]) { for (const u of [0.34, 0.41, 0.48]) s.rope(k, rl(u, sd), [0, 10.4, -1.7]); for (const u of [0.62, 0.7]) s.rope(k, rl(u, sd), [0, 10, 4.3]); }
  s.rope(k, [0, s.form(1, 1)[1] + 1.4, s.form(1, 1)[2] + 2.4], [0, 13.6, 4.4]);
  s.put(k); s.rigged();
  const T = s.cloth = profile.sail || C.saffron, m1 = s.addMast(-1.7, 15.8, { yard: [[8, 8.4], [14, 6]], nest: [8.8, C.cream], flag: profile.flag || C.red, flagLen: 2.8, r: 0.36, falls: false }), m2 = s.addMast(4.3, 14.2, { yard: [[7.6, 7.8], [12.9, 5.6]], nest: [8.4, C.cream], r: 0.34, falls: false });
  s.hang(m1, squareSail(5.6, 7.4, 4.9, 1.9, T, [], 3), 0, 13.9, 0.45); s.hang(m2, squareSail(5.2, 6.8, 4.5, 1.8, T, [], 5), 0, 12.8, 0.42);
  s.hang(m1, squareSail(8, 9.2, 5.6, 2.3, T, [], 7), 0, 7.9, 0.45); s.hang(m2, squareSail(7.4, 8.6, 5.4, 2.2, T, [], 9), 0, 7.5, 0.42);
  s.topsails = s.sails.slice(0, 2); s.setFurl = (full) => { s.wantFurl = full ? 1 : 0.25; };
  s.wantFurl = 1;
  s.addCrew({ top: '#7c3fa0', hat: C.red, style: 'wide', skin: C.skin3, scale: 1.12 }, 0, -4.45, 0, null, 'wheel'); // Captain Odd Tamarind
  s.addCrew({ top: C.redL, hat: C.navy, style: 'bun', skin: C.skin1 }, 1.6, 6.2, 0.5); s.addCrew({ top: C.teal, hat: C.yellow, style: 'hair', skin: C.skin2 }, -1.9, 2.5, -1.2, null, 'haul'); s.addCrew({ top: C.orange, hat: C.teal, style: 'cap', skin: C.skin1 }, 2.1, 2.3, 1.2, null, 'haul'); s.addCrew({ top: C.teal, hat: C.redL, style: 'cap', skin: C.skin3 }, -1.5, 6, -0.4);
  const spoon = partModel('spoon', s); s.body.add(spoon); s.fitted = {}; s.setParts = (fit) => { // the galley's own spoon stays unless something else hangs there
    spoon.visible = !fit.bow || fit.bow === 'needle';
    for (const slot of ['bow', 'guns', 'keel']) { const key = fit[slot] || null; if (s.fitted[slot]?.key === key) continue; if (s.fitted[slot]) discard(s.fitted[slot].g); s.fitted[slot] = key ? { key, g: partModel(key, s) } : null; if (key) s.body.add(s.fitted[slot].g); }
    for (const sd of [1, -1]) s.guns[sd].forEach((g, i) => { g.visible = fit.guns !== 'kettleguns' || i === 0 || i === 4; });
  };
  s.setParts(profile.fit);
  s.setMends = (m) => showMends(s, m); s.setMends(profile.mends);
  s.setPlanks = (list) => s.rebuildHull(colourFrom(list));
  s.extra = (st, dt) => { s.wantFurl = st.sail > 0.6 ? 1 : 0.2; s.furl += (s.wantFurl - s.furl) * Math.min(1, dt * 2.5); for (const m of s.topsails) { m.scale.y = Math.max(0.12, s.furl); m.scale.z *= 0.15 + 0.85 * s.furl; } };
  return s;
}
const roof = (w, d, h, c) => { const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], e = [w / 2, 0, d / 2], f = [-w / 2, 0, d / 2], p = [-w / 2 + 1, h, 0], q = [w / 2 - 1, h, 0]; return [[a, p, q, c], [a, q, b, c], [e, q, p, c], [e, p, f, c], [f, p, a, c], [b, q, e, c]]; };
/** Squares of cloth, in the order they get sewn on: which sail, then left, right, top and bottom, then colour. */
const CLOTHS = [[2, 0.1, 0.4, 0.16, 0.42, C.redL], [3, 0.5, 0.8, 0.25, 0.58, '#3b8d86'], [2, 0.6, 0.9, 0.5, 0.83, '#f7ead0'], [0, 0.5, 0.8, 0.33, 0.67, '#3b8d86'], [3, 0.1, 0.4, 0.5, 0.83, C.redL], [1, 0.2, 0.5, 0.33, 0.67, '#f7ead0'], [0, 0.1, 0.3, 0.58, 0.83, C.redL], [2, 0.5, 0.7, 0.08, 0.33, '#3b8d86'], [3, 0.6, 0.9, 0.66, 0.92, '#f7ead0'], [1, 0.6, 0.9, 0.5, 0.83, '#3b8d86'], [2, 0.1, 0.4, 0.58, 0.83, '#8f66f0'], [3, 0.1, 0.3, 0.08, 0.33, '#f2789c'], [0, 0.6, 0.9, 0.08, 0.25, '#f7ead0'], [1, 0.1, 0.4, 0.75, 1, C.redL]];
/** Everything that has been mended so far: crooked boards nailed over old holes, and cloth sewn to the sails. */
function showMends(s, mends = { hull: [], sails: 0 }) {
  if (s.boards) { s.boards.geometry.dispose(); s.body.remove(s.boards); s.boards = null; }
  if (mends.hull.length) {
    const k = new Kit(), T = []; mends.hull.forEach((m, n) => {
      const u = Math.min(0.86, Math.max(0.12, m.a / s.len + 0.5)), lift = 0.05 + (n % 5) * 0.012, N = m.k.length;
      const at = (along, up, out) => { const c = Math.cos(m.r), z = Math.sin(m.r); return s.side(m.s, Math.min(0.97, Math.max(0.03, u + (along * c - up * z) / s.len)), Math.min(0.98, Math.max(0.12, m.v + (along * z + up * c) / 4.2)), out).toArray(); };
      const strip = (x0, x1, y0, y1, out, c) => { for (let i = 0; i < 4; i++) { const a = x0 + (x1 - x0) * i / 4, b = x0 + (x1 - x0) * (i + 1) / 4, p = at(a, y0, out), q = at(b, y0, out), r = at(b, y1, out), t = at(a, y1, out); if (m.s < 0) T.push([p, q, r, c], [p, r, t, c]); else T.push([p, r, q, c], [p, t, r, c]); } };
      m.k.forEach((kind, i) => { const tone = PLANKS[kind] || PLANKS.odd, c = tone[(n * 5 + i * 3) % tone.length], y = (i - N / 2) * 0.58, half = 1.35 + ((n * 7 + i * 5) % 4) * 0.16, slip = ((n + i * 2) % 3 - 1) * 0.2; strip(slip - half - 0.07, slip + half + 0.07, y - 0.05, y + 0.57, lift, '#5a2a22'); strip(slip - half, slip + half, y + 0.02, y + 0.5, lift + 0.05, c); for (const e of [-1, 1]) k.box(0.1, 0.1, 0.1, C.navy, { p: at(slip + e * (half - 0.2), y + 0.26, lift + 0.07) }); });
    });
    k.tris(T); s.boards = k.mesh(); s.body.add(s.boards); s.fadeIn?.(s.boards);
  }
  s.sails.forEach((m, i) => { const mine = CLOTHS.slice(0, mends.sails).filter((c) => c[0] === i); m.userData.dye((x, y) => { let c = s.cloth; for (const q of mine) if (x > q[1] && x < q[2] && y > q[3] && y < q[4]) c = q[5]; return c; }); });
}
const colourFrom = (list) => (row, i, side) => { const k = list[(i * 7 + row) % list.length] || 'own', a = PLANKS[k] || PLANKS.own; if (a === PLANKS.own) return a[row % a.length]; return a[(i * 5 + row * 3 + (side > 0 ? 0 : 2)) % a.length]; };
const cycle = (arr) => (row, i) => arr[(i * 5 + row * 3) % arr.length];
const LONG = 5.2; // a captain's pennant

// ---- rivals ---------------------------------------------------------------
const makers = {
  snipe(cap) {
    const L = 19, s = new Ship3D(hullForm({ len: L, beam: 4.5, rail: 2, sheerBow: 2.1, sheerStern: 0.3, depth: 1.3, stern: 0.62, fine: 1.2, rake: 3 }), L), trim = cap ? C.gold : C.purple;
    s.addHull({ rows: 6, stations: 26, colourAt: cycle(cap ? ['#f3e7ff', '#cdb8fb', '#e2d2ff', '#b79cf5'] : ['#f6f4ff', '#e6defa', '#ded4f7', '#f1edff']), plankLen: 5, rail: trim, deck: '#cbb7ea', inner: C.lilac, deckDrop: 1 });
    s.addGuns([0.3, 0.42, 0.54], 0.62, { lid: C.purple });
    const k = new Kit(), b = s.form(1, 1); k.spar([0, b[1], b[2] - 1.5], [0, b[1] + 1.8, b[2] + 5.6], 0.34, 0.03, trim, 5); for (const sd of [1, -1]) { s.rope(k, s.side(sd, 0.32, 1).toArray(), [0, 10, -2.9]); s.rope(k, s.side(sd, 0.6, 1).toArray(), [0, 9, 3]); }
    if (cap) { const y = s.deckY(0.03); quill(k, [0.9, y - 0.2, -8.7], [2.2, y + 8.2, -11.4], 1.15, '#ffffff', C.purpleL, [0.96, -0.1, 0.25]); k.cyl(0.55, 0.62, 0.8, C.navy, { p: [0.9, y + 0.4, -8.6], seg: 9 }).cyl(0.4, 0.4, 0.2, C.gold, { p: [0.9, y + 0.86, -8.6], seg: 9 }); } s.put(k); s.rigged();
    const cloth = C.purpleL, m1 = s.addMast(-1.8, 14.2, { color: C.mast, rake: -0.1, r: 0.26, cloth, flag: cap ? C.gold : null, flagLen: LONG }), m2 = s.addMast(3.6, 11.2, { color: C.mast, rake: -0.1, r: 0.24, snap: 3.4, cloth });
    const st = cap ? (a, t) => (Math.floor(t * 6) % 2 ? C.gold : C.purpleL) : null;
    for (const [m, h, w] of [[m1, 13.4, 6], [m2, 10.4, 4.6]]) { const q = triSail([0, h, 0], [0, 1.6, 0.2], [0, 1.3, -w], 1.1, C.purpleL, st, h); q.userData.tri = true; s.hang(m, q, 0, 0, 0); q.userData.lee = 1; }
    const jib = triSail([0, 9.8, 3], [0, b[1] - s.deckY(0.5) + 1.6, 12], [0, 2.4, 4.2], 0.8, C.purple, st, 2); jib.userData.tri = true; const jg = new THREE.Group(); jg.position.set(0, s.deckY(0.5), 0); jg.add(jib); s.body.add(jg); jg.userData = { top: jg, falls: true }; s.masts.push(jg); s.sails.push(jib);
    s.addCrew({ top: C.purple, hat: '#f3e3c4', skin: C.skin2 }, 0.7, cap ? -4.4 : -6.4, 0.4, null, 'wheel'); s.addCrew({ top: '#f3e9d5', hat: C.purple, skin: C.skin1 }, -0.8, 1, -0.9, null, 'haul'); if (cap) { s.addCrew({ top: C.gold, hat: C.purpleD, style: 'tall', skin: C.skin1, scale: 1.3, sash: C.purpleD }, -0.3, -7.2, 0); s.body.add(partModel('rocking', s)); } else s.addCrew({ top: C.purpleL, hat: C.navy, style: 'bun', skin: C.skin3 }, 0.6, 5.4, 0.6);
    return s;
  },
  kettle(cap) {
    const L = 18, s = new Ship3D(hullForm({ len: L, beam: 7.4, rail: 2.9, sheerBow: 0.9, sheerStern: 0.5, depth: 1.6, stern: 0.7, fine: 2.1, rake: 1.2 }), L);
    s.addHull({ rows: 7, stations: 22, colourAt: cycle(cap ? ['#454d7e', '#565f92', '#3b426e'] : [C.iron, C.ironD, '#6f7aa8', '#56608f']), plankLen: 3, rail: cap ? C.gold : C.kettle, seam: '#3a3f66', deck: '#8b5a44', inner: C.ironD });
    s.addGuns([0.3, 0.47, 0.64], 0.62, { lid: cap ? C.gold : C.kettle, scale: 1.3 });
    const k = new Kit(), y = s.deckY(0.5), col = cap ? '#e8502c' : C.kettle, oz = -0.8;
    k.ball(3.5, col, { p: [0, y + 2, oz], s: [0.82, 0.86, 1.05], det: 2 }).cyl(1.5, 1.7, 0.4, cap ? C.gold : C.kettleD, { p: [0, y + 4.95, oz], seg: 12 }).cyl(0.55, 0.75, 0.75, C.navy, { p: [0, y + 5.5, oz], seg: 7 });
    for (let i = 0; i < 9; i++) { const a = -0.35 + i * 0.29, b2 = a + 0.29, R = 4.1; k.spar([0, y + 2.1 + Math.sin(a) * R, oz - Math.cos(a) * R * 1.02], [0, y + 2.1 + Math.sin(b2) * R, oz - Math.cos(b2) * R * 1.02], 0.24, 0.24, C.navy); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.ball(0.16, C.yellow, { p: [Math.cos(a) * 2.95, y + 2, oz + Math.sin(a) * 3.8], det: 0 }); }
    if (cap) { // a gold zigzag round her middle and a tea tag on a string
      for (let i = 0; i < 22; i++) { const at = (j) => { const a = j / 22 * 6.283, h = j % 2 ? 2.95 : 2.2, q = Math.sqrt(1 - ((h - 2) / 3.05) ** 2) * 1.02; return [Math.cos(a) * 2.9 * q, y + h, oz + Math.sin(a) * 3.72 * q]; }; k.spar(at(i), at(i + 1), 0.17, 0.17, C.gold, 5); }
      for (const sd of [1, -1]) { k.spar([sd * 0.4, y + 5.4, oz - 0.6], [sd * 3.3, y + 2.6, oz - 2.6], 0.06, 0.06, C.cream, 4).spar([sd * 3.3, y + 2.6, oz - 2.6], [sd * 4.15, y + 0.9, oz - 3], 0.06, 0.06, C.cream, 4).box(0.12, 1.7, 1.3, C.cream, { p: [sd * 4.25, y + 0.1, oz - 3], r: [0, 0, sd * 0.12] }).box(0.16, 0.7, 0.7, C.redL, { p: [sd * 4.25, y + 0.05, oz - 3], r: [Math.PI / 4, 0, 0] }); }
      k.spar([0, y + 1, -8], [0, y + 8.5, -8.6], 0.16, 0.12, C.brownD, 6); const f = makeSail((q, t) => [Math.sin(q * 5) * 0.2 * q, (0.5 - t) * (1.7 - q), -q * LONG], () => C.gold, { nx: 7, ny: 3 }); f.position.set(0, y + 7.7, -8.6); s.body.add(f); s.flag = f; }
    s.put(k);
    // the spout is her mast: shot away, it snaps and hangs
    const m = new THREE.Group(), top = new THREE.Group(), lean = Math.atan2(3.6, 6.4), low = new Kit(), f = new Kit(); m.position.set(0, y + 1.6, 2.2); m.rotation.x = lean; low.cyl(0.8, 1, 2.9, col, { p: [0, 1.4, 0], seg: 10 }).cyl(0.66, 0.66, 0.1, C.navy, { p: [0, 2.84, 0], seg: 10 }); for (let i = 0; i < 6; i++) low.cone(0.24, 0.5 + (i % 2) * 0.35, col, { p: [Math.sin(i * 1.05) * 0.66, 3, Math.cos(i * 1.05) * 0.66], seg: 4 }); m.add(low.mesh());
    top.position.y = 2.85; f.cyl(0.55, 0.8, 4.5, col, { p: [0, 2.25, 0], seg: 10 }).cyl(0.8, 0.58, 1, C.navy, { p: [0, 4.7, 0], seg: 10 }).cyl(0.66, 0.66, 0.05, '#0f0d28', { p: [0, 5.19, 0], seg: 10 }); if (cap) f.cyl(0.74, 0.78, 0.3, C.gold, { p: [0, 1.4, 0], seg: 10 }); top.add(f.mesh()); m.add(top); s.body.add(m); s.masts.push(m); m.userData = { rake: lean, top, falls: true, stay: true }; s.funnel = m; s.smokeAt = V(0, y + 8.6, 6.1); const tip = s.smokeAt.clone(), stub = V(0, y + 4.3, 3.9);
    s.addCrew({ top: C.navy, hat: C.kettle, style: 'wide', brim: C.navy, skin: C.skin2 }, cap ? 1.6 : 0, -6.4, 0, null, 'wheel'); s.addCrew({ top: C.kettle, hat: C.navy, skin: C.skin3 }, 1.9, 5.4, 0.8, null, 'haul'); s.addCrew({ top: '#7a8abf', hat: C.kettleD, style: 'hair', skin: C.skin1 }, -1.9, 4.8, -0.8, null, 'haul');
    if (cap) { s.addCrew({ top: '#7a2a38', hat: C.gold, style: 'bun', skin: C.skin1, scale: 1.45, sash: C.cream }, -0.9, -6.7, 0); s.body.add(partModel('iron', s)); s.shutters = []; for (const sd of [1, -1]) { const q = new Kit(), p = s.side(sd, 0.47, 0.62); q.box(0.35, 2.1, 7.7, C.gold, { p: [sd * 0.62, 0, 0] }); for (let i = 0; i < 6; i++) q.box(0.5, 2.2, 0.2, C.navy, { p: [sd * 0.62, 0, -3.6 + i * 1.44] }); for (let i = 0; i < 5; i++) for (const yy of [0.7, -0.7]) q.ball(0.13, C.navy, { p: [sd * 0.82, yy, -2.9 + i * 1.44], det: 0 }); const mm = q.mesh(); mm.position.copy(p); s.body.add(mm); s.shutters.push(mm); } }
    s.extra = (st, dt) => { s.smokeAt.copy(s.brk > 0.5 ? stub : tip); if (s.shutters) { const u = st.shut > 0 ? 1 : 0.02; for (const q of s.shutters) { q.scale.y += (u - q.scale.y) * Math.min(1, dt * 9); q.visible = q.scale.y > 0.05; } } }; return s;
  },
  comb(cap) {
    const L = 17, s = new Ship3D(hullForm({ len: L, beam: 4.8, rail: 2.2, sheerBow: 1.3, sheerStern: 1, depth: 1.3, stern: 0.66, fine: 1.5 }), L), alt = makers.combAlt = !makers.combAlt, A = alt ? C.pink : C.mint, B = alt ? C.mint : C.pink, A2 = alt ? '#f9b3c8' : '#b8f0dc', cream = '#fff4e2';
    s.addHull({ rows: 6, stations: 22, colourAt: (r) => (r % 2 ? A : A2), plankLen: 6, rail: cap ? C.gold : B, seam: alt ? C.rose : C.mintD, deck: '#f3dcc0', inner: '#fff1dc', transom: A }); s.addGuns([0.36, 0.56], 0.62, { lid: B, scale: 1.05 });
    // the sail is a great comb: a fat curved spine with tapering teeth
    const m = s.addMast(-0.2, 13, { color: cap ? C.gold : C.rose, r: 0.32, snap: 3.6, cloth: B, flag: cap ? C.gold : A, flagLen: cap ? LONG : 2 }), spine = new Kit(), zAt = (t) => -5.4 + t * 11.2, yAt = (t) => 11.1 + Math.sin(t * Math.PI) * 0.85; for (let i = 0; i < 10; i++) { const a = i / 10, b = (i + 1) / 10; spine.spar([0, yAt(a), zAt(a)], [0, yAt(b), zAt(b)], 0.52, 0.52, cap ? C.gold : A, 7); if (i % 2) spine.ball(0.3, cream, { p: [0, yAt(a) + 0.5, zAt(a)], det: 1 }); } for (const t of [0, 1]) spine.ball(0.72, cap ? C.gold : A, { p: [0, yAt(t), zAt(t)], det: 2 }); const sm = spine.mesh(); sm.position.y = -m.userData.snap; m.userData.top.add(sm);
    const n = cap ? 11 : 9; for (let i = 0; i < n; i++) { const f = i / (n - 1), z = zAt(0.04 + f * 0.92), end = i === 0 || i === n - 1, h = 7.4 + Math.sin(f * Math.PI) * 0.9, w = end ? 0.62 : 0.46; const q = makeSail((u, t) => [Math.sin(t * Math.PI * 0.9) * 0.75, -h * t, (u - 0.5) * w * 2 * (t > 0.86 ? Math.sqrt(Math.max(0.02, 1 - ((t - 0.86) / 0.14) ** 2)) * 0.72 : 1 - t * 0.33)], () => (end ? A : i % 2 ? cream : B), { nx: 3, ny: 14, seed: i + 2 }); q.userData.tri = true; s.hang(m, q, 0, yAt(0.04 + f * 0.92) - 0.3, z); }
    const k = new Kit(), b = s.form(1, 1); // a small comb for a figurehead, a hairbrush for a cabin
    k.spar([0, b[1] + 0.35, b[2] - 0.8], [0, b[1] + 1.15, b[2] + 3.6], 0.36, 0.3, B, 7).ball(0.42, B, { p: [0, b[1] + 1.15, b[2] + 3.6], det: 1 }); for (let i = 0; i < 6; i++) k.spar([0, b[1] + 0.62 + i * 0.1, b[2] + 0.55 + i * 0.56], [0, b[1] - 1.05 + i * 0.1, b[2] + 0.75 + i * 0.56], 0.16, 0.06, i % 2 ? cream : B, 5);
    const hy = s.deckY(0.22), hz = -4.7; k.box(2.5, 1.3, 3.2, cream, { p: [0, hy + 0.65, hz] }).box(0.1, 0.65, 0.8, C.yellow, { p: [1.26, hy + 0.75, hz] }).box(0.1, 0.65, 0.8, C.yellow, { p: [-1.26, hy + 0.75, hz] }).ball(1.9, cap ? C.gold : B, { p: [0, hy + 1.45, hz], s: [0.95, 0.24, 1.25], det: 2 }).ball(1.7, C.rose, { p: [0, hy + 1.68, hz], s: [0.92, 0.3, 1.22], det: 2 }); for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { if (Math.abs(i) === 2 && j) continue; const x = j * 0.62, z = hz + i * 0.68, y = hy + 2.1 - (i * i) * 0.06 - j * j * 0.08; k.spar([x, y - 0.1, z], [x * 1.12, y + 0.62, z + i * 0.05], 0.07, 0.06, cream, 4).ball(0.12, cream, { p: [x * 1.12, y + 0.66, z + i * 0.05], det: 0 }); }
    for (const sd of [1, -1]) { s.rope(k, s.side(sd, 0.4, 1).toArray(), [0, 9.6, -0.2]); s.rope(k, s.side(sd, 0.6, 1).toArray(), [0, 9.6, -0.2]); } s.put(k); s.rigged();
    s.addCrew({ top: B, hat: A, style: 'quiff', skin: C.skin2 }, cap ? 0.8 : 0, cap ? 2.6 : -7.1, 0, null, cap ? 'haul' : 'wheel'); s.addCrew({ top: cream, hat: B, style: 'bun', skin: C.skin1 }, -0.9, 4.3, -0.6, null, 'haul'); if (cap) { s.addCrew({ top: C.rose, hat: C.gold, style: 'quiff', skin: C.skin3, scale: 1.4, sash: C.gold }, 0, -7.2, 0); s.body.add(partModel('comb', s)); } return s;
  },
  hush(cap) {
    const L = 20, s = new Ship3D(hullForm({ len: L, beam: 5.2, rail: 2.4, sheerBow: 2.6, sheerStern: 2, depth: 1.4, stern: 0.5, fine: 1.4, rake: 3 }), L), wax = '#f3ead6', waxD = '#ded2ba', glow = '#ffe27a', dk = '#5a6484';
    s.addHull({ rows: 7, stations: 24, colourAt: cycle([C.fog, C.fogL, '#b4bfd2', '#ccd5e3']), plankLen: 4, rail: cap ? C.gold : wax, seam: C.fogD, deck: '#a7b2c9', inner: '#b4bfd2', transom: '#a7b2c9' }); s.addGuns([0.28, 0.4, 0.52, 0.64], 0.62, { lid: C.fogL, color: dk, ring: '#7a85a6', hole: '#444d6c' });
    const c1 = cap ? '#eef2fa' : C.fogL, c2 = cap ? C.gold : '#aebbd2'; for (const [z, h, sd] of [[-3, 14, 4], [4, 12.4, 6]]) { const m = s.addMast(z, h, { color: '#7a85a6', yard: [[h - 1.4, 7]], r: 0.28, cloth: C.fogL, flag: cap && z < 0 ? C.gold : null, flagLen: LONG }); s.hang(m, makeSail((u, t) => [(u - 0.5) * (6.6 - t * 0.6), -(h - 4.4) * t * (1 - 0.13 * Math.abs(Math.sin(u * 9.4)) - 0.05 * Math.sin(u * 23)), Math.sin(Math.PI * t * 0.7) * 1.1 + Math.sin(u * 14) * 0.16], (u, t) => (Math.floor(u * 5) % 2 ? c1 : t > 0.86 && cap ? c1 : c2), { nx: 15, seed: sd }), 0, h - 1.5, 0.4); }
    const k = new Kit(), b = s.form(1, 1), lamp = new Kit(), flame = (x, y, z, q = 1) => lamp.cone(0.17 * q, 0.6 * q, glow, { p: [x, y + 0.3 * q, z], seg: 6 }).ball(0.17 * q, glow, { p: [x, y + 0.03, z], det: 1 });
    // wax runs down from the rail; stubs of candle burn along it
    for (const sd of [1, -1]) for (let i = 0; i < 15; i++) { const u = 0.05 + i * 0.062, d = 0.07 + 0.15 * Math.abs(Math.sin(i * 2.4 + sd)) ** 2, rw = 0.17 + 0.09 * Math.abs(Math.sin(i * 1.7)), a = s.side(sd, u, 1, 0.12), e = s.side(sd, u, 1 - d, 0.1); k.spar([a.x, a.y + 0.15, a.z], e.toArray(), rw + 0.06, rw * 0.75, wax, 5).ball(rw, wax, { p: e.toArray(), det: 0 }); if (i % 5 === 2) { const h = 0.75 + (i % 2) * 0.35; k.cyl(0.24, 0.3, h, wax, { p: [a.x - sd * 0.1, a.y + 0.34 + h / 2, a.z], seg: 7 }); flame(a.x - sd * 0.1, a.y + 0.36 + h, a.z); } }
    // the cabin is a candle snuffer
    const hy = s.deckY(0.2), hz = -6.2; k.cyl(1.25, 1.75, 1.5, dk, { p: [0, hy + 0.75, hz], seg: 11 }).cyl(1.9, 1.9, 0.2, '#7a85a6', { p: [0, hy + 0.15, hz], seg: 11 }).cyl(0.35, 1.25, 1.5, dk, { p: [0, hy + 2.25, hz], seg: 11 }).ball(0.42, cap ? C.gold : '#7a85a6', { p: [0, hy + 3.15, hz], det: 1 }).spar([0, hy + 2.3, hz - 0.5], [0, hy + 3.4, hz - 3.4], 0.16, 0.13, '#7a85a6', 6); for (const sd of [1, -1]) lamp.cyl(0.36, 0.36, 0.14, glow, { p: [sd * 1.5, hy + 0.95, hz], r: [0, 0, Math.PI / 2 + sd * 0.32], seg: 10 });
    // a lantern on a crook out over the bow
    const ly = b[1] + 1.7, lz = b[2] + 2.6; k.spar([0, b[1], b[2] - 1], [0, b[1] + 3.4, b[2] + 1.2], 0.2, 0.15, '#7a85a6').spar([0, b[1] + 3.4, b[2] + 1.2], [0, b[1] + 3.5, b[2] + 2.3], 0.15, 0.13, '#7a85a6').spar([0, b[1] + 3.5, b[2] + 2.3], [0, ly + 0.9, lz], 0.13, 0.08, '#7a85a6').cone(0.8, 0.55, dk, { p: [0, ly + 0.9, lz], seg: 8 }).cyl(0.62, 0.7, 0.2, dk, { p: [0, ly - 0.72, lz], seg: 8 }); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.785; k.spar([Math.cos(a) * 0.62, ly - 0.7, lz + Math.sin(a) * 0.62], [Math.cos(a) * 0.62, ly + 0.7, lz + Math.sin(a) * 0.62], 0.06, 0.06, dk, 4); }
    lamp.ball(0.62, '#fff6c9', { p: [0, ly, lz], det: 2 }); for (const sd of [1, -1]) { s.rope(k, s.side(sd, 0.36, 1).toArray(), [0, 10, -3]); s.rope(k, s.side(sd, 0.68, 1).toArray(), [0, 9.6, 4]); } s.put(k); s.rigged(); const lm = s.put(lamp, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }), false); s.lampMesh = lm; s.lampAt = V(0, ly, lz);
    s.addCrew({ top: '#8d98b3', hat: C.fogL, style: 'hood', skin: C.skin2 }, 0.9, -3.6, 0.3, null, 'wheel'); s.addCrew({ top: '#a7b2c9', hat: '#7a85a6', style: 'hood', skin: C.skin1 }, -0.9, 1, -0.9, null, 'haul'); s.addCrew({ top: '#b4bfd2', hat: '#8d98b3', style: 'hood', skin: C.skin3 }, 0.6, 6.4, 0.5); if (cap) { s.addCrew({ top: dk, hat: wax, style: 'candle', skin: C.skin3, scale: 1.45, sash: C.gold }, 0, -8.6, 0); s.body.add(partModel('fogbell', s)); }
    s.extra = (st) => { lm.material.opacity = st.tell ? 1 : Math.max(0.12, st.reveal); lm.visible = true; }; return s;
  },
  bakery(cap) {
    const L = 19, s = new Ship3D(hullForm({ len: L, beam: 7.8, rail: 2.7, sheerBow: 0.8, sheerStern: 0.8, depth: 1.5, stern: 0.78, fine: 2.4, rake: 0.8 }), L), bun = '#e3a04c', bunD = '#c9813a', icing = '#fff3df';
    s.addHull({ rows: 6, stations: 22, colourAt: cycle(cap ? ['#c4742c', '#e0a050', '#b5652a'] : [C.crust, '#e0a050', '#c87d34', C.crustD]), plankLen: 4, rail: cap ? C.gold : C.dough, deck: '#f0cf96', inner: '#e8bf7e', transom: bunD }); if (cap) s.addGuns([0.34, 0.48, 0.62], 0.62, { lid: C.dough, scale: 1.1 });
    const k = new Kit(), y = s.deckY(0.3), lz = -4; k.ball(3, bun, { p: [0, y + 1.4, lz], s: [1, 0.95, 1.35], det: 3 });
    // scored crust: three pale slashes that hug the loaf
    for (let i = 0; i < 3; i++) for (let j = 0; j < 6; j++) { const at = (q) => { const x = -1.8 + q * 0.6, z = lz + (i - 1) * 1.9 + x * 0.35, r = 1 - (x / 3) ** 2 - ((z - lz) / 4.05) ** 2; return [x, y + 1.42 + 2.85 * Math.sqrt(Math.max(0.05, r)), z]; }; const w = 0.2 + 0.16 * Math.sin((j + 0.5) / 6 * Math.PI); k.spar(at(j), at(j + 1), w, w, C.dough, 6); }
    k.box(1.6, 1.8, 0.3, C.brownD, { p: [-0.7, y + 0.9, 0.05] }).ball(0.1, C.gold, { p: [-0.2, y + 0.9, 0.25], det: 0 }); // door, hatch and striped awning
    for (const sd of [1, -1]) { k.box(0.2, 1, 2.4, C.yellow, { p: [sd * 2.98, y + 1.7, lz] }).box(0.7, 0.16, 2.9, C.brown, { p: [sd * 3.1, y + 1.12, lz] }); for (let i = 0; i < 6; i++) k.box(1.25, 0.12, 0.52, i % 2 ? icing : C.redL, { p: [sd * 3.3, y + 2.55, lz - 1.3 + i * 0.52], r: [0, 0, -sd * 0.55] }).ball(0.26, i % 2 ? icing : C.redL, { p: [sd * 3.82, y + 2.2, lz - 1.3 + i * 0.52], s: [0.35, 1, 1], det: 1 }); for (let i = 0; i < 3; i++) k.ball(0.3, i % 2 ? C.dough : bun, { p: [sd * 3.15, y + 1.42, lz - 0.85 + i * 0.85], s: [1, 0.75, 1.1], det: 1 }); }
    k.cyl(0.6, 0.72, 3, C.cream, { p: [1.5, y + 4.7, -5.6] }).cyl(0.82, 0.82, 0.4, C.redL, { p: [1.5, y + 6.1, -5.6] }); s.smokeAt = V(1.5, y + 6.6, -5.6);
    const b = s.form(1, 1), P0 = V(0, b[1] - 0.1, b[2] - 1.6), P1 = V(0, b[1] + 1.8, b[2] + 4.6), bag = (t) => P0.clone().lerp(P1, t).toArray(); k.spar(bag(0), bag(0.5), 0.55, 0.68, bun, 9).spar(bag(0.5), bag(0.95), 0.68, 0.45, bun, 9).ball(0.47, bun, { p: bag(0.95), det: 1 }); for (let i = 0; i < 4; i++) { const p = bag(0.36 + i * 0.16); k.box(1.05 - i * 0.07, 0.24, 0.3, C.dough, { p: [0, p[1] + 0.52 - i * 0.03, p[2]], r: [-0.3, 0.65, 0] }); }
    // a pretzel for a shop sign, hung off the stern
    const st = s.form(0, 1), py = st[1] + 2.9, pz = st[2] - 0.5; k.spar([0, st[1], st[2]], [0, st[1] + 5, st[2] - 0.5], 0.17, 0.14, C.brownD, 6); let last = null; for (let i = 0; i <= 22; i++) { const a = i / 22 * 6.283 + 1.57, q = [Math.sin(a * 2) * 1.25 + Math.cos(a) * 0.55, py + Math.sin(a) * 1.15 + Math.cos(a * 2) * 0.35, pz - 0.4 - Math.sin(a * 3) * 0.12]; if (last) k.spar(last, q, 0.27, 0.27, bunD, 6); last = q; }
    for (const [x, z] of [[2, 2.2], [-2.2, 2.6], [2.1, 4.2]]) k.box(1.35, 1.3, 1.35, C.brown, { p: [x, y + 0.65, z], r: [0, x, 0] }).box(1.42, 0.2, 1.42, C.sand, { p: [x, y + 0.95, z], r: [0, x, 0] }).box(1.42, 0.2, 1.42, C.sand, { p: [x, y + 0.3, z], r: [0, x, 0] });
    k.cyl(0.62, 0.5, 1.2, C.sand, { p: [-2, y + 0.6, 4.6], seg: 9 }).cyl(0.66, 0.66, 0.14, C.brown, { p: [-2, y + 0.9, 4.6], seg: 9 }); for (let i = 0; i < 5; i++) { const a = i * 1.257; k.spar([-2 + Math.sin(a) * 0.25, y + 0.8, 4.6 + Math.cos(a) * 0.25], [-2 + Math.sin(a) * 0.62, y + 2.3 + (i % 2) * 0.3, 4.6 + Math.cos(a) * 0.62], 0.16, 0.14, i % 2 ? bun : bunD, 6); }
    for (const sd of [1, -1]) { s.rope(k, s.side(sd, 0.58, 1).toArray(), [0, 10, 3.4]); s.rope(k, s.side(sd, 0.76, 1).toArray(), [0, 10, 3.4]); } s.put(k); s.rigged();
    const stripes = cap ? [[0, 0.2, -1, 2, C.gold], [0.4, 0.6, -1, 2, C.gold], [0.8, 1, -1, 2, C.gold]] : [[0.2, 0.4, -1, 2, C.redL], [0.6, 0.8, -1, 2, C.redL]], m = s.addMast(3.4, 13, { yard: [[11.4, 7.6]], r: 0.36, cloth: C.cream, flag: cap ? C.gold : C.redL, flagLen: cap ? LONG : 2.4 }); s.hang(m, squareSail(7.2, 8.6, 7.2, 2.3, C.cream, stripes, 4), 0, 11.3, 0.45);
    s.addCrew({ top: C.cream, hat: '#ffffff', style: 'chef', skin: C.skin2, sash: C.redL }, -1.6, 0.9, 0.3, null, 'haul'); s.addCrew({ top: C.cream, hat: '#ffffff', style: 'chef', skin: C.skin3, sash: C.redL }, 0.6, 6, 0); s.addCrew({ top: C.redL, hat: '#ffffff', style: 'chef', skin: C.skin1 }, 1.6, -8.1, 0, null, 'wheel'); if (cap) { s.addCrew({ top: C.redL, hat: C.gold, style: 'chef', skin: C.skin1, scale: 1.55, sash: C.gold }, 0.5, 1.4, 0); s.body.add(partModel('dough', s)); } return s;
  },
  nocturne() {
    const L = 48, s = new Ship3D(hullForm({ len: L, beam: 11.6, rail: 6, sheerBow: 2.2, sheerStern: 1.2, depth: 2.6, stern: 0.8, fine: 1.7, rake: 3.4 }), L); s.big = true; const black = '#17142e', wine = '#c23a3a', wineD = '#962a36';
    const vs = [0, 0.16, 0.3, 0.41, 0.52, 0.77, 0.88, 1], col = (r, i) => (r === 4 ? (i % 2 ? C.ivory : C.bone) : ['#262044', '#2e2856', '#221d3e'][(i * 5 + r) % 3]); s.addHull({ rows: 7, vs, even: (r) => r === 4, stations: 40, colourAt: col, plankLen: 4, rail: C.gold, railW: 0.75, railH: 0.6, deck: '#241f42', seam: '#6b3a34', seamH: 0.05, inner: wine, deckDrop: 1.5 });
    // black keys: guns with gold muzzles. index 0 is at the bow.
    for (const sd of [1, -1]) for (let i = 0; i < 10; i++) { const z = (4.5 - i) * 4.1, u = (z + L / 2) / L, p = s.side(sd, u, 0.69), k = new Kit(); k.box(0.95, 1.55, 1.15, black, { p: [0.12, 0.16, 0] }).box(0.99, 0.3, 1.19, '#3a3468', { p: [0.12, -0.56, 0] }).cyl(0.34, 0.4, 1.5, C.gold, { p: [1.05, -0.1, 0], r: [0, 0, -Math.PI / 2], seg: 8 }).cyl(0.44, 0.44, 0.26, C.yellow, { p: [1.72, -0.1, 0], r: [0, 0, -Math.PI / 2], seg: 8 }); const g = new THREE.Group(), c = k.mesh(); g.add(c); g.position.copy(p); g.rotation.y = sd > 0 ? 0 : Math.PI; g.userData = { x: p.x, s: sd, c, press: 0, i }; s.body.add(g); s.guns[sd].push(g); }
    const k = new Kit(), y = s.deckY(0.5); // the harp and strings under the lid
    for (let i = 0; i < 24; i++) k.box(8.6 - Math.abs(i - 7) * 0.2, 0.12, 0.17, i % 6 === 0 ? C.yellow : C.gold, { p: [0, y + 1, -12 + i * 0.95] }); for (const sd of [1, -1]) k.box(0.4, 0.5, 23, C.gold, { p: [sd * 4.2, y + 0.9, -1] }); k.box(9.2, 0.8, 1.4, black, { p: [0, y + 0.6, 10.6] });
    k.box(3.6, 1.2, 1.3, wine, { p: [0, y + 0.6, -18.8] }).box(5.4, 1.7, 0.6, black, { p: [0, y + 1.2, -15.4] }).box(5.2, 0.3, 1.1, C.ivory, { p: [0, y + 1.9, -16.1] }).box(5.4, 1.5, 0.16, '#3a3468', { p: [0, y + 2.9, -15.2], r: [0.25, 0, 0] }).box(2.2, 1.2, 0.1, C.ivory, { p: [0, y + 2.95, -15.42], r: [0.25, 0, 0] }); for (let i = 0; i < 9; i++) if (i % 7 !== 2 && i % 7 !== 6) k.box(0.3, 0.16, 0.65, black, { p: [-2.2 + i * 0.55, y + 2.1, -15.9] });
    for (let i = 0; i < 7; i++) { const [, by, bz] = s.form(0, 0.645), x = (i - 3) * 1.15; k.box(0.07, 1.95, 0.12, '#7f7a99', { p: [x + 0.57, by, bz - 0.02], r: [-0.12, 0, 0] }); if (i % 7 !== 3) k.box(0.62, 1.2, 0.3, black, { p: [x, by + 0.36, bz - 0.05], r: [-0.12, 0, 0] }); } s.put(k); // keys across the stern
    // the lid, a grand piano outline hinged along the starboard side
    const lid = new THREE.Group(), pts = [[-14, 0], [10, 0], [12.5, 3], [11, 8], [6.5, 10.5], [2.5, 12], [-1, 16], [-6, 19], [-12, 18.5], [-14, 15]], sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), mk = (d, c) => { const q = new Kit(); q.add(new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }), c); return q.mesh(); };
    const edge = new Kit(); pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; edge.spar([p[0], p[1], 0.25], [q[0], q[1], 0.25], 0.36, 0.36, C.gold, 6).ball(0.36, C.gold, { p: [p[0], p[1], 0.25], det: 1 }); }); lid.add(mk(0.5, '#28224a'), edge.mesh()); lid.rotation.y = Math.PI / 2; const hinge = new THREE.Group(); hinge.position.set(-4.6, y + 1.2, -1); hinge.add(lid); s.body.add(hinge); s.lid = hinge; s.lidA = 0; s.lidV = 0;
    const prop = new Kit(); prop.spar([3.4, y + 0.8, 5], [-3.4, y + 9, 5], 0.26, 0.22, C.gold); s.prop = s.put(prop);
    for (const [z, h] of [[15.5, 17.5], [-13, 16.5]]) { const m = s.addMast(z, h, { color: C.gold, yard: [[h - 1.6, 9]], yardColor: C.brown, r: 0.5, snap: 6, cloth: wine, flag: wine, flagLen: 4 }); s.hang(m, squareSail(8, 9.6, 8.6, 2.5, wine, [0, 2, 4, 6, 8].map((i) => [i / 10 + 0.001, i / 10 + 0.1, -1, 2, wineD]), z), 0, h - 1.7, 0.6); }
    const glow = new Kit(), posts = new Kit(); for (const [z, x] of [[21, 0], [-22.4, 3], [-22.4, -3], [2, 5.4], [2, -5.4]]) { const small = Math.abs(x) > 5, yy = s.form((z + 24) / 48, 1)[1] + (small ? 1.7 : 2.6), q = small ? 0.55 : 1; glow.ball(0.95 * q, '#ffe9a6', { p: [x, yy, z], det: 2 }); posts.cyl(0.14 * q, 0.14 * q, 2.6 * q, C.gold, { p: [x, yy - 1.6 * q, z] }).cyl(0.5 * q, 0.3 * q, 0.35 * q, C.gold, { p: [x, yy - 0.9 * q, z] }).cone(0.4 * q, 0.5 * q, C.gold, { p: [x, yy + 1.1 * q, z] }); } s.body.add(glow.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); s.put(posts);
    const lg = s.addCrew({ top: wine, hat: black, style: 'tall', skin: C.skin1, scale: 2, sash: C.gold }, 0, -18, 0, y + 1.2, 'haul'); lg.userData.largo = true; for (const [x, z] of [[2.6, 17.6], [-2.4, 17], [3.2, -14], [-3.4, 13]]) s.addCrew({ top: '#4b4480', hat: C.gold, skin: C.skin2, scale: 1.15 }, x, z, x > 0 ? 0.8 : -0.8, null, z > 0 ? 'haul' : null);
    s.guns[1].forEach((g) => { g.userData.boss = true; }); const dull = toon({ color: '#6d6a86' });
    s.play = (sd, i) => { const g = s.guns[sd][i]; if (g) g.userData.press = 1; };
    s.extra = (st, dt) => { // shot down, the lid drops like a stone and bounces once
      const down = st.sails <= 0; if (down) { s.lidV += dt * 5.5; s.lidA += s.lidV * dt; if (s.lidA > 1) { s.lidA = 1; s.lidV = s.lidV > 1 ? -s.lidV * 0.28 : 0; s.jolt = s.jolt === undefined ? 1 : s.jolt; } } else { s.lidA += (0 - s.lidA) * Math.min(1, dt); s.lidV = 0; s.jolt = undefined; } if (s.jolt > 0) { s.jolt = Math.max(0, s.jolt - dt * 1.4); s.body.rotation.z += Math.sin(s.jolt * 22) * 0.03 * s.jolt; }
      s.lid.rotation.z = -0.28 - s.lidA * 1.27; lid.scale.y = 1 - 0.45 * s.lidA * s.lidA; s.prop.visible = !down; const live = st.keys || null;
      for (const sd of [1, -1]) s.guns[sd].forEach((g, i) => { g.userData.press = Math.max(0, g.userData.press - dt * 2.6); const mute = live && !live.includes(i); g.userData.c.material = mute ? dull : shared; g.position.x = g.userData.x - sd * g.userData.press * 0.7 - (mute ? sd * 0.45 : 0); g.rotation.z = -g.userData.press * 0.2 - (mute ? 0.5 : 0); g.rotation.x = 0; g.rotation.y = sd > 0 ? 0 : Math.PI; }); }; return s;
  },
};
export function buildRival(kind, captain = false) { const s = makers[kind](captain); if (captain && kind !== 'nocturne') s.root.scale.setScalar(1.12); return s; }
export { squareSail };
