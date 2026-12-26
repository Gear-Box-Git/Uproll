// Sky, clouds, islands and light for each water.
import * as THREE from 'three';
import { Kit } from './geo.js';
import { toon, shared, C } from './materials.js';
import { rng } from '../sim/util.js';

export const LOOKS = {
  day: { sky: ['#4fb1ee', '#7cccf6', '#b5e7fc', '#e4f7ff'], cloud: ['#ffffff', '#e1f0fb'], sea: ['#0a4cb1', '#0e64ca', '#177ada', '#2c9ee8'], foam: '#f5f7ff', shade: '#a3b1ee', sun: '#fffaf0', amb: '#e3d8ec', sunI: 0.41, ambI: 0.76, dir: [-0.5, 0.74, 0.45], land: 1 },
  brisk: { sky: ['#3f9fdc', '#7fd0ea', '#bfeef0', '#f0fff6'], cloud: ['#ffffff', '#d8eff0'], sea: ['#075a92', '#0b78ad', '#1296c6', '#3fbddb'], foam: '#f7fffd', shade: '#a5bfe6', sun: '#fffdf0', amb: '#dbe2ee', sunI: 0.41, ambI: 0.76, dir: [0.55, 0.7, 0.42], land: 1 },
  gold: { sky: ['#4a86d6', '#8fb7e6', '#ffd9a0', '#fff0c4'], cloud: ['#fff3dc', '#ffd7b0'], sea: ['#163c8c', '#1f54a8', '#2b70c0', '#4d95d4'], foam: '#fff4de', shade: '#a5a2dd', sun: '#fff0d0', amb: '#ead3dc', sunI: 0.41, ambI: 0.75, dir: [-0.7, 0.55, 0.3], land: 1 },
  dusk: { sky: ['#c4578f', '#ec627c', '#ff925a', '#ffe48d'], cloud: ['#ffd3a0', '#ff9f86'], sea: ['#232c86', '#393c96', '#4a4899', '#77569f'], foam: '#ffd9a4', shade: '#9187de', sun: '#ffe4c0', amb: '#e0bfe0', slim: 1, sunI: 0.39, ambI: 0.72, dir: [-0.62, 0.5, -0.45], land: 0.72 },
  mist: { sky: ['#cfe3ea', '#e2ecec', '#f3f0e6', '#fbf3e4'], cloud: ['#ffffff', '#ecf0ee'], sea: ['#6da6c0', '#7cb5cb', '#8bc4d6', '#a6d6e2'], foam: '#ffffff', shade: '#b3c3e6', sun: '#fff8ec', amb: '#e6e4f0', sunI: 0.37, ambI: 0.84, dir: [0.4, 0.8, 0.35], land: 0.95, fog: '#edf0ea', near: 95, far: 330 },
  night: { sky: ['#20235f', '#2f3384', '#454aa6', '#6970d6'], cloud: ['#5d65c9', '#464da7'], sea: ['#0b1a63', '#12298a', '#1a3aa6', '#2753c4'], foam: '#e6efff', shade: '#868ed8', sun: '#dfe4ff', amb: '#a9aaf0', slim: 0.7, sunI: 0.34, ambI: 0.75, dir: [0.35, 0.72, -0.5], land: 0.55, moon: 1 },
};
export const WATER_LOOK = { nursery: ['day', 'gold', 'dusk'], chopwater: ['brisk', 'brisk', 'gold'], crossing: ['gold', 'dusk', 'dusk'], pan: ['mist', 'mist', 'mist'], deep: ['night', 'night', 'night'] };
/** Islands share one material so the hour can tint them: rock goes plum at dusk and blue at night. */
export const landMat = toon();
const TINT = { day: '#ffffff', brisk: '#f6fbf6', gold: '#f3dcd6', dusk: '#cdb2ee', mist: '#e6eef2', night: '#7377c6' };
const keys = ['sky', 'cloud', 'sea'];
export function blendLook(a, b, t) {
  const A = LOOKS[a], B = LOOKS[b], mix = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), t), o = {};
  for (const k of keys) o[k] = A[k].map((c, i) => mix(c, B[k][i])); for (const k of ['foam', 'shade', 'sun', 'amb']) o[k] = mix(A[k], B[k]);
  for (const k of ['sunI', 'ambI', 'land']) o[k] = A[k] + (B[k] - A[k]) * t; o.tint = mix(TINT[a], TINT[b]); o.slim = (A.slim || 0) * (1 - t) + (B.slim || 0) * t; o.dir = A.dir.map((v, i) => v + (B.dir[i] - v) * t); o.fog = mix(A.fog || A.sky[3], B.fog || B.sky[3]); o.near = lerpN(A.near, B.near, t, 1500); o.far = lerpN(A.far, B.far, t, 5000); o.moon = (A.moon || 0) + ((B.moon || 0) - (A.moon || 0)) * t; return o;
}
const lerpN = (a, b, t, d) => (a ?? d) + ((b ?? d) - (a ?? d)) * t;

export class Sky {
  constructor(scene) {
    this.group = new THREE.Group(); scene.add(this.group);
    this.u = { c: { value: [0, 1, 2, 3].map(() => new THREE.Color()) } };
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3000, 24, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: this.u, vertexShader: 'varying vec3 v; void main(){ v=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 c[4]; varying vec3 v; void main(){ float y=max(0.,normalize(v).y); vec3 k=mix(c[3],c[2],smoothstep(0.,.1,y)); k=mix(k,c[1],smoothstep(.08,.24,y)); k=mix(k,c[0],smoothstep(.22,.52,y)); gl_FragColor=vec4(k,1.);
#include <colorspace_fragment>
}` })); dome.renderOrder = -10; this.group.add(dome);
    this.cm = [new THREE.MeshBasicMaterial({ fog: false, depthWrite: false }), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false })]; const r = rng(12);
    this.clouds = new THREE.Group(); this.group.add(this.clouds);
    for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2 + r() * 0.2, g = new THREE.Group(), w = 260 + r() * 210; const hump = (k, dy) => { const s = new THREE.Shape(); const n = 40; s.moveTo(-w * k, 0); const bumps = [[-0.52, 0.42, 0.3], [0.02, 0.6, 0.46], [0.55, 0.42, 0.27]].map(([x, rr, h]) => [x * w * k, rr * w * k, h * w * 0.95]); for (let j = 0; j <= n; j++) { const x = (-1 + 2 * j / n) * w * k; let y = 0; for (const [bx, br, bh] of bumps) { const q = 1 - ((x - bx) / br) ** 2; if (q > 0) y = Math.max(y, Math.sqrt(q) * bh); } s.lineTo(x, y); } s.lineTo(w * k, 0); const m = new THREE.Mesh(new THREE.ShapeGeometry(s)); m.position.set(dy, 0, 0); return m; };
      const back = hump(1, 18), front = hump(0.94, -8); back.material = this.cm[0]; front.material = this.cm[1]; front.scale.y = 0.8; back.renderOrder = -8; front.renderOrder = -7; g.add(back, front); g.position.set(Math.sin(a) * 2300, 18 + r() * 60, Math.cos(a) * 2300); g.lookAt(0, g.position.y, 0); this.clouds.add(g); }
    this.moonM = new THREE.MeshBasicMaterial({ color: '#fff1c0', fog: false, transparent: true, depthWrite: false }); this.moon = new THREE.Mesh(new THREE.CircleGeometry(150, 26), this.moonM); this.moon.renderOrder = -9; this.group.add(this.moon);
    const sg = new THREE.BufferGeometry(), sp = []; for (let i = 0; i < 130; i++) { const a = r() * 6.283, y = 0.16 + r() * 0.8, q = Math.sqrt(1 - y * y); sp.push(Math.sin(a) * q * 2700, y * 2700, Math.cos(a) * q * 2700); } sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); this.starM = new THREE.PointsMaterial({ color: '#cfd6ff', size: 3, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false }); this.stars = new THREE.Points(sg, this.starM); this.stars.renderOrder = -9; this.group.add(this.stars);
    this.sun = new THREE.DirectionalLight('#fff', 1); this.sun.castShadow = true; const sc = this.sun.shadow.camera; sc.left = sc.bottom = -72; sc.right = sc.top = 72; sc.near = 10; sc.far = 420; this.sun.shadow.bias = -0.0026; this.sun.shadow.normalBias = 0.2; scene.add(this.sun, this.sun.target); this.amb = new THREE.AmbientLight('#fff', 1); scene.add(this.amb); this.scene = scene; scene.fog = new THREE.Fog('#fff', 1000, 5000);
  }
  apply(L, sea) {
    this.L = L; L.sky.forEach((c, i) => this.u.c.value[i].copy(c)); this.cm[0].color.copy(L.cloud[0]); this.cm[1].color.copy(L.cloud[1]);
    this.sun.color.copy(L.sun); this.sun.intensity = L.sunI * Math.PI; this.amb.color.copy(L.amb); this.amb.intensity = L.ambI * Math.PI; this.moon.visible = L.moon > 0.02; this.moonM.opacity = L.moon; this.starM.opacity = L.moon * 0.8; this.stars.visible = L.moon > 0.02;
    landMat.color.copy(L.tint); const u = sea.u; u.uSlim.value = L.slim; L.sea.forEach((c, i) => u.uBand.value[i].copy(c)); u.uFoam.value.copy(L.foam); u.uShade.value.copy(L.shade); u.uFogC.value.copy(L.fog); u.uFog.value.set(L.near, L.far); this.scene.fog.color.copy(L.fog); this.scene.fog.near = L.near; this.scene.fog.far = L.far; this.fogBase = [L.near, L.far]; this.clouds.visible = L.near > 800;
  }
  fog(k, sea) { // k: 0 clear .. 1 thick
    if (!this.L) return; const n = this.L.near * (1 - k) + 14 * k, f = this.L.far * (1 - k) + 95 * k; this.scene.fog.near = n; this.scene.fog.far = f; sea.u.uFog.value.set(n, f); }
  update(cam, focus, dt, moonAt) {
    this.group.position.set(cam.x, 0, cam.z); this.clouds.rotation.y += dt * 0.0016; const d = this.L.dir; const T = 0.14; const fx = Math.round(focus.x / T) * T, fz = Math.round(focus.z / T) * T; this.sun.target.position.set(fx, 0, fz); const l = Math.hypot(...d); this.sun.position.set(fx + d[0] / l * 170, d[1] / l * 170, fz + d[2] / l * 170);
    const a = moonAt ?? 0.6; this.moon.position.set(Math.sin(a) * 2200, 500, Math.cos(a) * 2200); this.moon.lookAt(cam.x, cam.y, cam.z); }
}

/** A flat-topped rock with green domes and a skirt of sand. */
export function island(seed = 1, scale = 1, dark = 0) {
  const r = rng(seed), k = new Kit(), n = 11; const ring = (R, y, j) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283, q = R * (0.86 + 0.28 * Math.abs(Math.sin(i * 2.3 + j + seed))); return [Math.sin(a) * q * 1.3, y, Math.cos(a) * q]; });
  const rock = (R, h, x, z, s2) => { const A = ring(R * 1.06, 0, s2), B = ring(R * 0.92, h, s2), T = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; T.push([A[i], A[j], B[j], C.rock], [A[i], B[j], B[i], C.rock]); } const m = new Kit(); m.tris(T); const g = m.geometry(); g.translate(x, 0, z); k.parts.push(g); const G = new THREE.SphereGeometry(R * 1.08, 9, 5, s2, Math.PI * 2, 0, Math.PI / 2); k.add(G, C.green, { p: [x, h - 0.3, z], s: [1.32, 0.66, 1.04] }); k.cyl(R * 1.08, R * 0.98, 1.3, C.greenD, { p: [x, h - 0.9, z], r: [0, s2, 0], s: [1.32, 1, 1.04], seg: 9 }); };
  rock(15, 15 + r() * 8, 0, 0, 1); rock(9, 7 + r() * 5, -17 - r() * 4, 6, 2); if (r() > 0.3) rock(6.5, 4 + r() * 3, 18 + r() * 5, 4, 3);
  k.cyl(33, 36, 1.8, C.sandy, { p: [0, 0.2, 2], s: [1.1, 1, 0.72], seg: 15 }); const m = k.mesh(landMat); m.scale.setScalar(scale); return m;
}
export function lighthouse() {
  const g = new THREE.Group(), base = island(5, 0.95); g.add(base); const k = new Kit(), y = 21; k.cyl(2.9, 4.4, 26, C.stone, { p: [0, y + 11, 0], seg: 12 }).cyl(4.4, 3.4, 2, '#cbb9d6', { p: [0, y + 24.6, 0], seg: 12 }).cone(4.7, 7, C.redL, { p: [0, y + 35.4, 0], seg: 12 }).cyl(4.8, 4.3, 0.9, C.cream, { p: [0, y + 31.8, 0], seg: 12 }); g.add(k.mesh(shared));
  const l = new Kit(); l.cyl(3.9, 3.9, 5.6, '#fff3bf', { p: [0, y + 28.4, 0], seg: 14 }); g.add(l.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), false));
  const beamG = new THREE.Group(); beamG.position.y = y + 28.4; const bg = new THREE.BufferGeometry(), N = 10, bp = [], bc = [], bi = []; for (let i = 0; i <= N; i++) { const z = 4 + i * 26, h = 2 + i * 2.6, al = 0.3 * Math.pow(1 - i / N, 1.4); bp.push(0, h, -z, 0, -h, -z, h, 0, -z, -h, 0, -z); for (let k = 0; k < 4; k++) bc.push(1, 0.92, 0.66, al); if (i < N) for (const o of [0, 2]) { const q = i * 4 + o; bi.push(q, q + 1, q + 4, q + 1, q + 5, q + 4); } } bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 4)); bg.setIndex(bi); const bm = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }); for (const s of [0, Math.PI]) { const b = new THREE.Mesh(bg, bm); b.rotation.y = s; beamG.add(b); } g.add(beamG); g.userData.beam = beamG; return g;
}
