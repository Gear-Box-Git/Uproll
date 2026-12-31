// Spindle Rock: one screen, one ship, one crane.
import * as THREE from 'three';
import { Kit } from './geo.js'; import { SeaView } from './sea.js'; import { Sky, blendLook } from './sky.js'; import { Fx } from './fx.js'; import { buildPlayer, partModel, sailor, discard } from './ships.js'; import { C, PLANKS } from './materials.js'; import { Sea } from '../sim/waves.js'; import { makeShip } from '../sim/world.js'; import { PLAYER } from '../sim/data.js'; import { damp } from '../sim/util.js';

export class Harbour {
  constructor(renderer, opts) {
    this.r = renderer; this.opts = opts; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(42, 16 / 9, 0.5, 5200); this.seaV = new SeaView(); this.scene.add(this.seaV.mesh); this.sky = new Sky(this.scene); this.fx = new Fx(this.scene); this.sea = new Sea('nursery'); for (const c of this.sea.comps) c.amp *= 0.28; this.sea.maxAmp *= 0.28; this.t = 0; this.build(); this.sky.apply(blendLook('day', 'day', 0), this.seaV); this.sky.sun.shadow.mapSize.set(2048, 2048); this.look = { x: 0, y: 0 }; this.sky.L.dir = [-0.62, 0.66, -0.55];
  }
  build() {
    // The camera looks along -x... the quay stands behind the ship, on its port side.
    const k = new Kit(); k.box(26, 5, 78, C.sandy, { p: [21, 0.2, 2] }).box(27, 0.5, 79, '#efdcae', { p: [21, 2.75, 2] }); for (const z of [-20, -6, 10, 26]) k.cyl(0.7, 0.8, 6.4, C.brownD, { p: [7.8, 1.6, z] }).cyl(0.85, 0.85, 0.4, C.brown, { p: [7.8, 4.7, z] });
    const hill = (x, z, r, h, s) => { k.cyl(r, r * 1.05, h, C.rock, { p: [x, h / 2, z], s: [1, 1, s], seg: 11 }).cyl(r * 1.07, r * 1.05, 2, C.greenD, { p: [x, h + 0.4, z], s: [1, 1, s], seg: 11 }).dome(r * 1.07, C.green, { p: [x, h + 1.3, z], s: [1, 0.36, s], seg: 13 }); }; hill(56, -34, 20, 13, 1.7); hill(60, 4, 22, 21, 1.4); hill(50, 40, 15, 16, 1.4);
    const house = (z, w, wall, roof, x = 26) => { k.box(9, 7, w, wall, { p: [x, 6.4, z] }); const T = [], a = 5.6, b = w / 2 + 1.1, y = 9.9; const P = [[-a, y, -b], [-a, y, b], [a, y, b], [a, y, -b]].map(([p, q, s]) => [p + x, q, s + z]), R1 = [x, y + 3.6, z - b + 1.6], R2 = [x, y + 3.6, z + b - 1.6]; T.push([P[0], P[1], R2, roof], [P[0], R2, R1, roof], [P[1], P[2], R2, roof], [P[2], P[3], R1, roof], [P[2], R1, R2, roof], [P[3], P[0], R1, roof]); k.tris(T); k.box(0.3, 4.6, 2.5, '#4b2a24', { p: [x - 4.5, 5.2, z - w * 0.22] }).box(0.3, 2.3, 3, C.yellow, { p: [x - 4.5, 6.6, z + w * 0.22] }); };
    house(-21, 13, C.teal, C.cream); house(-3, 11.5, C.orange, C.redL); house(14.5, 11, C.sand, C.teal);
    for (const x of [8.7, 11.1]) k.box(0.22, 0.16, 74, C.brownD, { p: [x, 3.07, 2] }); this.scene.add(k.mesh());
    // the crane rolls along the quay on rails and swings its arm out over the ship
    const cr = new Kit(); this.crane = new THREE.Group(); this.crane.position.set(9.9, 3, 21); cr.box(2.9, 0.9, 3.2, C.brown, { p: [0, 0.75, 0] }); for (const x of [-1.2, 1.2]) for (const z of [-1.1, 1.1]) cr.cyl(0.42, 0.42, 0.3, C.navy, { p: [x, 0.42, z], r: [0, 0, Math.PI / 2] }); this.crane.add(cr.mesh());
    this.arm = new THREE.Group(); this.crane.add(this.arm); const A = new Kit(); A.box(1.05, 12.2, 1.05, C.brownD, { p: [0, 7, 0] }).spar([0.5, 12.3, 0], [-9.7, 16.4, 0], 0.56, 0.42, C.brown).spar([0, 7.4, 0], [-4.4, 14, 0], 0.26, 0.26, C.brown).cyl(0.85, 0.85, 0.5, C.brown, { p: [-9.7, 16.4, 0], r: [Math.PI / 2, 0, 0], seg: 10 }).cyl(0.3, 0.3, 0.62, C.navy, { p: [-9.7, 16.4, 0], r: [Math.PI / 2, 0, 0], seg: 8 }).cyl(0.8, 0.8, 1.3, C.orange, { p: [-0.2, 3.1, 0.7], r: [Math.PI / 2, 0, 0], seg: 10 }).box(1.7, 1.5, 1.5, C.navyL, { p: [1.1, 11, 0] }); this.arm.add(A.mesh()); this.scene.add(this.crane); this.tip = new THREE.Vector3(); this.swing = 0.75;
    this.folk = []; const F = [[{ top: C.purple, hat: C.cream, skin: C.skin1 }, 13, -15], [{ top: '#fff1dc', hat: C.redL, style: 'wide', skin: C.skin2 }, 15, -8], [{ top: C.teal, hat: C.yellow, style: 'hair', skin: C.skin2 }, 13.5, 5], [{ top: C.redL, hat: C.navy, style: 'bun', skin: C.skin1 }, 13.4, 12], [{ top: C.orange, hat: C.teal, skin: C.skin3 }, 13.6, 17.4]]; F.forEach(([o, x, z], i) => { const m = sailor({ ...o, scale: 1.35 }); m.position.set(x, 3, z); m.rotation.y = -Math.PI / 2; m.userData.ph = i * 1.3; this.scene.add(m); this.folk.push(m); });
    this.piles = new THREE.Group(); this.scene.add(this.piles);
  }
  /** colours: the sail and flag a player has among friends. */
  enter(profile, colours = null) {
    this.profile = profile; if (this.ship) this.ship.dispose(); this.s = makeShip(PLAYER, 0, 0, 0); this.ship = buildPlayer(colours ? { ...profile, sail: colours.sail, flag: colours.flag } : profile); this.scene.add(this.ship.root); this.drop = null; if (this.hang) { this.unhang(); } this.fx.clear(); this.stock(profile); for (const f of this.folk) f.userData.cheer = 2;
  }
  stock(profile) { for (const c of [...this.piles.children]) { c.geometry.dispose(); this.piles.remove(c); } const list = []; for (const k in profile.stock) for (let i = 0; i < profile.stock[k]; i++) list.push(PLANKS[k][i % 3]); if (!list.length) return; const k = new Kit(); list.slice(0, 120).forEach((c, i) => { const pile = Math.floor(i / 30), j = i % 30, row = Math.floor(j / 5), q = j % 5; k.box(0.82, 0.42, 4.6, c, { p: [16.2 + (q - 2) * 0.9, 3.3 + row * 0.46, [19.5, -15, 27, 6][pile] + ((i * 7) % 5) * 0.09] }); }); this.piles.add(k.mesh()); }
  /** Swing a new part across on the crane. */
  fit(slot, key, done) {
    this.fx.clear(); if (this.hang) { this.unhang(); } if (!key) { this.ship.setParts(this.profile.fit); done?.(); return; }
    const old = { ...this.profile.fit, [slot]: null }; this.ship.setParts(old); const g = partModel(key, this.ship), box = new THREE.Box3().setFromObject(g), mid = box.getCenter(new THREE.Vector3()); this.hang = new THREE.Group(); this.hang.add(g); this.scene.add(this.hang); this.drop = { t: 0, slot, key, done, mid, top: box.max.y, from: this.crane.position.z };
  }
  unhang() { discard(this.hang); this.hang = null; }
  planks() { this.ship.setPlanks(this.profile.hullPlanks); this.stock(this.profile); for (let i = 0; i < 12; i++) this.fx.later(i * 0.05, () => { const p = this.ship.root.localToWorld(this.ship.side(-1, 0.15 + Math.random() * 0.7, 0.3 + Math.random() * 0.6)); this.fx.puffUp(p, 0.6, '#fdf3de', 1.4, 0.7); }); this.ship.cheer(); }
  update(dt) {
    this.t += dt; this.sea.step(dt, { x: 0, z: 0 }); const s = this.s; s.speed = 0; s.waveRoll = this.sea.roll(s) * 0.8; s.pitch = this.sea.pitch(s) * 0.5; s.foam = 1; this.ship.update(s, this.sea, dt); this.seaV.update(this.sea, { x: 0, z: 0 }, [{ ...s, speed: 1.4 }], 1, dt);
    const d = this.drop, ease = (u) => u * u * (3 - 2 * u); let end = 15.5 + Math.sin(this.t) * 0.3; this.fx.begin();
    if (d) {
      d.t += dt; const u = Math.min(1, d.t / 1.7), e = ease(u), low = ease(Math.max(0, (u - 0.45) / 0.55)); this.crane.position.z = d.from + (Math.max(-8, d.mid.z) - d.from) * ease(Math.min(1, u * 1.6)); this.swing = 0.95 * (1 - e); }
    else { this.crane.position.z += (21 - this.crane.position.z) * Math.min(1, dt * 0.9); this.swing += (0.75 - this.swing) * Math.min(1, dt * 0.9); }
    this.arm.rotation.y = this.swing; this.crane.updateMatrixWorld(true); this.arm.localToWorld(this.tip.set(-9.7, 15.7, 0));
    if (d) {
      const u = Math.min(1, d.t / 1.7), low = ease(Math.max(0, (u - 0.45) / 0.55)), sw = Math.sin(d.t * 4.4) * (1 - low), lift = Math.max(0, 11 - d.mid.y) * (1 - low); this.hang.position.set((this.tip.x - d.mid.x) * (1 - low) + sw * 0.5, lift + this.ship.root.position.y, (this.tip.z - d.mid.z) * (1 - low) + sw * 0.5); this.hang.rotation.set(sw * 0.06, 0, sw * 0.08);
      const hook = { x: d.mid.x + this.hang.position.x, y: this.hang.position.y + d.top, z: d.mid.z + this.hang.position.z }; this.fx.line(this.tip, hook, 0.16, C.navyL); this.fx.place(hook.x, hook.y, hook.z, 0.5, 0.5, 0.5, C.navy);
      if (u >= 1) { this.unhang(); this.ship.setParts(this.profile.fit); this.drop = null; for (const f of this.folk) f.userData.cheer = 2.2; this.ship.cheer(); const at = d.mid; for (let i = 0; i < 8; i++) this.fx.puffUp({ x: at.x + (Math.random() - 0.5) * 5, y: at.y + 0.5, z: at.z + (Math.random() - 0.5) * 6 }, 1, '#fdf3de', 2, 0.8); d.done?.(); } }
    else { this.fx.line(this.tip, { x: this.tip.x, y: end, z: this.tip.z }, 0.14, C.navyL); this.fx.place(this.tip.x, end - 0.3, this.tip.z, 0.7, 0.9, 0.7, C.navy); }
    this.fx.end();
    for (const f of this.folk) { const u = f.userData; u.cheer = Math.max(0, (u.cheer || 0) - dt); f.position.y = 3 + (u.cheer > 0 ? Math.abs(Math.sin(u.cheer * 8 + u.ph)) * 0.9 : Math.abs(Math.sin(this.t * 1.6 + u.ph)) * 0.06); f.rotation.y = -Math.PI / 2 + Math.sin(this.t * 0.4 + u.ph) * 0.5; const up = u.cheer > 0 ? -2.35 + Math.sin(u.cheer * 14) * 0.25 : -0.15 * Math.sin(this.t + u.ph); f.arms.rotation.x += (up - f.arms.rotation.x) * Math.min(1, dt * 14); } if (this.t > (this.nextWave || 3)) { this.nextWave = this.t + 2.5 + Math.random() * 3; this.folk[Math.floor(Math.random() * this.folk.length)].userData.cheer = 1.5; } if (Math.random() < dt * 1.5) this.fx.puffUp(this.ship.body.localToWorld(this.ship.smokeAt.clone()), 0.6, '#fbf1e2', 2, 1.2);
    const a = Math.sin(this.t * 0.13) * 1.6; this.cam.position.set(-36, 13 + a * 0.4, -4.5 + a); this.cam.lookAt(0, 4.6, 1.5); this.cam.updateMatrixWorld(); this.fx.update(dt, this.cam, this.sea, 1); this.sky.update(this.cam.position, { x: 6, z: 2 }, dt);
  }
  resize(w, h) { this.cam.aspect = w / h; this.cam.fov = w / h < 1.4 ? 52 : 42; this.cam.updateProjectionMatrix(); }
  render() { this.r.render(this.scene, this.cam); }
}
