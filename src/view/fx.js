// Smoke, splashes, splinters, stars and trails. All instanced, all gone within a second or so.
import * as THREE from 'three';
import { gradientMap, C } from './materials.js';

const D = new THREE.Object3D(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), Vv = new THREE.Vector3(), col = new THREE.Color(), M = new THREE.Matrix4(), Z = new THREE.Vector3(0, 0, 1);
class Pool {
  constructor(scene, geo, max, { basic = false, shadow = false } = {}) { const mat = basic ? new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }) : new THREE.MeshToonMaterial({ gradientMap }); this.m = new THREE.InstancedMesh(geo, mat, max); this.m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); this.m.frustumCulled = false; this.m.castShadow = shadow; this.max = max; this.list = []; this.m.count = 0; scene.add(this.m); }
  add(p) { if (this.list.length >= this.max) this.list.shift(); this.list.push(p); return p; }
  flush(n) { this.m.count = n; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true; }
}
const starGeo = () => { const s = new THREE.Shape(), n = 9; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * 6.283, r = i % 2 ? 0.52 : 1 + 0.16 * Math.sin(i * 2.7); (i ? s.lineTo : s.moveTo).call(s, Math.cos(a) * r, Math.sin(a) * r); } return new THREE.ShapeGeometry(s); };
const flat = (g) => { const q = g.index ? g.toNonIndexed() : g; q.computeVertexNormals(); return q; };
const R = Math.random, rr = (a, b) => a + (b - a) * R();

export class Fx {
  constructor(scene) {
    this.puff = new Pool(scene, new THREE.IcosahedronGeometry(1, 2), 420, { shadow: true }); this.box = new Pool(scene, flat(new THREE.BoxGeometry(1, 1, 1)), 420, { shadow: true }); this.drop = new Pool(scene, new THREE.IcosahedronGeometry(1, 1), 420);
    const sp = flat(new THREE.ConeGeometry(0.42, 1, 5)); sp.translate(0, 0.5, 0); this.spike = new Pool(scene, sp, 260); this.star = new Pool(scene, starGeo(), 40, { basic: true }); this.dash = new Pool(scene, flat(new THREE.BoxGeometry(1, 1, 1)), 420, { basic: true }); this.ball = new Pool(scene, new THREE.IcosahedronGeometry(1, 2), 90, { shadow: true }); this.still = new Pool(scene, flat(new THREE.BoxGeometry(1, 1, 1)), 400, { shadow: true }); this.flame = new Pool(scene, flat(new THREE.IcosahedronGeometry(1, 0)), 90, { basic: true });
    this.pools = [this.puff, this.box, this.drop, this.spike, this.star, this.dash, this.flame]; this.wait = [];
  }
  later(t, fn) { this.wait.push([t, fn]); }
  smoke(p, dir, n = 5, size = 1, tint = null) {
    for (let i = 0; i < n; i++) { const f = i / n; this.puff.add({ x: p.x + dir.x * f * 2.6 + rr(-0.4, 0.4), y: p.y + rr(-0.3, 0.5), z: p.z + dir.z * f * 2.6 + rr(-0.4, 0.4), vx: dir.x * rr(3, 8) * (1 - f * 0.4), vy: rr(0.6, 2), vz: dir.z * rr(3, 8) * (1 - f * 0.4), drag: 3.4, r: rr(0.75, 1.35) * size, life: rr(0.6, 0.95), t: -f * 0.05, c: tint || (i % 3 === 2 ? '#ffd6b8' : '#fdf3de'), grow: 1 }); }
  }
  flash(p, dir, size = 1) { this.flame.add({ x: p.x + dir.x * 0.6, y: p.y, z: p.z + dir.z * 0.6, vx: dir.x * 6, vy: 0, vz: dir.z * 6, r: 0.95 * size, life: 0.13, t: 0, c: '#ff7b3a', sx: 1.7 }); this.flame.add({ x: p.x, y: p.y, z: p.z, vx: dir.x * 8, vy: 0.4, vz: dir.z * 8, r: 0.6 * size, life: 0.1, t: 0, c: '#ffd74e' }); }
  puffUp(p, size = 1, c = '#fdf3de', v = 2.6, life = 1) { this.puff.add({ x: p.x, y: p.y, z: p.z, vx: rr(-0.4, 0.4), vy: v, vz: rr(-0.4, 0.4), drag: 0.6, r: size * rr(0.6, 1), life: life * rr(0.8, 1.2), t: 0, c, grow: 1 }); }
  splash(p, size = 1) {
    const n = 7, a0 = R() * 6; for (let i = 0; i < n; i++) { const a = a0 + i / n * 6.283; this.spike.add({ x: p.x + Math.sin(a) * 0.85 * size, y: p.y - 0.3, z: p.z + Math.cos(a) * 0.85 * size, h: rr(2.6, 4.2) * size * (i % 2 ? 0.75 : 1), w: 1.05 * size, a, tilt: 0.24, life: rr(0.6, 0.78), t: -R() * 0.05, c: i % 3 ? '#fbfcff' : '#bfe4fb' }); }
    this.spike.add({ x: p.x, y: p.y - 0.3, z: p.z, h: 4.7 * size, w: 1.2 * size, a: 0, tilt: 0, life: 0.74, t: -0.03, c: '#e9f3ff' });
    for (let i = 0; i < 8; i++) { const a = R() * 6.283; this.drop.add({ x: p.x, y: p.y + 1.5, z: p.z, vx: Math.sin(a) * rr(1, 4.5), vy: rr(6, 12) * Math.sqrt(size), vz: Math.cos(a) * rr(1, 4.5), g: 22, r: rr(0.14, 0.34) * size, life: rr(0.6, 0.95), t: 0, c: '#f8fbff' }); }
  }
  spray(p, dir, n = 3, c = '#f8fbff') { for (let i = 0; i < n; i++) this.drop.add({ x: p.x, y: p.y, z: p.z, vx: dir.x * rr(1, 4) + rr(-1, 1), vy: rr(2, 6), vz: dir.z * rr(1, 4) + rr(-1, 1), g: 15, r: rr(0.15, 0.4), life: rr(0.4, 0.7), t: 0, c }); }
  hit(p, zone, colours, size = 1) {
    this.star.add({ x: p.x, y: p.y, z: p.z, r: 2.3 * size, life: 0.2, t: 0, c: '#ffe45c', spin: R() * 6 }); const n = zone === 'sails' ? 7 : 6;
    for (let i = 0; i < n; i++) { const a = R() * 6.283; this.box.add({ x: p.x, y: p.y, z: p.z, vx: Math.sin(a) * rr(2, 8), vy: rr(3, 11), vz: Math.cos(a) * rr(2, 8), g: 19, sx: rr(0.2, 0.36), sy: 0.12, sz: rr(0.7, 1.5), ax: rr(-9, 9), ay: rr(-9, 9), rx: R() * 6, ry: R() * 6, life: rr(0.7, 1.15), t: 0, c: colours[i % colours.length] }); }
  }
  trail(p, v, size = 1) { this.dash.add({ x: p.x, y: p.y, z: p.z, dx: v.x, dy: v.y, dz: v.z, sx: 0.16 * size, sy: 0.12 * size, sz: 1.25 * size, life: 0.42, t: 0, c: '#fff6df' }); }
  ring(p, c = '#ffffff', size = 1) { for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; this.dash.add({ x: p.x, y: p.y, z: p.z, dx: Math.sin(a), dy: 0.15, dz: Math.cos(a), vx: Math.sin(a) * 13 * size, vy: 2, vz: Math.cos(a) * 13 * size, sx: 0.2, sy: 0.2, sz: 1.3, life: 0.35, t: 0, c }); } }

  update(dt, cam, sea, calm) {
    for (const w of this.wait) { w[0] -= dt; if (w[0] <= 0) w[1](); } this.wait = this.wait.filter((w) => w[0] > 0);
    for (const P of this.pools) {
      let n = 0; const m = P.m; P.list = P.list.filter((p) => { p.t += dt; return p.t < p.life; });
      for (const p of P.list) {
        if (p.t < 0) continue; const u = p.t / p.life;
        if (p.vx !== undefined) { if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; } if (p.g) p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; }
        D.position.set(p.x, p.y, p.z); D.rotation.set(0, 0, 0); let s = p.r || 1;
        if (P === this.puff) { s *= u < 0.25 ? 0.45 + 0.55 * Math.sin(u / 0.25 * 1.57) : Math.pow(1 - (u - 0.25) / 0.75, 0.7) * 1.05; D.scale.setScalar(Math.max(0.001, s)); }
        else if (P === this.spike) { const k = Math.sin(Math.PI * Math.pow(u, 0.62)); D.scale.set(p.w * (1 - u * 0.4), Math.max(0.01, p.h * k), p.w * (1 - u * 0.4)); D.rotation.set(Math.cos(p.a) * p.tilt, 0, -Math.sin(p.a) * p.tilt); }
        else if (P === this.star) { D.quaternion.copy(cam.quaternion); D.rotateZ(p.spin); D.scale.setScalar(s * (0.6 + 0.6 * Math.sin(u * 2.6))); }
        else if (P === this.dash) { Vv.set(p.dx, p.dy, p.dz).normalize(); D.quaternion.setFromUnitVectors(Z, Vv); D.scale.set(p.sx * (1 - u), p.sy * (1 - u), p.sz * (1 - u * 0.6)); }
        else if (P === this.box) { D.rotation.set(p.rx + p.ax * p.t, p.ry + p.ay * p.t, 0); const k = Math.min(1, (1 - u) * 4); D.scale.set(p.sx * k, p.sy * k, p.sz * k); if (p.y < sea.height(p.x, p.z) * calm - 0.2 && !p.wet) { p.wet = true; p.t = p.life; } }
        else D.scale.set(s * (1 - u * u) * (p.sx || 1), s * (1 - u * u), s * (1 - u * u));
        D.updateMatrix(); m.setMatrixAt(n, D.matrix); m.setColorAt(n, col.set(p.c)); n++;
      }
      P.flush(n);
    }
  }
  /** Shot in flight, drawn straight from the simulation. */
  balls(list, dt) {
    let n = 0; for (const b of list) { if (b.t < 0 || n >= 90) continue; D.position.set(b.x, b.y, b.z); D.rotation.set(0, 0, 0); D.scale.setScalar(b.big ? 1.25 : b.lane ? 0.78 : 0.52); D.updateMatrix(); this.ball.m.setMatrixAt(n, D.matrix); this.ball.m.setColorAt(n++, col.set(b.lane ? '#ffe9a6' : '#24224f'));
      b._d = (b._d || 0) - dt; if (b._d <= 0 && b._p) { b._d = 0.035; this.trail(b, { x: b.x - b._p.x, y: b.y - b._p.y, z: b.z - b._p.z }, b.big ? 2 : b.lane ? 1.4 : 1); } b._p = { x: b.x, y: b.y, z: b.z }; } this.ball.flush(n);
  }
  /** Boxes placed fresh each frame: floating planks, crates, ropes and bundles. */
  begin() { this.sn = 0; }
  place(x, y, z, sx, sy, sz, c, rx = 0, ry = 0, rz = 0) { if (this.sn >= 400) return; D.position.set(x, y, z); D.rotation.set(rx, ry, rz); D.scale.set(sx, sy, sz); D.updateMatrix(); this.still.m.setMatrixAt(this.sn, D.matrix); this.still.m.setColorAt(this.sn++, col.set(c)); }
  line(a, b, w, c) { if (this.sn >= 400) return; Vv.subVectors(b, a); const L = Vv.length(); D.position.addVectors(a, b).multiplyScalar(0.5); D.quaternion.setFromUnitVectors(Z, Vv.normalize()); D.scale.set(w, w, L * 1.04); D.updateMatrix(); this.still.m.setMatrixAt(this.sn, D.matrix); this.still.m.setColorAt(this.sn++, col.set(c)); }
  end() { this.still.flush(this.sn); }
  clear() { for (const P of this.pools) P.list = []; this.wait = []; }
}

/** White ribbons that spread out behind a moving ship. */
export class Wake {
  constructor(scene, big = 1) { this.n = 46; this.big = big; this.pts = []; const g = new THREE.BufferGeometry(); this.pos = new Float32Array(this.n * 4 * 3); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); const idx = []; for (let a = 0; a < 2; a++) for (let i = 0; i < this.n - 1; i++) { const o = a * this.n * 2 + i * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } g.setIndex(idx); this.m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#fff', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.m.frustumCulled = false; scene.add(this.m); }
  update(s, sea, calm, foam, show = 1) {
    const f = { x: Math.sin(s.heading), z: Math.cos(s.heading) }, L = s.def.len * 0.42, x = s.x - f.x * L, z = s.z - f.z * L, last = this.pts[0];
    if (!last || Math.hypot(last.x - x, last.z - z) > 1.7) { this.pts.unshift({ x, z, px: f.z, pz: -f.x, v: s.speed * show, j: R(), k: R() }); if (this.pts.length > this.n) this.pts.pop(); }
    this.m.material.color.copy(foam); const P = this.pos; let o = 0; const age = this.pts.length;
    for (const side of [1, -1]) for (let i = 0; i < this.n; i++) { const p = this.pts[Math.min(i, age - 1)] || { x, z, px: 1, pz: 0, v: 0, j: 0, k: 0 }; const u = i / this.n; const inner = (s.def.beam * 0.3 + i * 0.3) * this.big ** 0.4, w = i >= age ? 0 : Math.min(1, p.v / 9) * Math.max(0, 1 - u * 1.02) * (0.9 * Math.max(0, 1 - i / 14) + 0.5 + 1.7 * (i % 2 ? p.j : p.j * 0.3)) * (u < 0.55 || p.k > u * 0.72 ? 1 : 0) * this.big;
      for (const e of [0, 1]) { const q = side * (inner + e * w), X = p.x + p.px * q, ZZ = p.z + p.pz * q; P[o++] = X; P[o++] = sea.height(X, ZZ) * calm + 0.1; P[o++] = ZZ; } }
    this.m.geometry.attributes.position.needsUpdate = true;
  }
  dispose() { this.m.geometry.dispose(); this.m.material.dispose(); this.m.removeFromParent(); }
}
