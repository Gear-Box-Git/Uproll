// A bare stage for looking at pictures without the menus. Development only.
import { Stage, makeRenderer } from '../src/view/stage.js'; import { World } from '../src/sim/world.js'; import { newProfile } from '../src/sim/profile.js'; import { bot } from './bot.mjs';
const r = makeRenderer(document.getElementById('c')); const opts = { quality: 'medium' };
let st, w, v;
window.lab = {
  start({ water = 'nursery', dusk = 0, ships = [], fit = {}, seed = 3 } = {}) { const p = newProfile(); p.fit = { bow: null, guns: null, keel: null, ...fit }; st ??= new Stage(r, opts); st.resize(1280, 720, 1); w = new World(water, seed); w.fit = p.fit; st.setWorld(w, p); st.dusk = dusk; v = { light: { x: -120, z: 160, rise: 1 }, leg: dusk * 3, water, phase: 'fight' }; for (const [k, x, z, h, o] of ships) w.spawn(k, x, z, h, o); window.w = w; window.st = st; },
  run(sec, { play = null, look = null, freeze = false } = {}) { const dt = 1 / 30; const bs = window._bs ??= {}; for (let t = 0; t < sec; t += dt) { if (play) bot(w, dt, bs, play); if (!freeze) w.step(dt); for (const e of w.drain()) st.event(e); if (look !== null) st.look.yaw = w.player.heading + look; st.update(dt, v); } st.render(); },
  cam(e, a) { st.cam.position.set(...e); st.cam.lookAt(...a); st.render(); }, render() { st.render(); },
};
window.ready = 1;
