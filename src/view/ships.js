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
  m.userData.tear = (u) => { out.setDrawRange(0, Math.round(N * (1 - u)) * 3); }; return m;
}
const squareSail = (top, bot, h, bulge, color, patches = [], seed = 1) => makeSail((s, t) => {
  const x = (s - 0.5) * (top + (bot - top) * t), belly = Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.07)), 0.8);
  const side = 1 - Math.pow(Math.abs(s - 0.5) * 2, 2.4) * 0.55; const lift = t > 0.6 ? (t - 0.6) / 0.4 * (1 - Math.pow((s - 0.5) * 2, 2)) * h * 0.09 : 0;
  return [x, -h * t + lift, bulge * belly * side];
}, (s, t) => { for (const [s0, s1, t0, t1, c] of patches) if (s > s0 && s < s1 && t > t0 && t < t1) return c; return color; }, { seed });
const triSail = (a, b, c, bulge, color, stripe = null, seed = 1, n = 12) => makeSail((s, t) => {
  // a: head, b: tack, c: clew
  const p = [0, 1, 2].map((i) => (a[i] * (1 - t) + b[i] * t) * (1 - s) + (a[i] * (1 - t) + c[i] * t) * s); p[0] += bulge * Math.sin(Math.PI * s) * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.05)); return p;
}, (s, t) => (stripe ? stripe(s, t) : color), { nx: 8, ny: n, seed });

/** One sailor. Eyes look along +z. */
export function sailor({ top = C.red, hat = C.navy, skin = C.skin1, style = 'cap', brim = null, scale = 1 }) {
  const k = new Kit();
  k.cyl(0.3, 0.52, 1.15, top, { seg: 9, p: [0, 0.58, 0] }).ball(0.4, skin, { p: [0, 1.42, 0], smooth: true });
  for (const s of [1, -1]) k.spar([s * 0.3, 0.98, 0], [s * 0.5, 0.72, 0.42], 0.13, 0.11, top).ball(0.13, skin, { p: [s * 0.5, 0.72, 0.45], det: 1 }).ball(0.05, '#1b1838', { p: [s * 0.14, 1.45, 0.38], det: 1 });
  k.ball(0.07, skin, { p: [0, 1.36, 0.41], det: 1 });
  if (style === 'cap') k.dome(0.44, hat, { p: [0, 1.5, 0], seg: 9 }).cyl(0.45, 0.45, 0.1, hat, { p: [0, 1.5, 0], seg: 9 });
  if (style === 'bun') k.dome(0.45, hat, { p: [0, 1.42, -0.04], seg: 9, cut: 1.7 }).ball(0.23, hat, { p: [0, 2, -0.08], det: 1 });
  if (style === 'hair') k.dome(0.46, hat, { p: [0, 1.44, -0.03], seg: 8, cut: 1.65 }).ball(0.16, hat, { p: [0.3, 1.55, 0.24], det: 1 });
  if (style === 'wide') k.cyl(0.78, 0.8, 0.08, hat, { p: [0, 1.62, 0], seg: 11 }).cyl(0.32, 0.4, 0.36, hat, { p: [0, 1.82, 0], seg: 9 }).cyl(0.41, 0.41, 0.1, brim || C.yellow, { p: [0, 1.7, 0], seg: 9 });
  if (style === 'tall') k.cyl(0.55, 0.55, 0.07, hat, { p: [0, 1.66, 0], seg: 10 }).cyl(0.4, 0.34, 0.8, hat, { p: [0, 2.05, 0], seg: 9 }).cyl(0.36, 0.36, 0.12, brim || C.gold, { p: [0, 1.78, 0], seg: 9 });
  if (style === 'chef') k.cyl(0.36, 0.34, 0.3, hat, { p: [0, 1.76, 0], seg: 9 }).ball(0.42, hat, { p: [0, 2.08, 0], s: [1, 0.7, 1], det: 1 });
  if (style === 'hood') k.cone(0.52, 1.1, hat, { p: [0, 1.75, -0.08], seg: 8 });
  const m = k.mesh(); m.scale.setScalar(scale); return m;
}

const cannon = (color = C.navy, scale = 1, ring = C.navyL) => { const k = new Kit(); k.cyl(0.24, 0.32, 1.5, color, { p: [0.55, 0, 0], r: [0, 0, -Math.PI / 2] }).cyl(0.34, 0.34, 0.34, color, { p: [1.28, 0, 0], r: [0, 0, -Math.PI / 2] }).cyl(0.36, 0.36, 0.14, ring, { p: [0.62, 0, 0], r: [0, 0, -Math.PI / 2] }); const m = k.mesh(); m.scale.setScalar(scale); return m; };

/** Base class: a tilting body with guns, rig, crew and wounds. */
class Ship3D {
  constructor(form, len) {
    this.form = form; this.len = len; this.root = new THREE.Group(); this.body = new THREE.Group(); this.root.add(this.body);
    this.guns = { 1: [], '-1': [] }; this.masts = []; this.sails = []; this.crew = []; this.wounds = []; this.lamps = []; this.t = Math.random() * 9; this.kick = { 1: 0, '-1': 0 }; this.duck = 0; this.sinkRoll = Math.random() < 0.5 ? 1 : -1; this.furl = 1; this.smokeAt = null;
  }
  side(s, u, v, out = 0) { const [w, y, z] = this.form(u, v); return V(s * (w + out), y, z); }
  addHull(opts) { const k = new Kit(); const info = buildHull(k, this.form, opts); this.deckY = info.deckY; this.hullOpts = opts; this.hull = k.mesh(); this.body.add(this.hull); return this; }
  rebuildHull(colourAt) { const k = new Kit(); buildHull(k, this.form, { ...this.hullOpts, colourAt }); this.hull.geometry.dispose(); this.hull.geometry = k.geometry(); }
  put(kit, mat, shadow) { const m = kit.mesh(mat, shadow); this.body.add(m); return m; }
  addGuns(us, v, { lid = C.cream, color, scale = 1, ring, hole = '#17153a' } = {}) {
    const k = new Kit(); for (const s of [1, -1]) us.forEach((u) => {
      const p = this.side(s, u, v), q = this.side(s, u + 0.02, v), yaw = Math.atan2(-(q.x - p.x) * 1, q.z - p.z) * 0.6; k.box(0.24, 0.95 * scale, 1.05 * scale, hole, { p: [p.x - s * 0.02, p.y, p.z], r: [0, -yaw, 0] }).box(0.6, 0.12, 1.25 * scale, lid, { p: [p.x + s * 0.28, p.y + 0.62 * scale, p.z], r: [0, 0, s * 0.18] });
      const g = new THREE.Group(); const c = cannon(color, scale, ring); g.add(c); g.position.copy(p); g.rotation.y = s > 0 ? 0 : Math.PI; g.userData = { x: p.x, s, c, dead: false, u }; this.body.add(g); this.guns[s].push(g);
    }); this.put(k); return this;
  }
  addMast(z, h, { r = 0.3, color = C.brown, rake = 0, yard = [], yardColor, nest = null, base = null, flag = null } = {}) {
    const m = new THREE.Group(); const y = base ?? this.deckY(z / this.len + 0.5); m.position.set(0, y, z); m.rotation.x = rake; const k = new Kit(); k.cyl(r * 0.62, r, h, color, { p: [0, h / 2, 0] });
    for (const [yy, w] of yard) k.spar([-w / 2, yy, r], [w / 2, yy, r], 0.17, 0.17, yardColor || color);
    if (nest) k.cyl(0.95, 0.62, 0.7, nest[1], { p: [0, nest[0], 0], seg: 9 });
    m.add(k.mesh()); if (flag) { const f = makeSail((s, t) => [0, (0.5 - t) * 1.3 * (1 - s * 0.95), -s * 2.4], () => flag, { nx: 5, ny: 2 }); f.position.set(0, h - 0.7, 0); m.add(f); this.flag = f; }
    this.body.add(m); this.masts.push(m); m.userData = { rake, fall: 0 }; return m;
  }
  hang(mast, sail, x, y, z) { sail.position.set(x, y, z); mast.add(sail); sail.userData.y = y; this.sails.push(sail); return sail; }
  rope(k, a, b) { k.spar(a, b, 0.055, 0.055, C.mast, 4); }
  addCrew(o, x, z, yaw = 0, y = null) { const m = sailor(o); const yy = y ?? this.deckY(z / this.len + 0.5); m.position.set(x, yy, z); m.rotation.y = yaw; m.userData = { y: yy, yaw, ph: Math.random() * 6, s: m.scale.x }; this.body.add(m); this.crew.push(m); return m; }

  setFade(op) {
    if (!this.fadeMats) { this.fadeMats = []; const map = new Map(); this.root.traverse((o) => { if (o.isMesh && o.material.isMeshToonMaterial) { if (!map.has(o.material)) { const c = o.material.clone(); c.transparent = true; map.set(o.material, c); this.fadeMats.push(c); } o.material = map.get(o.material); } }); }
    for (const m of this.fadeMats) { m.opacity = op; m.depthWrite = op > 0.35; } const vis = op > 0.02, sh = op > 0.8; if (this._sh !== sh) { this._sh = sh; this.root.traverse((o) => { if (o.isMesh) o.castShadow = sh; }); } this.root.visible = vis;
  }
  addWound(a, s) {
    const u = Math.min(0.9, Math.max(0.08, a / this.len + 0.5)), p = this.side(s, u, 0.46 + 0.12 * Math.sin(a * 7), 0.05), k = new Kit(); const T = []; const n = 9; const ring = []; for (let i = 0; i < n; i++) { const an = i / n * Math.PI * 2, r = i % 2 ? 0.42 : 0.86; ring.push([0, Math.sin(an) * r * 0.8, Math.cos(an) * r]); }
    for (let i = 0; i < n; i++) T.push([[0, 0, 0], ring[i], ring[(i + 1) % n], '#1a1538'], [[0, 0, 0], ring[(i + 1) % n], ring[i], '#1a1538']); k.tris(T);
    for (let i = 0; i < 4; i++) { const an = i * 1.7 + a; k.box(0.12, 0.2, 0.75, '#7a4430', { p: [s * 0.12, Math.sin(an) * 0.65, Math.cos(an) * 0.75], r: [an, s * 0.5, 0] }); }
    const m = k.mesh(); m.castShadow = false; m.position.copy(p); this.body.add(m); this.wounds.push(m); return p;
  }
  syncWounds(holes) { if (this.wounds.length > holes.length) { while (this.wounds.length > holes.length) { const m = this.wounds.pop(); m.geometry.dispose(); this.body.remove(m); } } while (this.wounds.length < Math.min(14, holes.length)) { const h = holes[this.wounds.length]; this.addWound(h.a, h.s); } }
  muzzle(side, i) { const g = this.guns[side][Math.min(i, this.guns[side].length - 1)]; const v = V(0, 0, 0); if (!g) return this.root.getWorldPosition(v); v.set(1.7, 0, 0); return g.localToWorld(v); }

  /** Match the picture to the simulation. */
  update(s, sea, dt, calm = 1) {
    this.t += dt; const y = sea.height(s.x, s.z) * calm; const low = s.maxHull ? (1 - s.hull / s.maxHull) * 0.55 : 0, sink = s.sink || 0;
    this.root.position.set(s.x, y - low - sink * sink * 17, s.z); this.root.rotation.y = s.heading;
    const roll = s.waveRoll * calm + s.leanNow * (0.5 + 0.5 * calm); this.body.rotation.set(-s.pitch * calm * 0.8 - sink * 0.55, 0, roll + sink * 0.5 * this.sinkRoll + (s.stun > 0 ? Math.sin(this.t * 31) * 0.012 : 0), 'YXZ');
    const torn = 1 - (s.maxSails ? s.sails / s.maxSails : 1); this.torn = torn;
    const n = this.sails.length; this.sails.forEach((m, i) => { const u = Math.min(1, Math.max(0, torn * (1 + (n - 1) * 0.35) - i * 0.35 * torn)); m.userData.tear(Math.min(0.94, u * 0.8)); m.visible = !(torn >= 0.999 && m.userData.drops !== false); });
    const wind = 0.75 + 0.25 * Math.min(1, s.speed / 8) + 0.05 * Math.sin(this.t * 3.1); for (const m of this.sails) if (!m.userData.tri) m.scale.z = wind * (0.55 + 0.45 * this.furl); else m.scale.x = (m.userData.lee || 1) * (0.8 + 0.2 * Math.sin(this.t * 2.2 + m.position.z)); if (this.flag) { this.flag.rotation.y = Math.sin(this.t * 5) * 0.25; }
    const alive = s.maxGuns ? s.guns / s.maxGuns : 1; for (const k of [1, -1]) { this.kick[k] = Math.max(0, this.kick[k] - dt * 2.4); const gs = this.guns[k], n = Math.ceil(gs.length * alive - 0.001); gs.forEach((g, i) => { const d = (i * 2) % gs.length + ((gs.length % 2 === 0 && i * 2 >= gs.length) ? 1 : 0) >= n; g.userData.dead = d; g.position.x = g.userData.x - k * this.kick[k] * 0.8; g.rotation.z += ((d ? -0.75 : 0) - g.rotation.z) * Math.min(1, dt * 6); g.rotation.x = d ? 0.4 : 0; }); }
    this.duck += (((s.brace > 0 || (s.tell && s.kind !== 'player')) ? 1 : 0) - this.duck) * Math.min(1, dt * 16);
    for (const c of this.crew) { const u = c.userData; c.scale.y = u.s * (1 - 0.42 * this.duck); c.position.y = u.y + Math.abs(Math.sin(this.t * 2.4 + u.ph)) * 0.07 * (1 - this.duck); c.rotation.z = -roll * 0.55; if (u.cheer > 0) { u.cheer -= dt; c.position.y += Math.abs(Math.sin(u.cheer * 9)) * 0.6; } }
    this.masts.forEach((m, i) => { const down = this.torn >= 0.999 && m.userData.falls !== false; m.userData.fall += ((down ? 1 : 0) - m.userData.fall) * Math.min(1, dt * 1.6); m.rotation.x = m.userData.rake + m.userData.fall * (i % 2 ? -0.5 : 0.42); m.rotation.z = m.userData.fall * (i % 2 ? 0.5 : -0.35); });
    this.extra?.(s, dt);
  }
  cheer() { for (const c of this.crew) c.userData.cheer = 2.4; }
  dispose() { discard(this.root); for (const m of this.fadeMats || []) m.dispose(); }
}

/** Take a model away and free what it held on the graphics card. */
export function discard(g) { g.traverse((o) => { if (o.isMesh) o.geometry.dispose(); }); g.removeFromParent(); }

// ---- parts you can see ----------------------------------------------------
/** Bolt a part onto a ship. Returns the group so it can be swapped later. */
export function partModel(key, ship) {
  const g = new THREE.Group(), k = new Kit(); const L = ship.len, bow = ship.form(1, 1), by = bow[1], bz = bow[2];
  if (key === 'needle') { k.cyl(0.75, 0.75, 1.1, C.yellow, { p: [0, by - 1.5, bz - 0.1], r: [Math.PI / 2, 0, 0], seg: 10 }).cone(0.6, 5.4, C.purple, { p: [0, by - 1.5, bz + 3.1], r: [Math.PI / 2, 0, 0], seg: 6 }); }
  if (key === 'ladle' || key === 'spoon') { const big = key === 'ladle' ? 1.75 : 1; k.spar([0, by + 0.1, bz - 1.6], [0, by + 1.7, bz + 3], 0.26, 0.2, C.brown).cyl(1.05 * big, 0.6 * big, 0.95 * big, '#c9cde9', { p: [0, by + 1.5 - 0.3 * big, bz + 3 + big * 0.7], seg: 10 }).cyl(0.93 * big, 0.93 * big, 0.03, '#9fa5cf', { p: [0, by + 1.5 + 0.18 * big, bz + 3 + big * 0.7], seg: 10 }); }
  if (key === 'fogbell') { k.spar([-0.9, by, bz - 1], [-0.5, by + 3, bz + 0.6], 0.14, 0.12, C.brown).spar([0.9, by, bz - 1], [0.5, by + 3, bz + 0.6], 0.14, 0.12, C.brown).spar([-0.7, by + 3, bz + 0.6], [0.7, by + 3, bz + 0.6], 0.14, 0.14, C.brown).cyl(0.35, 0.95, 1.5, C.gold, { p: [0, by + 2.05, bz + 0.6], seg: 10 }).ball(0.26, C.fogD, { p: [0, by + 1.2, bz + 0.6], det: 1 }); }
  if (key === 'kettleguns') for (const s of [1, -1]) { const p = ship.side(s, 0.5, 0.74); k.cyl(0.62, 0.85, 2.3, C.kettle, { p: [p.x + s * 0.7, p.y, p.z], r: [0, 0, -s * Math.PI / 2], seg: 10 }).cyl(0.78, 0.78, 0.4, C.navy, { p: [p.x + s * 1.85, p.y, p.z], r: [0, 0, -s * Math.PI / 2], seg: 10 }).ball(1.05, C.kettle, { p: [p.x - s * 0.5, p.y + 0.7, p.z] }).cyl(0.16, 0.16, 1.4, C.navy, { p: [p.x - s * 0.5, p.y + 2, p.z] }); }
  if (key === 'comb') for (const s of [1, -1]) for (const g2 of ship.guns[s]) { const p = g2.position; k.cyl(0.4, 0.4, 0.3, C.pink, { p: [p.x + s * 1.75, p.y, p.z], r: [0, 0, Math.PI / 2] }); if (g2 !== ship.guns[s][0]) { const q = ship.guns[s][ship.guns[s].indexOf(g2) - 1].position; const mz = (p.z + q.z) / 2, mx = (p.x + q.x) / 2 + s * 1.7; k.spar([p.x + s * 1.75, p.y - 0.3, p.z], [mx, p.y - 0.95, mz], 0.09, 0.09, C.mint).spar([mx, p.y - 0.95, mz], [q.x + s * 1.75, q.y - 0.3, q.z], 0.09, 0.09, C.mint); } }
  if (key === 'dough') for (const s of [1, -1]) for (const g2 of ship.guns[s]) { const p = g2.position; k.ball(0.5, C.dough, { p: [p.x + s * 1.7, p.y, p.z], det: 1, s: [0.8, 1, 1] }).ball(0.24, C.dough, { p: [p.x + s * 1.75, p.y - 0.6, p.z + 0.1], det: 1 }); }
  if (key === 'rocking') for (const s of [1, -1]) { let last = null; for (let i = 0; i <= 10; i++) { const u = i / 10, z = (u - 0.5) * L * 1.02, y = -0.9 + Math.pow(Math.abs(u - 0.5) * 2, 2) * 3.4, x = s * (ship.side(1, 0.45, 0.35).x + 0.55 - Math.pow(Math.max(0, u - 0.5) * 2, 2) * 2.2); if (last) k.spar(last, [x, y, z], 0.27, 0.27, C.purple); last = [x, y, z]; } for (const u of [0.25, 0.7]) { const p = ship.side(s, u, 0.5); k.spar([p.x, p.y, p.z], [p.x + s * 0.7, p.y - 0.9, p.z], 0.16, 0.16, C.gold); } }
  if (key === 'iron') for (const s of [1, -1]) for (let i = 0; i < 11; i++) { const u0 = 0.05 + i * 0.079, a = ship.side(s, u0, 0.32, 0.12), b = ship.side(s, u0 + 0.072, 0.32, 0.12), c = ship.side(s, u0 + 0.072, 0.56, 0.14), d = ship.side(s, u0, 0.56, 0.14); const q = [a, b, c, d].map((v) => v.toArray()); const col = i % 2 ? C.iron : C.ironD; if (s < 0) k.quad(...q, col); else k.quad(q[3], q[2], q[1], q[0], col); k.ball(0.13, C.gold, { p: [(d.x + c.x) / 2 + s * 0.05, (a.y + d.y) / 2, (a.z + b.z) / 2], det: 0 }); }
  if (key === 'feather') { const st = ship.form(0, 1), y = st[1], z = st[2]; const T = []; for (let i = 0; i < 6; i++) { const t0 = i / 6, t1 = (i + 0.86) / 6, w = Math.sin(Math.PI * (0.18 + t0 * 0.8)) * 1.35, y0 = y - 2.2 + t0 * 6, y1 = y - 2.2 + t1 * 6, zz = z - 0.5 - t0 * t0 * 1.6; for (const s of [1, -1]) T.push([[0, y0, zz], [0, y1, zz - 0.2], [s * w, y1 + 0.5, zz - 0.5], i % 2 ? C.fogL : C.white]); } const g2 = new Kit(); g2.tris(T); const m = g2.mesh(sharedDouble); g.add(m); k.spar([0, y - 2.4, z - 0.4], [0, y + 4, z - 2.2], 0.12, 0.07, C.fogD); }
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
  const wz = -3.6, wy = s.deckY(0.33); k.box(0.24, 1, 0.24, C.brownD, { p: [0, wy + 0.5, wz] }); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; k.spar([Math.cos(a) * 0.62, wy + 1.25 + Math.sin(a) * 0.62, wz], [Math.cos(b) * 0.62, wy + 1.25 + Math.sin(b) * 0.62, wz], 0.09, 0.09, C.orange); if (i < 4) k.spar([Math.cos(a) * 0.8, wy + 1.25 + Math.sin(a) * 0.8, wz], [-Math.cos(a) * 0.8, wy + 1.25 - Math.sin(a) * 0.8, wz], 0.05, 0.05, C.brown); }
  // hatch, soup pot, barrels
  k.box(2, 0.3, 1.8, C.brownD, { p: [0, s.deckY(0.55) + 0.15, 1.3] }).cyl(0.75, 0.6, 0.9, C.navy, { p: [0, s.deckY(0.55) + 0.7, 1.3], seg: 10 }).cyl(0.62, 0.62, 0.04, C.orange, { p: [0, s.deckY(0.55) + 1.16, 1.3], seg: 10 });
  const rl = (u, sd) => s.side(sd, u, 0.99).toArray(); for (const sd of [1, -1]) { for (const u of [0.34, 0.4, 0.46]) s.rope(k, rl(u, sd), [0, 10.4, -1.7]); for (const u of [0.6, 0.65, 0.71]) s.rope(k, rl(u, sd), [0, 10, 4.3]); }
  s.rope(k, [0, s.form(1, 1)[1] + 1.4, s.form(1, 1)[2] + 2.4], [0, 13.6, 4.4]);
  s.put(k);
  const T = C.saffron, m1 = s.addMast(-1.7, 15.8, { yard: [[8, 8.4], [14, 6]], nest: [8.8, C.cream], flag: C.red, r: 0.36 }), m2 = s.addMast(4.3, 14.2, { yard: [[7.6, 7.8], [12.9, 5.6]], nest: [8.4, C.cream], r: 0.34 });
  s.hang(m1, squareSail(5.6, 7.4, 4.9, 1.5, T, [[0.5, 0.8, 0.33, 0.67, '#3b8d86'], [0.1, 0.3, 0.58, 0.83, '#f7ead0']], 3), 0, 13.9, 0.45); s.hang(m2, squareSail(5.2, 6.8, 4.5, 1.4, T, [[0.2, 0.5, 0.33, 0.67, '#3b8d86']], 5), 0, 12.8, 0.42);
  s.hang(m1, squareSail(8, 9.2, 5.6, 1.9, T, [[0.1, 0.4, 0.16, 0.42, C.redL], [0.6, 0.9, 0.5, 0.83, '#f7ead0']], 7), 0, 7.9, 0.45); s.hang(m2, squareSail(7.4, 8.6, 5.4, 1.8, T, [[0.5, 0.8, 0.25, 0.58, C.redL], [0.1, 0.4, 0.5, 0.83, '#3b8d86']], 9), 0, 7.5, 0.42);
  s.topsails = s.sails.slice(0, 2); s.setFurl = (full) => { s.wantFurl = full ? 1 : 0.25; };
  s.wantFurl = 1;
  s.addCrew({ top: '#7c3fa0', hat: C.red, style: 'wide', skin: C.skin3, scale: 1.12 }, 0, -4.6, 0); // Captain Odd Tamarind
  s.addCrew({ top: C.redL, hat: C.navy, style: 'bun', skin: C.skin1 }, 1.7, 5.9, 0.5); s.addCrew({ top: C.teal, hat: C.yellow, style: 'hair', skin: C.skin2 }, -1.7, 1.2, -0.8); s.addCrew({ top: C.orange, hat: C.teal, style: 'cap', skin: C.skin1 }, 1.9, 0.2, 1.2); s.addCrew({ top: C.teal, hat: C.redL, style: 'cap', skin: C.skin3 }, -1.6, 5.6, -0.4);
  s.fitted = {}; s.setParts = (fit) => { for (const slot of ['bow', 'guns', 'keel']) { const key = fit[slot] || (slot === 'bow' ? 'spoon' : null); if (s.fitted[slot]?.key === key) continue; if (s.fitted[slot]) discard(s.fitted[slot].g); s.fitted[slot] = key ? { key, g: partModel(key, s) } : null; if (key) s.body.add(s.fitted[slot].g); } if (fit.bow && fit.bow !== 'ladle') { /* the soup ladle always stays aboard */ } };
  s.setParts(profile.fit);
  s.setPlanks = (list) => s.rebuildHull(colourFrom(list));
  s.extra = (st, dt) => { s.wantFurl = st.sail > 0.6 ? 1 : 0.2; s.furl += (s.wantFurl - s.furl) * Math.min(1, dt * 2.5); for (const m of s.topsails) m.scale.y = Math.max(0.12, s.furl); };
  return s;
}
const roof = (w, d, h, c) => { const a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], e = [w / 2, 0, d / 2], f = [-w / 2, 0, d / 2], p = [-w / 2 + 1, h, 0], q = [w / 2 - 1, h, 0]; return [[a, p, q, c], [a, q, b, c], [e, q, p, c], [e, p, f, c], [f, p, a, c], [b, q, e, c]]; };
const colourFrom = (list) => (row, i, side) => { const k = list[(i * 7 + row) % list.length] || 'own', a = PLANKS[k] || PLANKS.own; return a[(i * 5 + row * 3 + (side > 0 ? 0 : 2)) % a.length]; };
const cycle = (arr) => (row, i) => arr[(i * 5 + row * 3) % arr.length];

// ---- rivals ---------------------------------------------------------------
const makers = {
  snipe(cap) {
    const L = 19, s = new Ship3D(hullForm({ len: L, beam: 4.5, rail: 2, sheerBow: 2.1, sheerStern: 0.3, depth: 1.3, stern: 0.62, fine: 1.2, rake: 3 }), L), trim = cap ? C.gold : C.purple;
    s.addHull({ rows: 6, stations: 26, colourAt: cycle(cap ? ['#f3e7ff', '#cdb8fb', '#e2d2ff', '#b79cf5'] : ['#f6f4ff', '#e6defa', '#ded4f7', '#f1edff']), plankLen: 5, rail: trim, deck: '#cbb7ea', inner: C.lilac, deckDrop: 1 });
    s.addGuns([0.3, 0.42, 0.54], 0.62, { lid: C.purple });
    const k = new Kit(), b = s.form(1, 1); k.spar([0, b[1], b[2] - 1.5], [0, b[1] + 1.8, b[2] + 5.6], 0.34, 0.03, trim, 5); for (const sd of [1, -1]) { s.rope(k, s.side(sd, 0.32, 1).toArray(), [0, 10, -2.9]); s.rope(k, s.side(sd, 0.6, 1).toArray(), [0, 9, 3]); } s.put(k);
    const m1 = s.addMast(-1.8, 14.2, { color: C.mast, rake: -0.1, r: 0.26, flag: cap ? C.gold : null }), m2 = s.addMast(3.6, 11.2, { color: C.mast, rake: -0.1, r: 0.24 });
    const st = cap ? (a, t) => (Math.floor(t * 6) % 2 ? C.gold : C.purpleL) : null;
    for (const [m, h, w] of [[m1, 13.4, 6], [m2, 10.4, 4.6]]) { const q = triSail([0, h, 0], [0, 1.6, 0.2], [0, 1.3, -w], 1.1, C.purpleL, st, h); q.userData.tri = true; s.hang(m, q, 0, 0, 0); q.userData.lee = 1; }
    const jib = triSail([0, 9.8, 3], [0, b[1] - s.deckY(0.5) + 1.6, 12], [0, 2.4, 4.2], 0.8, C.purple, st, 2); jib.userData.tri = true; jib.position.y = 0; const jg = new THREE.Group(); jg.position.set(0, s.deckY(0.5), 0); jg.add(jib); s.body.add(jg); jg.userData = { rake: 0, fall: 0, falls: false }; s.sails.push(jib);
    s.addCrew({ top: C.purple, hat: '#f3e3c4', skin: C.skin2 }, 0.7, -6, 0.4); s.addCrew({ top: '#f3e9d5', hat: C.purple, skin: C.skin1 }, -0.6, 1, -0.6); if (cap) { s.addCrew({ top: C.gold, hat: C.purpleD, style: 'tall', skin: C.skin1, scale: 1.25 }, 0, -7.6, 0); s.body.add(partModel('rocking', s)); }
    return s;
  },
  kettle(cap) {
    const L = 18, s = new Ship3D(hullForm({ len: L, beam: 7.4, rail: 2.9, sheerBow: 0.9, sheerStern: 0.5, depth: 1.6, stern: 0.7, fine: 2.1, rake: 1.2 }), L);
    s.addHull({ rows: 7, stations: 22, colourAt: cycle(cap ? ['#39406b', '#4a527c', '#303659'] : [C.iron, C.ironD, '#6f7aa8', '#56608f']), plankLen: 3, rail: cap ? C.gold : C.kettle, seam: '#3a3f66', deck: '#8b5a44', inner: C.ironD });
    s.addGuns([0.3, 0.47, 0.64], 0.62, { lid: C.kettle, scale: 1.3 });
    const k = new Kit(), y = s.deckY(0.5), col = cap ? '#e8502c' : C.kettle;
    k.ball(3.5, col, { p: [0, y + 2, -0.8], s: [0.82, 0.86, 1.05], det: 2 }).cyl(1.5, 1.7, 0.4, C.kettleD, { p: [0, y + 4.95, -0.8], seg: 12 }).cyl(0.55, 0.75, 0.75, C.navy, { p: [0, y + 5.5, -0.8], seg: 7 });
    for (let i = 0; i < 9; i++) { const a = -0.35 + i * 0.29, b2 = a + 0.29, R = 4.1; k.spar([0, y + 2.1 + Math.sin(a) * R, -0.8 - Math.cos(a) * R * 1.02], [0, y + 2.1 + Math.sin(b2) * R, -0.8 - Math.cos(b2) * R * 1.02], 0.24, 0.24, C.navy); }
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; k.ball(0.16, C.yellow, { p: [Math.cos(a) * 2.95, y + 2, -0.8 + Math.sin(a) * 3.8], det: 0 }); }
    s.put(k);
    const m = s.addMast(2.2, 0.1, { r: 0.01, base: y + 1.6 }); const f = new Kit(); f.spar([0, 0, 0], [0, 6.4, 3.6], 0.95, 0.55, col, 9).spar([0, 6.1, 3.4], [0, 6.9, 3.9], 0.6, 0.78, C.navy, 9); m.add(f.mesh()); m.userData.funnel = true; s.funnel = m; s.smokeAt = V(0, y + 8.6, 6.1);
    s.addCrew({ top: C.navy, hat: C.kettle, style: 'wide', brim: C.navy, skin: C.skin2 }, 0, -6.6, 0); s.addCrew({ top: C.kettle, hat: C.navy, skin: C.skin3 }, 1.6, 5.6, 0.5);
    if (cap) { s.addCrew({ top: '#7a2a38', hat: C.gold, style: 'bun', skin: C.skin1, scale: 1.3 }, -1.3, -7, 0); s.body.add(partModel('iron', s)); s.shutters = []; for (const sd of [1, -1]) { const q = new Kit(); const p = s.side(sd, 0.47, 0.62); q.box(0.35, 2, 7.6, C.gold, { p: [p.x + sd * 0.5, p.y, p.z] }); for (let i = 0; i < 5; i++) q.box(0.5, 2.05, 0.18, C.navy, { p: [p.x + sd * 0.5, p.y, p.z - 3 + i * 1.5] }); const mm = q.mesh(); s.body.add(mm); s.shutters.push(mm); } }
    s.extra = (st, dt) => { if (s.shutters) { const u = st.shut > 0 ? 1 : 0.02; for (const q of s.shutters) { q.scale.y += (u - q.scale.y) * Math.min(1, dt * 9); q.visible = q.scale.y > 0.05; } } }; return s;
  },
  comb(cap) {
    const L = 17, s = new Ship3D(hullForm({ len: L, beam: 4.8, rail: 2.2, sheerBow: 1.3, sheerStern: 1, depth: 1.3, stern: 0.66, fine: 1.5 }), L), alt = makers.combAlt = !makers.combAlt, A = alt ? C.pink : C.mint, B = alt ? C.mint : C.pink;
    s.addHull({ rows: 6, stations: 22, colourAt: (r) => (r % 2 ? A : alt ? '#f9b3c8' : '#b8f0dc'), plankLen: 6, rail: cap ? C.gold : B, seam: alt ? C.rose : C.mintD, deck: '#f3dcc0', inner: '#fff1dc' }); s.addGuns([0.36, 0.56], 0.62, { lid: B, scale: 1.05 });
    const m = s.addMast(-0.2, 12.4, { color: C.rose, r: 0.32, flag: cap ? C.gold : null }); const spine = new Kit(); spine.spar([0, 11.4, -5.4], [0, 11.4, 5.8], 0.42, 0.42, A, 7); m.add(spine.mesh());
    const n = cap ? 9 : 7; for (let i = 0; i < n; i++) { const z = -4.9 + i * (10 / (n - 1)), h = 7.6 + Math.sin(i / (n - 1) * Math.PI) * 1.2, w = 0.52; const q = makeSail((u, t) => [Math.sin(t * Math.PI) * 0.7, -h * t, (u - 0.5) * w * 2 * (1 - t * 0.45)], () => (i % 2 ? '#fff4e2' : B), { nx: 3, ny: 10, seed: i + 2 }); q.userData.tri = true; s.hang(m, q, 0, 11.1, z); }
    const k = new Kit(), b = s.form(1, 1); k.box(0.42, 0.5, 4.2, B, { p: [0, b[1] + 0.95, b[2] + 1], r: [-0.12, 0, 0] }); for (let i = 0; i < 5; i++) k.box(0.28, 1.5, 0.26, B, { p: [0, b[1] + 0.3 + i * 0.07, b[2] + 1 + i * 0.5] }); s.put(k);
    s.addCrew({ top: B, hat: A, style: 'hair', skin: C.skin2 }, 0, -5.8, 0); s.addCrew({ top: '#fff1dc', hat: B, skin: C.skin1 }, 0.7, 3.6, 0.6); if (cap) { s.addCrew({ top: C.rose, hat: C.gold, style: 'tall', skin: C.skin3, scale: 1.25 }, 0.2, -6.8, 0); s.body.add(partModel('comb', s)); } return s;
  },
  hush(cap) {
    const L = 20, s = new Ship3D(hullForm({ len: L, beam: 5.2, rail: 2.4, sheerBow: 2.6, sheerStern: 2, depth: 1.4, stern: 0.5, fine: 1.4, rake: 3 }), L);
    s.addHull({ rows: 7, stations: 24, colourAt: cycle([C.fog, C.fogL, '#b4bfd2', '#ccd5e3']), plankLen: 4, rail: cap ? C.gold : C.fogD, seam: C.fogD, deck: '#a7b2c9', inner: '#b4bfd2' }); s.addGuns([0.28, 0.4, 0.52, 0.64], 0.62, { lid: C.fogL, color: '#5a6484', ring: '#7a85a6', hole: '#444d6c' });
    for (const [z, h, sd] of [[-3, 14, 4], [4, 12.4, 6]]) { const m = s.addMast(z, h, { color: '#7a85a6', yard: [[h - 1.4, 7]], r: 0.28, flag: cap && z < 0 ? C.gold : null }); s.hang(m, makeSail((u, t) => [(u - 0.5) * (6.6 - t * 0.6), -(h - 4.2) * t * (1 - 0.12 * Math.abs(Math.sin(u * 9.4))), Math.sin(Math.PI * t * 0.8) * 0.9 + Math.sin(u * 14) * 0.18], (u) => (Math.floor(u * 5) % 2 ? C.fogL : C.fog), { seed: sd }), 0, h - 1.5, 0.4); }
    const k = new Kit(), b = s.form(1, 1); k.spar([0, b[1], b[2] - 1], [0, b[1] + 3.4, b[2] + 1.6], 0.18, 0.12, '#7a85a6').spar([0, b[1] + 3.4, b[2] + 1.6], [0, b[1] + 2.5, b[2] + 2.4], 0.1, 0.1, '#7a85a6'); s.put(k); const lamp = new Kit(); lamp.ball(0.62, '#fff6c9', { p: [0, b[1] + 1.9, b[2] + 2.4], det: 2 }); const lm = s.put(lamp, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true }), false); s.lampMesh = lm; s.lampAt = V(0, b[1] + 1.9, b[2] + 2.4);
    s.addCrew({ top: '#8d98b3', hat: C.fogL, style: 'hood', skin: C.skin2 }, 0, -7, 0); s.addCrew({ top: '#a7b2c9', hat: '#7a85a6', style: 'hood', skin: C.skin1 }, -0.8, 1, -0.7); if (cap) { s.addCrew({ top: '#5a6484', hat: C.gold, style: 'hood', skin: C.skin3, scale: 1.3 }, 0.3, -8, 0); s.body.add(partModel('fogbell', s)); }
    s.extra = (st) => { lm.scale.setScalar(1); lm.material.opacity = st.tell ? 1 : Math.max(0.12, st.reveal); lm.visible = true; }; return s;
  },
  bakery(cap) {
    const L = 19, s = new Ship3D(hullForm({ len: L, beam: 7.8, rail: 2.7, sheerBow: 0.8, sheerStern: 0.8, depth: 1.5, stern: 0.78, fine: 2.4, rake: 0.8 }), L);
    s.addHull({ rows: 6, stations: 22, colourAt: cycle(cap ? ['#c4742c', '#e0a050', '#b5652a'] : [C.crust, '#e0a050', '#c87d34', C.crustD]), plankLen: 4, rail: cap ? C.gold : C.dough, deck: '#f0cf96', inner: '#e8bf7e' }); if (cap) s.addGuns([0.34, 0.48, 0.62], 0.62, { lid: C.dough, scale: 1.1 });
    const k = new Kit(), y = s.deckY(0.3); k.ball(3, '#e3a04c', { p: [0, y + 1.4, -4], s: [1, 0.95, 1.35], det: 2 }); for (let i = 0; i < 3; i++) k.box(3.6, 0.3, 0.55, C.dough, { p: [0, y + 4.05 - Math.abs(i - 1) * 0.35, -4 + (i - 1) * 1.9], r: [(i - 1) * 0.3, 0.5, 0] }); k.box(1.5, 1.7, 0.2, C.brownD, { p: [0, y + 0.9, 0.1] }).box(0.9, 0.7, 0.24, C.yellow, { p: [0, y + 1, 0.16] });
    k.cyl(0.6, 0.7, 3, C.cream, { p: [1.6, y + 4.7, -5.4] }).cyl(0.8, 0.8, 0.4, C.redL, { p: [1.6, y + 6.1, -5.4] }); s.smokeAt = V(1.6, y + 6.6, -5.4); const b = s.form(1, 1); k.spar([0, b[1], b[2] - 1.6], [0, b[1] + 1.6, b[2] + 4.4], 0.55, 0.36, '#e3a04c', 8); for (let i = 0; i < 3; i++) k.box(0.9, 0.14, 0.26, C.dough, { p: [0, b[1] + 0.95 + i * 0.4, b[2] + 0.3 + i * 1.5], r: [-0.25, 0.6, 0] });
    for (const [x, z] of [[1.8, 2.4], [2.1, 4.1], [-1.9, 2.8], [1.7, 3.2]]) k.box(1.35, 1.3, 1.35, C.brown, { p: [x, y + 0.65, z], r: [0, x, 0] }).box(1.42, 0.2, 1.42, C.sand, { p: [x, y + 0.9, z], r: [0, x, 0] }); s.put(k);
    const m = s.addMast(3.4, 13, { yard: [[11.4, 7.6]], r: 0.36, flag: cap ? C.gold : C.redL }); s.hang(m, squareSail(7.2, 8.6, 7.4, 1.8, C.cream, [[0.2, 0.4, -1, 2, C.redL], [0.6, 0.8, -1, 2, C.redL]], 4), 0, 11.3, 0.45);
    s.addCrew({ top: C.cream, hat: '#ffffff', style: 'chef', skin: C.skin2 }, -1.4, 0.8, 0.3); s.addCrew({ top: C.cream, hat: '#ffffff', style: 'chef', skin: C.skin3 }, 0.6, 5.6, 0); if (cap) { s.addCrew({ top: C.redL, hat: C.gold, style: 'chef', skin: C.skin1, scale: 1.35 }, 0, 1.6, 0); s.body.add(partModel('dough', s)); } return s;
  },
  nocturne() {
    const L = 48, s = new Ship3D(hullForm({ len: L, beam: 11.6, rail: 6, sheerBow: 2.2, sheerStern: 1.2, depth: 2.6, stern: 0.8, fine: 1.7, rake: 3.4 }), L); s.big = true;
    const col = (r, i) => (r === 5 ? (i % 2 ? C.ivory : C.bone) : ['#221d3f', '#2a2450', '#1d1938'][(i * 5 + r) % 3]); s.addHull({ rows: 8, stations: 40, colourAt: col, plankLen: 3, rail: C.gold, railW: 0.7, railH: 0.6, deck: '#1f1b3a', seam: '#7a4430', seamH: 0.1, inner: C.wine, deckDrop: 1.5 });
    // black keys: guns with gold muzzles. index 0 is at the bow.
    for (const sd of [1, -1]) { for (let i = 0; i < 10; i++) { const z = (4.5 - i) * 4.1, u = (z + L / 2) / L, p = s.side(sd, u, 0.69), k = new Kit(); k.box(0.9, 1.9, 1.25, '#17142e', { p: [0.15, 0.1, 0] }).cyl(0.34, 0.4, 1.3, C.gold, { p: [1, -0.1, 0], r: [0, 0, -Math.PI / 2], seg: 7 }); const g = new THREE.Group(); const c = k.mesh(); g.add(c); g.position.copy(p); g.rotation.y = sd > 0 ? 0 : Math.PI; g.userData = { x: p.x, s: sd, c, press: 0, i }; s.body.add(g); s.guns[sd].push(g); } }
    const k = new Kit(), y = s.deckY(0.5); for (let i = 0; i < 22; i++) k.box(9 - Math.abs(i - 6) * 0.22, 0.1, 0.16, C.gold, { p: [0, y + 1, -12 + i * 0.95] }); k.box(9.2, 0.7, 1.4, '#17142e', { p: [0, y + 0.6, 10] }).box(3.6, 1.2, 1.3, C.wine, { p: [0, y + 0.6, -18] }).box(5.4, 1.6, 0.5, '#17142e', { p: [0, y + 1.3, -15.6] }).box(5, 0.35, 0.9, C.ivory, { p: [0, y + 1.7, -16.1] });
    s.put(k);
    // the lid, a grand piano outline hinged along the starboard side
    const lid = new THREE.Group(), pts = [[-14, 0], [10, 0], [12.5, 3], [11, 8], [6.5, 10.5], [2.5, 12], [-1, 16], [-6, 19], [-12, 18.5], [-14, 15]]; const sh = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))); const mk = (d, c, sc) => { const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false }); const q = new Kit(); q.add(g, c); const m = q.mesh(); m.scale.set(sc, sc, 1); return m; };
    const a = mk(0.5, '#1f1b3a', 1), b = mk(0.3, C.gold, 1.045); b.position.set(0.05, -0.3, 0.1); lid.add(a, b); lid.rotation.y = Math.PI / 2; const hinge = new THREE.Group(); hinge.position.set(-4.6, y + 1.2, -1); hinge.add(lid); s.body.add(hinge); s.lid = hinge; s.lidA = 0;
    const prop = new Kit(); prop.spar([3.4, y + 0.8, 5], [-3.4, y + 9, 5], 0.24, 0.2, C.gold); s.prop = s.put(prop);
    for (const [z, h] of [[15.5, 17.5], [-13, 16.5]]) { const m = s.addMast(z, h, { color: C.gold, yard: [[h - 1.6, 9]], yardColor: C.brown, r: 0.5 }); s.hang(m, squareSail(8, 9.6, 8.6, 2.2, C.wine, [0, 2, 4, 6, 8].map((i) => [i / 10 + 0.001, i / 10 + 0.1, -1, 2, '#7f1f30']), z), 0, h - 1.7, 0.6); }
    for (const [z, x] of [[21, 0], [-22.4, 3], [-22.4, -3]]) { const l = new Kit(); const yy = s.form((z + 24) / 48, 1)[1] + 2.6; l.ball(0.95, '#ffe9a6', { p: [x, yy, z], det: 2 }); s.body.add(l.mesh(new THREE.MeshBasicMaterial({ vertexColors: true }), false)); const kk = new Kit(); kk.cyl(0.14, 0.14, 2.6, C.gold, { p: [x, yy - 1.6, z] }); s.put(kk); }
    const lg = s.addCrew({ top: C.wine, hat: '#17142e', style: 'tall', skin: C.skin1, scale: 1.9 }, 0, -18, 0, y + 1.2); lg.userData.largo = true; for (const [x, z] of [[2.6, 17], [-2.4, 16], [3, -9]]) s.addCrew({ top: '#3a3468', hat: C.gold, skin: C.skin2 }, x, z, x > 0 ? 0.8 : -0.8);
    s.guns[1].forEach((g) => { g.userData.boss = true; });
    s.play = (sd, i) => { const g = s.guns[sd][i]; if (g) g.userData.press = 1; };
    s.extra = (st, dt) => { const down = st.sails <= 0; s.lidA += ((down ? 1 : 0) - s.lidA) * Math.min(1, dt * (down ? 7 : 1)); s.lid.rotation.z = -0.28 - s.lidA * 1.27; s.prop.visible = !down; const live = st.keys || null; for (const sd of [1, -1]) s.guns[sd].forEach((g, i) => { g.userData.press = Math.max(0, g.userData.press - dt * 2.6); const mute = live && !live.includes(i); g.position.x = g.userData.x - sd * g.userData.press * 0.7 - (mute ? sd * 0.75 : 0); g.rotation.z = -g.userData.press * 0.2 - (mute ? 0.35 : 0); g.rotation.x = 0; }); }; return s;
  },
};
export function buildRival(kind, captain = false) { const s = makers[kind](captain); if (captain && kind !== 'nocturne') s.root.scale.setScalar(1.12); return s; }
export { squareSail };
