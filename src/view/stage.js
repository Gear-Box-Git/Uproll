// Turns the simulation into pictures: ships, sea, effects and the camera.
import * as THREE from 'three';
import { SeaView } from './sea.js';
import { Sky, blendLook, WATER_LOOK, island, lighthouse } from './sky.js';
import { Fx, Wake } from './fx.js';
import { AimLines } from './aim.js';
import { buildPlayer, buildRival } from './ships.js';
import { PLANKS, C } from './materials.js';
import { liveKeys } from '../sim/ai.js';
import { angDiff, clamp, damp, lerp, smooth, forward, portDir } from '../sim/util.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export function makeRenderer(canvas, quality = 'high') {
  const r = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance', preserveDrawingBuffer: !!globalThis.__shots }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; return r;
}

export class Stage {
  constructor(renderer, opts) {
    this.r = renderer; this.opts = opts; this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(52, 16 / 9, 0.5, 5200);
    this.sea = new SeaView(); this.scene.add(this.sea.mesh); this.sky = new Sky(this.scene); this.fx = new Fx(this.scene); this.aim = new AimLines(this.scene); this.views = new Map(); this.wakes = new Map();
    this.light = lighthouse(); this.scene.add(this.light); this.isles = []; for (let i = 0; i < 6; i++) { const m = island(20 + i * 7, 1 + (i % 3) * 0.35); m.castShadow = false; this.scene.add(m); this.isles.push({ m, x: 0, z: 0, y: 0, new: true }); }
    this.look = { yaw: 0, pitch: 0, free: 0 }; this.shake = 0; this.eye = V(0, 20, -30); this.at = V(0, 4, 10); this.bell = 0; this.lookT = 0; this.duckCam = 0; this.mood = null; this.lookNow = 0; this.murk = 0; this.shove = { x: 0, z: 0, k: 0 }; this.setQuality();
  }
  setQuality() { const q = this.opts.quality; const s = q === 'low' ? 1024 : q === 'medium' ? 2048 : 4096; const sh = this.sky.sun.shadow; if (sh.mapSize.x !== s) { sh.mapSize.set(s, s); sh.map?.dispose(); sh.map = null; } }
  resize(w, h, dpr) { this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.fov = this.cam.fov = w / h < 1.4 ? 60 : 52; this.cam.updateProjectionMatrix(); }

  /** crew: with friends, how each captain's ship looks. */
  setWorld(world, profile, crew = null) {
    for (const v of this.views.values()) v.dispose(); for (const w of this.wakes.values()) w.dispose(); this.views.clear(); this.wakes.clear(); this.fx.clear(); this.aim.hide();
    this.world = world; this.profile = profile; this.crew = crew; this.look.yaw = world.player.heading; this.snap = true; this.mood = null; this.isles.forEach((i) => { i.new = true; }); this.bell = 0; this.murk = 0;
  }
  view(s) {
    let v = this.views.get(s.id); if (v) return v;
    v = s.crew ? buildPlayer(this.crew ? this.crew[s.crew.seat] : this.profile) : buildRival(s.kind, s.captain); this.scene.add(v.root); this.views.set(s.id, v); this.wakes.set(s.id, new Wake(this.scene, s.def.boss ? 2 : 1)); return v;
  }
  setMood(water, t) { const L3 = WATER_LOOK[water]; t = clamp(t, 0, 1); const [a, b] = t < 0.5 ? [L3[0], L3[1]] : [L3[1], L3[2]]; const key = `${water}:${t.toFixed(3)}`; if (key === this.mood) return; this.mood = key; this.sky.apply(blendLook(a, b, t < 0.5 ? t * 2 : t * 2 - 1), this.sea); }
  get calm() { return this.opts.calm ? 0.3 : 1; }

  /** React to what just happened in the fight. */
  event(e) {
    const w = this.world, fx = this.fx, p = w.player, v = e.ship && this.views.get(e.ship.id);
    if (e.type === 'fire') {
      if (!v) return; const out = portDir(e.ship.heading), dir = { x: out.x * e.side, z: out.z * e.side }; v.kick[e.side] = 1; const n = e.big ? 1 : e.n;
      for (let i = 0; i < n; i++) { const idx = e.big ? 2 : Math.round(i * (v.guns[e.side].length - 1) / Math.max(1, n - 1)); const go = () => { const m = v.muzzle(e.side, idx); fx.flash(m, dir, e.big ? 2.6 : 1.25); fx.smoke(m, dir, e.big ? 12 : 5, e.big ? 1.7 : 1, e.ship.kind === 'hush' ? '#dfe6f0' : null); }; if (i === 0) go(); else fx.later(i * 0.055, go); }
      v.swingV = (v.swingV || 0) + e.side * (e.big ? 0.75 : 0.5);
      if (e.ship !== p) return;
      // Our guns fire away from the camera, so the smoke climbs over the rail where it can be seen, and the view is shoved back.
      this.shake = Math.max(this.shake, e.big ? 0.85 : 0.45); this.shove.x = -dir.x; this.shove.z = -dir.z; this.shove.k = e.big ? 2.2 : 1.3;
      for (let i = 0; i < 5; i++) fx.later(i * 0.055, () => { const m = v.muzzle(e.side, i); for (let j = 0; j < 2; j++) fx.puffUp({ x: m.x + dir.x * (0.6 + j), y: m.y + 1 + j * 1.4, z: m.z + dir.z * (0.6 + j) }, e.big ? 2.3 : 1.8, j ? '#fdf3de' : '#ffd6b8', 7 + j * 3, 0.6); });
    } else if (e.type === 'note') { if (!v) return; const m = v.muzzle(e.side, e.key), out = portDir(e.ship.heading), dir = { x: out.x * e.side, z: out.z * e.side }; v.play(e.side, e.key); fx.flash(m, dir, 2); fx.smoke(m, dir, 5, 1.25, '#dfe0ff'); }
    else if (e.type === 'splash') { fx.splash({ x: e.x, y: w.sea.height(e.x, e.z) * this.calm, z: e.z }, e.big ? 1.7 : 1.05); }
    else if (e.type === 'hit') {
      const mine = e.ship === p; const k = e.ship.def.plank || 'own'; const cl = e.zone === 'sails' ? (e.ship.crew ? [this.crew?.[e.ship.crew.seat].sail || C.saffron, '#c98f22', C.brown] : { snipe: [C.purpleL, C.purple, C.mast], kettle: [C.kettle, C.navy, C.kettleD], comb: [C.pink, C.mint, '#fff'], hush: [C.fogL, C.fog, C.fogD], bakery: [C.cream, C.redL, C.brown], nocturne: [C.wine, C.gold, '#7f1f30'] }[e.ship.kind]) : e.zone === 'guns' ? [C.navy, C.navyL, PLANKS[k][0]] : PLANKS[k];
      if (e.soft) { fx.spray({ x: e.x, y: 1.6, z: e.z }, { x: 0, z: 0 }, 8); } else { fx.hit({ x: e.x, y: e.y, z: e.z }, e.zone, cl, e.big ? 2 : mine ? 1.1 : 1.15); if (e.zone === 'hull') fx.splash({ x: e.x, y: w.sea.height(e.x, e.z) * this.calm - 0.4, z: e.z }, 0.7); }
      if (v && e.from) { const pd = portDir(e.ship.heading), sd = Math.sign((e.from.x - e.ship.x) * pd.x + (e.from.z - e.ship.z) * pd.z) || 1; v.swingV = clamp((v.swingV || 0) + sd * (e.zone === 'sails' ? 0.2 : 0.12) * (e.braced ? 0.4 : 1) * (e.ship.def.boss ? 0.2 : 1), -0.9, 0.9); }
      if (mine) this.shake = Math.max(this.shake, e.soft ? 0.3 : e.braced ? 0.3 : 0.75);
    } else if (e.type === 'stun') { for (let i = 0; i < 26; i++) fx.later(i * 0.12, () => { const s = e.ship; fx.puffUp({ x: s.x + (Math.random() - 0.5) * 5, y: 6 + w.sea.height(s.x, s.z), z: s.z + (Math.random() - 0.5) * 6 }, 2, '#ffffff', 7, 1); }); }
    else if (e.type === 'bounce') { fx.ring(e, '#ffe45c', 1.2); this.shake = Math.max(this.shake, 0.5); }
    else if (e.type === 'clang') fx.ring(e, '#ffd9a4', 0.5);
    else if (e.type === 'gum') { const s = e.ship; for (let i = 0; i < 9; i++) fx.puffUp({ x: s.x + (Math.random() - 0.5) * 6, y: 4, z: s.z + (Math.random() - 0.5) * 9 }, 1.4, C.dough, 1.2, 1.4); }
    else if (e.type === 'scoop') { fx.spray({ x: p.x, y: 3, z: p.z }, { x: 0, z: 0 }, 5, PLANKS[e.kind]?.[0]); }
    else if (e.type === 'claimed') { this.views.get(p.id)?.cheer(); }
    else if (e.type === 'sunk') { const s = e.ship; for (let i = 0; i < 12; i++) fx.later(i * 0.28, () => { const a = Math.random() * 6.3, q = Math.random() * s.def.len * 0.4; const X = s.x + Math.sin(a) * q, Z = s.z + Math.cos(a) * q; fx.splash({ x: X, y: w.sea.height(X, Z) * this.calm, z: Z }, 0.9 + Math.random() * 0.8); fx.puffUp({ x: X, y: 4, z: Z }, 1.8, '#fdf3de', 4); }); if (s !== p) fx.later(0.8, () => this.views.get(p.id)?.cheer()); this.shake = Math.max(this.shake, 0.6); }
    else if (e.type === 'ram') { const s = e.ship, x = (p.x + s.x) / 2, z = (p.z + s.z) / 2; fx.hit({ x, y: 3, z }, 'hull', PLANKS[s.def.plank], 2.2); fx.splash({ x, y: 0, z }, 1.6); this.shake = 1.1; }
    else if (e.type === 'bump' || e.type === 'crate') { this.shake = Math.max(this.shake, 0.55); if (e.type === 'crate') fx.hit({ x: e.x, y: 1.5, z: e.z }, 'hull', [C.brown, C.sand], 1); }
    else if (e.type === 'bell') this.bell = 0.01;
    else if (e.type === 'murk') this.murk = 4.5;
    else if (e.type === 'patch' || e.type === 'rescued') { this.views.get(e.ship.id)?.cheer(); }
    else if (e.type === 'movement') { this.shake = 1; }
  }

  update(dt, voyage, input = {}) {
    const w = this.world, p = w.player, sea = w.sea, calm = this.calm; this.t = (this.t || 0) + dt; const fx = this.fx;
    for (const s of w.ships) {
      if (s.state === 'gone') continue; const v = this.view(s); if (s.kind === 'nocturne') s.keys = liveKeys(s);
      v.update(s, sea, dt, calm); this.swing(v, dt); v.syncWounds(s.holes); const fade = s.def.fog ? s.reveal : 1; s.foam = s.sink > 0 ? Math.max(0, 1 - s.sink * 1.3) : s.def.fog ? smoothFoam(fade) : 1; if (s.def.fog) v.setFade(Math.max(0.0, fade));
      this.wakes.get(s.id).update(s, sea, calm, this.sea.u.uFoam.value, s.def.fog ? smoothFoam(fade) : 1);
      // living details: smoke, leaks, bow spray, tells
      if (v.smokeAt && s.sink <= 0 && Math.random() < dt * (s.kind === 'kettle' ? 5 : 1.6)) fx.puffUp(v.body.localToWorld(v.smokeAt.clone()), s.kind === 'kettle' ? 1.5 : 0.6, '#fbf1e2', s.kind === 'kettle' ? 3.6 : 2, s.kind === 'kettle' ? 1.7 : 1);
      if (s.speed > 6.5 && fade > 0.5 && Math.random() < dt * 9) { const f = forward(s.heading), q = s.def.len * 0.44, sd = Math.random() < 0.5 ? 1 : -1, pd = portDir(s.heading); fx.spray({ x: s.x + f.x * q + pd.x * sd * 0.6, y: v.root.position.y + 0.8, z: s.z + f.z * q + pd.z * sd * 0.6 }, { x: pd.x * sd * 1.3, z: pd.z * sd * 1.3 }, 1); }
      if (v.wounds.length && fade > 0.5 && Math.random() < dt * v.wounds.length * 2.2) { const m = v.wounds[(Math.random() * v.wounds.length) | 0]; const q = m.getWorldPosition(V(0, 0, 0)); const pd = portDir(s.heading), sd = Math.sign(m.position.x); fx.spray(q, { x: pd.x * sd, z: pd.z * sd }, 1, '#bfe4fb'); }
      if (s.tell && !s.tell.boss && s.state === 'fight') { const u = 1 - s.tell.t; for (let i = 0; i < v.guns[s.tell.side].length; i++) if (Math.random() < dt * (s.kind === 'kettle' ? 18 : 11)) { const m = v.muzzle(s.tell.side, i), pd = portDir(s.heading); fx.smoke(m, { x: pd.x * s.tell.side * 0.35, z: pd.z * s.tell.side * 0.35 }, 1, 0.45 + u * 0.4, s.kind === 'hush' ? '#fff6c9' : '#ffffff'); } if (!s.tell.glint) { s.tell.glint = true; v.guns[s.tell.side].forEach((g, i) => { if (g.userData.dead) return; const m = v.muzzle(s.tell.side, i); fx.star.add({ x: m.x, y: m.y, z: m.z, r: 1.1, life: 0.34, t: -i * 0.07, c: '#ffffff', spin: i }); }); } }
      if (s === p && w.charge && Math.random() < dt * (6 + w.charge.t * 16)) { const m = v.muzzle(w.charge.side, 2); fx.puffUp(m, 0.6 + w.charge.t * 0.5, '#ffffff', 3); }
      if (s.pin > 0 && Math.random() < dt * 5) fx.spray({ x: s.x, y: 1.5, z: s.z }, { x: 0, z: 0 }, 1);
    }
    for (const [id, v] of this.views) if (!w.ships.some((s) => s.id === id && s.state !== 'gone')) { v.dispose(); this.wakes.get(id).dispose(); this.views.delete(id); this.wakes.delete(id); }
    // loose things on the water
    fx.begin();
    for (const f of w.floats) { const y = sea.height(f.x, f.z) * calm, k = Math.min(1, f.t * 3) * (f.life - f.t < 6 ? 0.5 + 0.5 * Math.sin(f.t * 12) : 1), a = f.spin + f.t * 0.3, c = PLANKS[f.kind]; const n = Math.min(3, Math.ceil(f.n / 2) + 1); for (let i = 0; i < n; i++) fx.place(f.x + Math.sin(a + i * 2) * 0.7, y + 0.3 + i * 0.22, f.z + Math.cos(a + i * 2) * 0.7, 0.75 * k, 0.24 * k, 3.4 * k, c[i % c.length], Math.sin(f.t * 1.7 + i) * 0.1, a + i * 0.9, Math.cos(f.t * 1.3) * 0.12); fx.place(f.x, y + 0.42 + n * 0.2, f.z, 0.98 * k, 0.3 * k, 0.4 * k, '#d5503a', 0, a, 0); }
    for (const c of w.crates) { if (c.t < 0) continue; const x = c.wet ? c.x : c.px, z = c.wet ? c.z : c.pz, y = sea.height(x, z) * calm + (c.wet ? 0.5 + Math.sin(c.t * 2) * 0.15 : c.py + 2), k = c.t > 37 ? (40 - c.t) / 3 : 1, a = c.spin + c.t * (c.wet ? 0.3 : 5); fx.place(x, y, z, 2.5 * k, 2.4 * k, 2.5 * k, '#9a5b36', 0.12, a, 0.1); fx.place(x, y + 0.5 * k, z, 2.62 * k, 0.34 * k, 2.62 * k, C.sand, 0.12, a, 0.1); fx.place(x, y - 0.6 * k, z, 2.62 * k, 0.34 * k, 2.62 * k, C.sand, 0.12, a, 0.1); }
    for (const p of w.players) if (p.crew.claim) this.ropes(p, fx, dt);
    fx.end(); fx.balls(w.balls, dt, sea, calm);
    // the light, islands and weather
    if (voyage) { const L = voyage.light; this.light.visible = true; const r = L.rise; this.light.position.set(L.x, -55 * (1 - r) * (1 - r), L.z); this.light.userData.beam.rotation.y += dt * 0.7; const n = (voyage.leg + (voyage.phase === 'choice' ? 1 : 0)) / 3; this.dusk = damp(this.dusk ?? n, n, 0.35, dt); if (this.snap) this.dusk = n; this.setMood(voyage.water, Math.min(1, Math.round(this.dusk * 60) / 60)); this.light.userData.beam.visible = this.dusk > 0.45 || voyage.water === 'deep' || voyage.water === 'pan'; }
    else this.light.visible = false;
    this.isles.forEach((i, n) => { let dx = i.x - p.x, dz = i.z - p.z, d = Math.hypot(dx, dz); if (i.new || d > 1000) { const a = i.new ? n / 6 * 6.283 + 0.7 + Math.random() * 0.6 : p.heading + (Math.random() - 0.5) * 1.7, q = i.new ? 330 + (n * 137) % 420 : 940; i.x = p.x + Math.sin(a) * q; i.z = p.z + Math.cos(a) * q; i.new = false; i.rise = d > 1000 ? 0 : 1; } else if (d < 230) { i.x = p.x + dx / d * 230; i.z = p.z + dz / d * 230; } i.rise = Math.min(1, (i.rise ?? 1) + dt * 0.2); i.m.position.set(i.x, -34 * (1 - i.rise), i.z); });
    let fog = 0; if (this.murk > 0) { this.murk -= dt; fog = Math.min(1, this.murk, (4.5 - this.murk) * 1.6); } const hush = w.ships.some((s) => s.def.fog && s.state === 'fight' && !s.ai.hold); this.fogK = damp(this.fogK || 0, Math.max(fog, hush ? 0.32 : 0), 1.3, dt); this.sky.fog(this.fogK, this.sea);
    if (this.bell > 0) { this.bell += dt * 45; if (this.bell > 95) this.bell = 0; } this.sea.u.uBell.value.set(p.x, p.z, this.bell);
    this.sea.update(sea, p, [...w.ships].filter((s) => s.state !== 'gone'), calm, dt); this.camera(dt, w, voyage); this.aim.update(dt, w, w.lookSide, this.view(p), this.cam, calm, this.aimWant(w, voyage)); fx.update(dt, this.cam, sea, calm);
    const boss = w.ships.find((s) => s.def.boss); this.sky.update(this.cam.position, { x: p.x + Math.sin(this.lookNow) * 22, z: p.z + Math.cos(this.lookNow) * 22 }, dt, boss ? Math.atan2(boss.x - p.x, boss.z - p.z) : 0.6); this.snap = false;
  }
  /** The aiming lines show in a fight, faint while that side loads and not at all when there is nothing to aim at. */
  aimWant(w, voyage) {
    const p = w.player, side = w.lookSide; if (this.opts.aim === false || !voyage || voyage.phase === 'choice' || voyage.phase === 'over' || p.state !== 'fight' || p.brace > 0 || w.claim) return 0;
    if (!w.rivals().some((s) => !s.ai.hold) && !w.target(p, side)) return 0; const t = w.target(p, side); if (!t && !w.target(p, side, 45)) return 0;
    return p.reload[side] > 0 ? 0.28 * smooth(3.2, 1.2, p.reload[side]) : t ? 0.9 : 0.5;
  }
  /** Guns and hits rock a ship on top of its roll. Only for show: aim never feels it. */
  swing(v, dt) {
    let a = v.swingA || 0, u = v.swingV || 0; if (!a && !u) return; const n = Math.ceil(dt / 0.02); for (let i = 0; i < n; i++) { u += (-70 * a - 7 * u) * dt / n; a += u * dt / n; }
    if (Math.abs(a) + Math.abs(u) < 1e-4) a = u = 0; v.swingA = a; v.swingV = u; v.body.rotation.z += a * this.calm;
  }
  ropes(ship, fx, dt) {
    const c = ship.crew.claim, a = this.views.get(ship.id), b = this.views.get(c.ship.id); if (!a || !b) return; const across = a.ropeT = a.roped === c.ship.id ? Math.min(1, a.ropeT + dt * 1.6) : 0; a.roped = c.ship.id; const boss = c.ship.def.boss; const pts = [0.3, 0.45, 0.62, 0.74]; const pd = portDir(ship.heading), sA = Math.sign((c.ship.x - ship.x) * pd.x + (c.ship.z - ship.z) * pd.z) || 1, bd = portDir(c.ship.heading), sB = -Math.sign((c.ship.x - ship.x) * bd.x + (c.ship.z - ship.z) * bd.z) || 1;
    const clothes = PLANKS[c.ship.def.plank]; pts.forEach((u, i) => {
      const A = a.body.localToWorld(a.side(sA, u, 1.02)), ub = c.flip ? 1 - u : u, B = b.body.localToWorld(b.side(sB, boss ? 0.5 + (ub - 0.5) * 0.45 : ub, 1.02)); const end = A.clone().lerp(B, across); let last = A; for (let k = 1; k <= 7; k++) { const t = k / 7, q = A.clone().lerp(end, t); q.y -= Math.sin(Math.PI * t) * 0.7 * (1 - 0.3 * Math.sin(this.t * 3 + i)) - (1 - across) * Math.sin(Math.PI * t) * 3; fx.line(last, q, 0.13, C.cream); last = q; }
      if (i % 2 === 0 && across >= 1 && c.near < 3.6) { const t = 1 - ((this.t * 0.55 + i * 0.23) % 1), q = A.clone().lerp(B, t), h = ship.heading; const y = q.y + 0.35; fx.place(q.x, y, q.z, 0.95, 0.5, 3.3, clothes[1], 0, h, 0); fx.place(q.x, y + 0.42, q.z, 0.95, 0.4, 3.3, '#8a4b35', 0, h, 0); fx.place(q.x, y + 0.2, q.z, 1.06, 1, 0.34, C.redL, 0, h, 0); }
    });
  }
  /**
   * The horizon never tilts. Only the ship does. The view sits over the left
   * shoulder: our ship is always on the right and the rival always clear of the
   * sails on the left, so nothing swaps over when a rival passes ahead or astern.
   */
  camera(dt, w, voyage) {
    const p = w.player, k = this.look, rel = angDiff(p.heading, k.yaw), sw = Math.abs(Math.sin(rel)); this.lookNow = k.yaw;
    const d = { x: Math.sin(k.yaw), z: Math.cos(k.yaw) }, right = { x: -d.z, z: d.x }, foes = w.live().filter((s) => !s.ai.hold);
    // the ship in view, how far off it is and how much room it needs
    let foe = null, best = 0.7; for (const s of foes) { const a = Math.abs(angDiff(k.yaw, Math.atan2(s.x - p.x, s.z - p.z))) + Math.hypot(s.x - p.x, s.z - p.z) * 0.003; if (a < best) { best = a; foe = s; } }
    const ease = (key, to, rate) => { this[key] = this.snap ? to : damp(this[key] ?? to, to, rate, dt); return this[key]; };
    const far = ease('farK', clamp(foe ? Math.hypot(foe.x - p.x, foe.z - p.z) : 60, 24, 90), 1.6), claim = ease('claimK', w.claim ? 1 : 0, 1.6), boss = ease('bossK', foes.some((s) => s.def.boss) ? 1 : 0, 1), busy = ease('busyK', voyage?.phase === 'fight' ? 1 : 0, 1.5);
    this.duckCam = damp(this.duckCam, p.brace > 0 ? 1 : 0, p.brace > 0 ? 11 : 4, dt);
    const dist = 30 + claim * 9 + boss * 5 - this.duckCam * 4, rig = lerp(8.2, 9.4, Math.abs(Math.sin(2 * rel))) + (Math.sin(rel) < 0 ? 4.5 * sw : 0);
    const shift = -lerp(8.5, Math.min(26, rig * (1 + dist / far) + 0.5), busy) * (1 - claim * 0.6);
    // climb over any other ship that gets between the camera and ours
    let block = 0; for (const s of foes) { const x = s.x - p.x, z = s.z - p.z, back = -(x * d.x + z * d.z), off = Math.abs(x * right.x + z * right.z - shift * clamp(back / dist, 0, 1)); if (s !== w.claim?.ship) block = Math.max(block, smooth(4, 14, back) * (1 - smooth(12, 22, off)) * (1 - smooth(dist + 8, dist + 22, back))); }
    const h = 13 + claim * 7 + boss * 3 - this.duckCam * 2.6 + ease('liftK', block, 3.5) * 17, py = w.sea.height(p.x, p.z) * this.calm * clamp(1 - 1.3 / w.sea.maxAmp, 0.5, 0.9); // big seas lift the camera too, or our ship sinks out of the frame
    const ex = p.x - d.x * dist + right.x * shift, ez = p.z - d.z * dist + right.z * shift, ey = Math.max(py + h - k.pitch * 16, w.sea.height(ex, ez) * this.calm + 3.5);
    // look between our ship and the rival, a little nearer the rival
    const aim = Math.atan2(-shift, dist) * lerp(0.62, 0.42, busy) + Math.atan2(-shift, dist + far) * 0.4 * busy, a = k.yaw - aim * (1 - claim * 0.3), L = dist + 34;
    const E = V(ex, ey, ez), A = V(ex + Math.sin(a) * L, py + 3 + boss * 3 + k.pitch * 22 - claim * 7, ez + Math.cos(a) * L);
    if (this.snap) { this.eye.copy(E); this.at.copy(A); } const r = 1 - Math.exp(-9 * dt); this.eye.lerp(E, r); this.at.lerp(A, r); this.shake = Math.max(0, this.shake - dt * 2.6); const s = this.opts.shake === false ? 0 : this.shake * this.shake * 0.55; const q = this.shove; q.k = damp(q.k, 0, 7, dt); const b = this.opts.shake === false ? 0 : q.k; this.cam.position.set(this.eye.x + q.x * b + Math.sin(this.t * 61) * s, this.eye.y + Math.sin(this.t * 73) * s, this.eye.z + q.z * b + Math.cos(this.t * 67) * s); this.cam.lookAt(this.at);
    const fov = this.fov - busy * (1 - claim) * 5; if (Math.abs(fov - this.cam.fov) > 0.01) { this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  }
  render() { this.r.render(this.scene, this.cam); }
  /** Screen position (0..1) of a world point, with a flag for behind the camera. */
  project(x, y, z) { const q = V(x, y, z).project(this.cam); const c = V(x, y, z).applyMatrix4(this.cam.matrixWorldInverse); return { x: q.x * 0.5 + 0.5, y: 0.5 - q.y * 0.5, behind: c.z > 0 }; }
}
const smoothFoam = (v) => clamp((v - 0.25) * 1.6, 0, 1);
