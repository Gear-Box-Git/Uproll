// Ties it together: one loop, four places to be (title, sea, harbour, paused).
import * as THREE from 'three';
import { Stage, makeRenderer } from './view/stage.js'; import { Harbour } from './view/harbour.js'; import { Hud } from './ui/hud.js'; import { Menus } from './ui/menus.js'; import { Tutor } from './tutor.js'; import { Input } from './input.js'; import { Audio } from './audio/audio.js';
import { Voyage } from './sim/voyage.js'; import { World } from './sim/world.js'; import { newProfile, mendHull, mendSails } from './sim/profile.js'; import { WATERINFO, PARTS, OPEN } from './sim/data.js'; import { angDiff, clamp, damp, dist2d } from './sim/util.js';
import * as store from './store.js';

const STEP = 1 / 60, KEYNOTES = [60, 62, 63, 65, 67, 68, 71, 72, 74, 75];
class Game {
  constructor() {
    this.version = '1.2.0'; this.settings = store.loadSettings(); this.hasSave = store.hasSave(); this.profile = store.loadProfile(); this.canvas = document.getElementById('view'); const ui = document.getElementById('ui');
    this.r = makeRenderer(this.canvas, this.settings.quality); this.stage = new Stage(this.r, this.settings); this.input = new Input(this.canvas, this.settings); this.audio = new Audio(this.settings); this.hud = new Hud(ui); this.menus = new Menus(ui, this); this.tutor = new Tutor(this); this.scale = 1; this.slowAvg = 0; this.acc = 0; this.side = 1; this.time = 1; this.freeze = 0;
    this.input.onunlock = () => { if (this.mode === 'sea') this.pause(); }; this.input.onblur = () => { if (this.mode === 'sea') this.pause(); };
    addEventListener('resize', () => this.resize());
    // The graphics card can drop the picture (driver update, sleep). Wait it out; three.js rebuilds everything when it returns.
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lostGl = true; this.pause(); }); this.canvas.addEventListener('webglcontextrestored', () => { this.lostGl = false; this.resize(); });
    window.uproll?.onFull?.((v) => { if (this.settings.full === v) return; this.settings.full = this.isFull = v; store.saveSettings(this.settings); const b = this.menus.cur?.querySelector('[data-a=full] b'); if (b) b.textContent = v ? 'On' : 'Off'; });
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.audio.start()); this.resize(); this.applySettings(); this.toTitle(); this.last = performance.now(); if (!window.__manual) requestAnimationFrame((t) => this.frame(t));
  }
  get world() { return this.voyage?.world; }
  resize() { const w = innerWidth, h = innerHeight; const cap = { low: 1, medium: 1.25, high: 2 }[this.settings.quality]; this.stage.resize(w, h, Math.min(devicePixelRatio || 1, cap) * this.scale); this.harbour?.resize(w, h); }
  applySettings() { this.audio.s = this.settings; this.input.s = this.settings; this.stage.opts = this.settings; this.stage.setQuality(); this.audio.volumes(); store.saveSettings(this.settings); this.resize(); if (this.isFull !== this.settings.full) { this.isFull = this.settings.full; window.uproll?.full?.(this.isFull); } }
  save() { this.hasSave = true; store.saveProfile(this.profile); }
  /** One change of place at a time. A second click during the fade is ignored. */
  fade(fn) { if (this.busy) return; this.hud.fade.classList.add('on'); this.busy = true; const go = () => { this.busy = false; this.hud.fade.classList.remove('on'); fn(); }; if (window.__manual) go(); else setTimeout(go, 360); }

  // ---- places
  toTitle() { this.unlock(); this.mode = 'title'; const w = new World('nursery', 5); w.player.sail = 1; w.setSail(true); this.demo = { world: w, light: { x: -150, z: 190, rise: 1 }, leg: 0, water: 'nursery', phase: 'out' }; this.voyage = null; this.stage.setWorld(w, this.profile); this.stage.dusk = 0; this.hud.show(false); this.menus.title(); this.audio.setTune('harbour'); this.audio.hush(false); }
  newGame() { if (this.busy) return; this.opened = null; this.profile = newProfile(); this.save(); this.fade(() => this.sail('nursery', true)); }
  continue() { const p = this.profile; if (p.voyage) this.fade(() => this.embark(new Voyage(p, p.voyage.route, { resume: p.voyage }))); else if (!p.taught.done && !p.stats.voyages) this.sail('nursery'); else this.toHarbour(); }
  sail(water, now) { const go = () => this.embark(new Voyage(this.profile, water)); now ? go() : this.fade(go); }
  embark(v) { this.voyage = v; this.mode = 'sea'; this.menus.close(); this.tutor = new Tutor(this); this.stage.setWorld(v.world, this.profile); this.hud.show(true); this.audio.setTune(v.water); this.audio.hush(false); this.side = 1; this.idle = 9; this.acc = this.freeze = this.snapT = 0; this.time = 1; this.hitT = this.eyeOn = null; this.input.clear(); this.lock(); this.pulse = null; this.hud.bigT = this.hud.sayT = 0; const I = v.open ? OPEN : WATERINFO[v.water]; this.hud.shout(I.name, I.line, 3.4); this.save(); if (v.phase === 'choice') for (const e of v.world.drain()) this.event(e); }
  toHarbour(result = null) {
    this.unlock(); this.fade(() => { this.mode = 'harbour'; this.voyage = null; this.harbour ??= new Harbour(this.r, this.settings); this.harbour.resize(innerWidth, innerHeight); this.harbour.enter(this.profile); this.hud.show(false); this.audio.setTune('harbour'); this.audio.hush(false); this.audio.play('gull'); let note = ''; if (result?.how === 'home') { note = result.planks ? `<b>${result.planks} planks home.</b>` : 'Home with an empty hold.'; for (const k of result.newParts || []) note += ` <b>${PARTS[k].name}</b> won. ${PARTS[k].does}`; if (result.newParts?.length) this.audio.play('unlock'); else if (result.planks) this.audio.play('claimed'); } if (this.opened) { note += ` <b>${WATERINFO[this.opened].name}</b> is open, and your course is set for it.`; this.profile.water = this.opened; this.opened = null; } this.save(); this.menus.harbour(note); });
  }
  pause() { if (this.mode !== 'sea' || this.busy) return; this.mode = 'paused'; if (this.world.charge) this.world.charge = null; this.unlock(); this.input.clear(); this.audio.hush(true); this.menus.pause(); }
  resume() { this.mode = 'sea'; this.menus.close(); this.audio.hush(false); this.audio.play('ok'); this.lock(); const w = this.world; this.input.clear(); if (w?.charge) w.charge = null; }
  leave() { if (this.busy) return; const v = this.voyage; if (v?.world.player.state === 'sunk') v.finish('lost'); this.save(); this.fade(() => this.toTitle()); }
  lock() { this.input.active = true; this.canvas.style.cursor = 'none'; document.body.style.cursor = 'none'; if (this.settings.mouse !== false && !window.__manual) this.input.lock(); }
  unlock() { this.input.active = false; document.body.style.cursor = this.canvas.style.cursor = ''; if (document.pointerLockElement) document.exitPointerLock(); }
  afterBoss() { const v = this.voyage; this.menus.close(); this.mode = 'sea'; v.finish('home'); }

  // ---- loop
  frame(t) {
    requestAnimationFrame((x) => this.frame(x)); const dt = clamp((t - this.last) / 1000, 0, 0.1); this.last = t;
    // One bad frame must not stop the game. If they keep coming, go back to the title; the voyage is saved.
    try { this.tick(dt); this.perf(dt); this.bad = 0; } catch (e) { this.bad = (this.bad || 0) + 1; if (this.bad < 4) console.error(e); if (this.bad === 60) { this.busy = false; this.toTitle(); } }
  }
  /** Quietly lowers the picture's resolution if the computer can't keep up. */
  perf(dt) { if (document.hidden) return; this.slowAvg += (dt - this.slowAvg) * 0.03; this.perfT = (this.perfT || 0) + dt; if (this.perfT < 2.5) return; this.perfT = 0; if (this.slowAvg > 1 / 47 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale * 0.86); this.resize(); } else if (this.slowAvg < 1 / 57 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.06); this.resize(); } }
  tick(dt, draw = true) {
    const i = this.input.poll(dt); if (this.mode !== 'sea') { if (this.busy) i.menu = []; else this.menus.nav(i.start && this.mode === 'paused' ? ['back'] : i.menu, dt); if (this.mode === 'sea') return; /* the press that closed a menu is not an order */ } else if (i.pause && !this.busy) { this.pause(); return; }
    if (this.mode === 'sea') this.sea(dt, i, draw); else if (this.mode === 'title') this.titleScene(dt, draw); else if (this.mode === 'harbour') { this.harbour.update(dt); this.audio.seaState(0.2, 0); this.audio.conduct(null, 1, 0, dt); if (draw) this.harbour.render(); } else { this.audio.conduct(null, 1, 0, dt); if (draw) this.stage.render(); }
  }
  titleScene(dt, draw) {
    const d = this.demo, w = d.world; w.player.steer = Math.sin(w.t * 0.1) * 0.12; w.step(dt); w.drain(); this.stage.look.yaw = w.player.heading; const L = d.light, p = w.player; const lx = L.x - p.x, lz = L.z - p.z, q = 250 / Math.hypot(lx, lz); L.x = p.x + lx * q; L.z = p.z + lz * q; this.stage.update(dt, d);
    const a = p.heading + 2.35 + Math.sin(w.t * 0.07) * 0.35, c = this.stage.cam, r = 32; c.position.set(p.x + Math.sin(a) * r, 8.5, p.z + Math.cos(a) * r); const rx = Math.cos(a) * -11, rz = Math.sin(a) * 11; c.lookAt(p.x + rx, 7.5, p.z + rz); this.audio.seaState(0.5, 4); this.audio.conduct(w, 1, 0, dt); if (draw) this.stage.render();
  }
  /** Eases the view round: no jerk when it starts, never faster than max. */
  swing(v, max, dt) { this.swingV = damp(this.swingV || 0, clamp(v, -max, max), 7, dt); return this.swingV * dt; }
  sea(dt, i, draw) {
    const v = this.voyage, w = v.world, p = w.player, S = this.settings; w.gentle = (S.easy ? 0.5 : 1) * (w.tutor ? 0.55 : 1);
    // looking
    const L = this.stage.look; this.idle = Math.abs(i.lx) + Math.abs(i.ly) > 0.0012 ? 0 : this.idle + dt; L.yaw += i.lx; L.pitch = clamp(L.pitch + i.ly * 0.6, -0.35, 0.4); if (i.lookPort || i.lookStar) { this.snapSide = i.lookPort ? 1 : -1; this.snapT = 2.6; this.idle = 9; }
    if (this.idle <= 1.5 || this.snapT > 0) this.swingV = 0;
    if (this.snapT > 0) { this.snapT -= dt; const want = p.heading + this.snapSide * 1.42; L.yaw += angDiff(L.yaw, want) * (1 - Math.exp(-6 * dt)); } else if (S.autolook && this.idle > 1.5) {
      let want = p.heading, rate = 1.7; const foes = (v.phase === 'choice' ? [] : w.live()).filter((s) => dist2d(s, p) < 135 && s.reveal > 0.02); if (w.claim) { want = Math.atan2(p.x - w.claim.ship.x, p.z - w.claim.ship.z) + 0.35; rate = 1.3; } else if (foes.length) { const score = (s) => dist2d(s, p) + (s === this.eyeOn ? -22 : 0) + (s.tell ? -14 : 0) + (s.state === 'crippled' && foes.length > 1 ? 40 : 0); const t = foes.sort((a, b) => score(a) - score(b))[0]; this.eyeOn = t; want = Math.atan2(t.x - p.x, t.z - p.z); rate = 2.6; } L.yaw += this.swing(angDiff(L.yaw, want) * rate, w.claim ? 1.5 : 2.3, dt); L.pitch = damp(L.pitch, 0, 1, dt);
    }
    const rel = angDiff(p.heading, L.yaw); if (Math.abs(Math.sin(rel)) > 0.12) { if (!w.claim) this.side = rel > 0 ? 1 : -1; } w.lookSide = this.side;
    // orders
    if (v.phase !== 'over') { p.steer = i.steer; if (i.full) w.setSail(true); if (i.half) w.setSail(false); if (i.brace) w.orderBrace(); if (i.fire) w.orderFire(this.side); if (i.fireUp && w.charge) w.releaseFire(); if (i.patch) w.patch(); } else p.steer = 0;
    this.tutor.update(dt); if (this.freeze > 0) this.freeze -= dt; const rate = (this.freeze > 0 ? 0.06 : 1) * this.tutor.slow; this.time = damp(this.time, rate, rate < this.time ? 40 : 9, dt); const gdt = dt * this.time;
    this.acc += gdt; let n = 0; while (this.acc >= STEP && n++ < 8) { this.acc -= STEP; v.step(STEP); for (const e of w.drain()) this.event(e); if (this.voyage !== v || this.mode !== 'sea') break; } if (n >= 8) this.acc = 0; this.profile.stats.time += gdt; if (this.voyage !== v) return;
    this.stage.update(gdt, v, i); this.hud.update(dt, this); const fight = v.phase === 'fight' ? 1 : 0; this.audio.seaState(clamp(0.5 + w.sea.height(p.x, p.z) / w.sea.maxAmp * 0.5, 0, 1), p.speed);
    this.audio.conduct(w, this.time, fight, dt); if (v.phase === 'over' && v.t > 3.2 && !v.done && this.mode === 'sea' && !this.busy) { this.mode = 'end'; this.unlock(); this.hud.show(false); this.menus.ending(w.ships.some((s) => s.def.boss && s.state === 'claimed') || v.bossClaimed); }
    if (draw) this.stage.render();
  }
  pan(x, z) { const p = this.voyage.world.player, y = this.stage.look.yaw, a = angDiff(y, Math.atan2(x - p.x, z - p.z)); return clamp(-Math.sin(a) * 0.85, -0.85, 0.85); }
  event(e) {
    const v = this.voyage, w = v.world, p = w.player, A = this.audio, H = this.hud, S = this.profile.stats, s = e.ship, mine = s === p; const at = s ? { pan: mine ? 0 : this.pan(s.x, s.z), near: mine ? 1 : clamp(1.15 - dist2d(s, p) / 130, 0.25, 1) } : e.x !== undefined ? { pan: this.pan(e.x, e.z), near: clamp(1.1 - Math.hypot(e.x - p.x, e.z - p.z) / 120, 0.2, 1) } : {};
    this.stage.event(e); this.tutor.event(e);
    switch (e.type) {
      case 'fire': A.play(e.big ? 'bigcannon' : 'cannon', { ...at, pan: mine ? this.pan(p.x + Math.cos(p.heading) * e.side * 9, p.z - Math.sin(p.heading) * e.side * 9) * 0.5 : at.pan, n: e.n, kind: s.kind }); if (mine) { S.fired += e.n; this.input.rumble(0.7, 180); } break;
      case 'note': A.play('key', { pan: this.pan(e.x, e.z), near: 1, note: KEYNOTES[e.key] }); break;
      case 'splash': A.play('splash', at); break;
      case 'hit': { if (e.soft) { A.play('wood', { ...at, near: 0.6 }); break; } A.play(mine && e.braced ? 'blocked' : e.zone === 'sails' ? 'rip' : e.zone === 'guns' ? 'clang' : 'wood', at); if (mine) this.input.rumble(e.braced ? 0.3 : 0.8, 160); else if (e.from === p) { S.hits++; if (!this.hitT || w.t - this.hitT > 0.5) this.freeze = e.big ? 0.09 : 0.045; this.hitT = w.t; } break; }
      case 'tell': A.play('tell', { ...at, kind: s.kind }); break;
      case 'brace': A.play('brace'); break; case 'bell': A.play('bell'); H.shout('', 'The fog bell rings. Their aim is gone', 1.8); break; case 'loaded': A.play('loaded', { pan: this.pan(p.x + Math.cos(p.heading) * e.side * 9, p.z - Math.sin(p.heading) * e.side * 9) * 0.7 }); break; case 'nofire': A.play('nofire'); break; case 'steam': A.play('charge'); break; case 'sail': A.play(e.full ? 'sailUp' : 'sailDown'); break;
      case 'sailsGone': A.play('crack', at); if (!mine && s.state === 'fight' && !s.def.boss) H.shout('', s.kind === 'kettle' ? 'Funnel down' : 'Sails gone', 1.6); break; case 'gunsGone': A.play('crack', at); if (!mine && s.state === 'fight') H.shout('', s.def.boss ? 'Keys silenced' : s.def.guns ? 'Guns silenced' : 'Ovens cold', 1.6); break;
      case 'crippled': A.play('claimed'); H.shout('', `${s.name} is helpless`, 2); break; case 'sunk': if (mine) this.save(); A.play('sink', at); if (!mine) { S.sunk++; A.play('fanfare', { delay: 0.7 }); H.shout('Sunk', '', 1.8); } else { A.play('lost', { delay: 0.6 }); this.audio.hush(true); } break;
      case 'ropes': A.play('rope'); break; case 'haul': A.play('plank', { n: e.got }); H.bumpT = 0.12; break; case 'scoop': A.play('plank', { n: w.holdTotal() }); H.bumpT = 0.12; break; case 'ropesCut': if (e.how === 'cut') { A.play('rope'); if (e.got) H.tip(`Ropes cut. You kept ${e.got} planks.`, 2.5); } break;
      case 'claimed': S.claimed++; A.play('fanfare'); this.profile.taught.claimed2 = 1; H.shout('Claimed', `${e.planks} planks${e.part && !this.profile.won.includes(e.part) ? ' and the ' + PARTS[e.part].name : ''}`, 2.6); if (s.def.boss) v.bossClaimed = true; break;
      case 'patch': A.play('patch'); mendHull(this.profile, e.hole, e.kinds); this.stage.view(p).setMends(this.profile.mends); this.stage.view(p).setPlanks(this.profile.hullPlanks); break; case 'nopatch': A.play('no'); if (e.why === 'busy') H.tip('Dill is still hammering. Wait a moment.', 1.6); break; case 'stun': A.play('steam', at); break; case 'clang': A.play('iron', at); break; case 'bounce': A.play('bounce', at); if (mine) { S.bounces++; H.shout('', 'Bounced!', 1); this.freeze = 0.08; } break; case 'gum': A.play('dough', at); break; case 'shutters': A.play('iron', at); break; case 'murk': A.play('bell', at); break; case 'toss': A.play('dough', at); break;
      case 'ram': A.play('crack'); A.play('bigcannon', { near: 0.4 }); H.shout('', 'Pinned!', 1.6); this.freeze = 0.08; this.input.rumble(1, 260); break; case 'bump': case 'crate': A.play('wood'); this.input.rumble(0.5, 140); break; case 'running': H.shout('', `The ${s.name} is running for it`, 2.2); break;
      case 'engage': { const n = e.ships; const f = n[0]; if (w.tutor) { break; } H.shout(f.def.boss ? 'Madame Largo' : e.captain ? (n.length > 1 ? 'Fine and Coarse' : f.name) : n.length > 1 ? (n[1].kind === f.kind ? (f.kind === 'comb' ? 'The Comb Brothers' : `Two ${f.name}s`) : `${f.name} and ${n[1].name}`) : f.name, f.def.sizeUp, 3.2); if (f.def.boss) this.audio.setTune('nocturne'); break; }
      case 'movement': A.setMovement(e.n); if (e.n > 1) { A.play('lid'); H.shout(e.n === 2 ? 'Second movement' : 'Last movement', e.n === 2 ? 'The lid is down. Half her keys are muffled, and she plays it backwards' : 'She plays with both hands', 3); } break;
      case 'choice': { const n = Math.floor((p.torn || 0) / 5); if (n) { p.torn -= n * 5; mendSails(this.profile, n); this.stage.view(p).setMends(this.profile.mends); } } if (this.profile.taught.fired) { this.profile.taught.done = 1; w.tutor = false; } this.save(); this.audio.setTune(v.water); break; case 'captainDown': A.play('unlock', { delay: 0.3 }); if (e.opened) { this.opened = e.opened; H.shout(WATERINFO[e.opened].name, 'is open. Get home to plan a course', 3.8); } else H.shout('Captain beaten', '', 2); this.save(); break; case 'bossDown': A.play('unlock'); this.save(); break; case 'water': this.audio.setTune(e.water); this.hud.fade.classList.add('on'); setTimeout(() => this.hud.fade.classList.remove('on'), 300); H.shout(WATERINFO[e.water].name, WATERINFO[e.water].line, 3); break;
      case 'escaped': if (e.was) H.tip('You left a helpless ship behind.', 3); break;
      case 'voyageOver': this.save(); if (e.how === 'home') { H.shout('Home', '', 1.4); this.toHarbour(v.result); } else { this.mode = 'end'; this.unlock(); this.hud.show(false); this.audio.hush(false); this.menus.lost(v.result); } break;
    }
  }
}
try { window.game = new Game(); } catch (e) {
  console.error(e); const d = document.createElement('div'); d.className = 'nogl'; d.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;text-align:center;padding:2em;background:#0a4a9f;color:#fff1cf;font:1.2rem/1.5 sans-serif';
  d.innerHTML = '<h1>Uproll can\'t draw the sea</h1><p>This computer\'s graphics (WebGL) didn\'t start. Update the graphics driver, restart, and try again.</p>'; document.body.append(d);
}
