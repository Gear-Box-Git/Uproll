// The aiming lines: one pale arc from each gun to where its shot will land.
// They follow the same path the simulation gives the shot, so they rise and fall with the roll.
import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../sim/util.js';

const LINES = 6, SEG = 28, COLOUR = '#fff4d6';
export class AimLines {
  constructor(scene) {
    const n = (LINES * 2 - 1) * (SEG + 1) * 2, idx = []; this.pos = new Float32Array(n * 3); this.k = new Float32Array(n * 3);
    for (let l = 0; l < LINES * 2 - 1; l++) for (let i = 0; i < SEG; i++) { const a = (l * (SEG + 1) + i) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('k', new THREE.BufferAttribute(this.k, 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(COLOUR) }, uA: { value: 0 }, uLost: { value: 0 } },
      vertexShader: 'attribute vec3 k; varying vec3 v; void main(){ v=k; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      // v: how far along, how far across (-1 to 1), and 0 for a line or 1 for the haze between two lines
      fragmentShader: `uniform vec3 uC; uniform float uA,uLost; varying vec3 v;
void main(){ float far=smoothstep(.02,.3,v.x), a=mix((1.-smoothstep(.45,1.,abs(v.y)))*mix(.3,1.,far), .05+.2*v.x*v.x, v.z);
  a*=uA*mix(1.,1.-smoothstep(.25,.6,v.x),uLost); if(a<.004) discard; gl_FragColor=vec4(uC,a);
#include <colorspace_fragment>
}` });
    this.m = new THREE.Mesh(g, m); this.m.frustumCulled = false; this.m.renderOrder = 6; this.m.visible = false; scene.add(this.m);
    // The same lines again, fainter and drawn over everything, so our own sails never hide them.
    const m2 = m.clone(); m2.depthTest = false; m2.uniforms.uA.value = 0; this.ghost = new THREE.Mesh(g, m2); this.ghost.frustumCulled = false; this.ghost.renderOrder = 5; this.m.add(this.ghost); this.a = 0; this.from = null; this.mix = 0; this.off = { x: 0, y: 0, z: 0 };
  }
  hide() { this.a = 0; this.m.visible = false; this.last = null; }
  /** want: how strongly to show (0 to 1). ship: the picture of our ship, for where its muzzles are. */
  update(dt, w, side, ship, cam, calm, want) {
    this.a = damp(this.a, want, want > this.a ? 9 : 14, dt); if (this.a < 0.01) { this.m.visible = false; this.last = null; return; } this.m.visible = true;
    // The guns lead a moving ship. Drawn without the lead, the lines end on the part of her that will be hit.
    const p = w.player, single = w.fit.guns === 'kettleguns', tgt = w.target(p, side), shots = w.aim(p, side, single).map((s) => ({ ...s, ex: s.ex - s.lx, ez: s.ez - s.lz })), sea = w.sea, mat = this.m.material.uniforms;
    const ghost = this.ghost.material.uniforms; mat.uA.value = this.a; ghost.uA.value = this.a * 0.4; mat.uLost.value = damp(mat.uLost.value, tgt && tgt.def.fog ? 1 - smooth(0.15, 0.6, tgt.reveal) : 0, 6, dt); ghost.uLost.value = mat.uLost.value;
    // When the guns find another ship, or lose one, sweep across to it instead of jumping.
    const key = `${side}:${tgt ? tgt.id : 0}`, mid = shots[shots.length >> 1], end = { x: mid.ex - p.x, y: mid.ey, z: mid.ez - p.z }; if (this.last && this.last.side === side && this.last.key !== key) { this.mix = 1; for (const c of ['x', 'y', 'z']) this.off[c] = this.last.end[c] - end[c]; } else if (!this.last || this.last.side !== side) this.mix = 0;
    this.mix = Math.max(0, this.mix - dt / 0.22); const sweep = this.mix * this.mix * (3 - 2 * this.mix); this.last = { key, side, end: { x: end.x + this.off.x * sweep, y: end.y + this.off.y * sweep, z: end.z + this.off.z * sweep } };
    const N = Math.min(LINES, shots.length), pts = []; for (let l = 0; l < N; l++) {
      const s = shots[l], ex = s.ex + this.off.x * sweep, ez = s.ez + this.off.z * sweep, h0 = sea.height(s.sx, s.sz) * calm, h1 = sea.height(ex, ez) * calm, y0 = h0 + s.sy, y1 = h1 + s.ey + this.off.y * sweep, g = ship.guns[side], from = ship.muzzle(side, single ? g.length >> 1 : Math.round(l * (g.length - 1) / Math.max(1, N - 1)));
      let stop = 1; if (tgt && s.ey < 7) while (stop > 0.4 && w.inside(tgt, lerp(s.sx, ex, stop), lerp(s.sz, ez, stop), 0.4)) stop -= 0.01; // end on the planking, not inside the ship
      const row = []; for (let i = 0; i <= SEG; i++) { const u = i / SEG * stop, b = 1 - smooth(0, 0.3, u); const x = lerp(s.sx, ex, u), z = lerp(s.sz, ez, u), y = lerp(y0, y1, u) + s.arc * 4 * u * (1 - u); row.push(x + (from.x - s.sx) * b, y + (from.y - y0) * b, z + (from.z - s.sz) * b); } pts.push(row);
    }
    const P = this.pos, K = this.k, c = cam.position, put = (o, x, y, z, u, v, f) => { P[o] = x; P[o + 1] = y; P[o + 2] = z; K[o] = u; K[o + 1] = v; K[o + 2] = f; }; let o = 0; const wide = single ? 2.2 + (w.charge ? Math.min(1, w.charge.t / 1.5) * 2.6 : 0) : 1;
    for (const r of pts) for (let i = 0; i <= SEG; i++) {
      const j = Math.min(i, SEG - 1) * 3, q = i * 3, tx = r[j + 3] - r[j], ty = r[j + 4] - r[j + 1], tz = r[j + 5] - r[j + 2], vx = c.x - r[q], vy = c.y - r[q + 1], vz = c.z - r[q + 2]; let nx = ty * vz - tz * vy, ny = tz * vx - tx * vz, nz = tx * vy - ty * vx; const L = Math.hypot(nx, ny, nz) || 1, d = Math.hypot(vx, vy, vz), k = clamp(d * 0.0036, 0.08, 0.6) * wide / L; nx *= k; ny *= k; nz *= k;
      put(o, r[q] + nx, r[q + 1] + ny, r[q + 2] + nz, i / SEG, 1, 0); put(o + 3, r[q] - nx, r[q + 1] - ny, r[q + 2] - nz, i / SEG, -1, 0); o += 6;
    }
    for (let l = 0; l < pts.length - 1; l++) for (let i = 0; i <= SEG; i++) { const a = pts[l], b = pts[l + 1], q = i * 3; put(o, a[q], a[q + 1], a[q + 2], i / SEG, 0, 1); put(o + 3, b[q], b[q + 1], b[q + 2], i / SEG, 0, 1); o += 6; }
    const g = this.m.geometry; g.setDrawRange(0, (pts.length * 2 - 1) * SEG * 6); g.attributes.position.needsUpdate = g.attributes.k.needsUpdate = true;
  }
}
