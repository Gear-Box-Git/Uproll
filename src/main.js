// Ties it together: one loop, four places to be (title, sea, harbour, paused).
import * as THREE from 'three';
import { Stage, makeRenderer } from './view/stage.js'; import { Harbour } from './view/harbour.js'; import { Hud } from './ui/hud.js'; import { Menus } from './ui/menus.js'; import { Tutor } from './tutor.js'; import { Input } from './input.js'; import { Audio } from './audio/audio.js'; import { Friends, OVER } from './ui/friends.js';
import { Voyage } from './sim/voyage.js'; import { World } from './sim/world.js'; import { newProfile, mendHull, mendSails, bankCaptain, bankVoyage, newCrewCaptain } from './sim/profile.js'; import { WATERINFO, PARTS, OPEN, SEATS } from './sim/data.js'; import { angDiff, clamp, damp, dist2d } from './sim/util.js';
import * as store from './store.js';

const STEP = 1 / 60, KEYNOTES = [60, 62, 63, 65, 67, 68, 71, 72, 74, 75];
class Game {
  constructor() {
    this.version = '1.4.0'; this.settings = store.loadSettings(); this.hasSave = store.hasSave(); this.solo = store.loadProfile(); this.hasCrew = store.hasCrew(); this.crew = this.hasCrew ? store.loadCrew() : newCrewCaptain(this.solo); this.aboard = false; this.canvas = document.getElementById('view'); const ui = document.getElementById('ui');
    this.r = makeRenderer(this.canvas, this.settings.quality); this.stage = new Stage(this.r, this.settings); this.input = new Input(this.canvas, this.settings); this.audio = new Audio(this.settings); this.hud = new Hud(ui); this.menus = new Menus(ui, this); this.tutor = new Tutor(this); this.friends = new Friends(this); this.party = null; this.scale = 1; this.slowAvg = 0; this.acc = 0; this.side = 1; this.time = 1; this.freeze = 0;
    this.input.onunlock = () => { if (this.mode === 'sea') this.pause(); }; this.input.onblur = () => { if (this.mode === 'sea') this.pause(); };
    addEventListener('resize', () => this.resize()); addEventListener('beforeunload', () => this.party?.leave());
    // The graphics card can drop the picture (driver update, sleep). Wait it out; three.js rebuilds everything when it returns.
    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lostGl = true; this.pause(); }); this.canvas.addEventListener('webglcontextrestored', () => { this.lostGl = false; this.resize(); });
    window.uproll?.onFull?.((v) => { if (this.settings.full === v) return; this.settings.full = this.isFull = v; store.saveSettings(this.settings); const b = this.menus.cur?.querySelector('[data-a=full] b'); if (b) b.textContent = v ? 'On' : 'Off'; });
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => this.audio.start()); this.resize(); this.applySettings(); this.toTitle(); this.last = performance.now(); if (!window.__manual) requestAnimationFrame((t) => this.frame(t));
    // Friends are waiting on us even when this window is hidden and no frames are drawn.
    setInterval(() => { const t = performance.now(); if (!this.party || window.__manual || t - this.last < 150) return; const dt = Math.min(0.25, (t - this.last) / 1000); this.last = t; try { this.tick(dt, false); } catch (e) { console.error(e); } }, 50);
  }
  get world() { return this.voyage?.world; }
  /** The captain being played: your own, or while the campaign with friends is under way, the one who sails with them. */
  get profile() { return this.aboard ? this.crew : this.solo; }
  set profile(p) { if (this.aboard) this.crew = p; else this.solo = p; }
  resize() { const w = innerWidth, h = innerHeight; const cap = { low: 1, medium: 1.25, high: 2 }[this.settings.quality]; this.stage.resize(w, h, Math.min(devicePixelRatio || 1, cap) * this.scale); this.harbour?.resize(w, h); }
  applySettings() { this.audio.s = this.settings; this.input.s = this.settings; this.stage.opts = this.settings; this.stage.setQuality(); this.audio.volumes(); store.saveSettings(this.settings); this.resize(); if (this.isFull !== this.settings.full) { this.isFull = this.settings.full; window.uproll?.full?.(this.isFull); } }
  save() { if (this.aboard) { this.hasCrew = true; store.saveCrew(this.crew); } else { this.hasSave = true; store.saveProfile(this.solo); } }
  /** One change of place at a time. A second click during the fade is ignored. */
  fade(fn) { if (this.busy) return; this.hud.fade.classList.add('on'); this.busy = true; const go = () => { this.busy = false; this.hud.fade.classList.remove('on'); fn(); }; if (window.__manual) go(); else setTimeout(go, 360); }

  // ---- places
  /** behind: only the sea and the ship, for a menu that is about to open. */
  toTitle(behind = false) { this.aboard = false; this.unlock(); this.mode = 'title'; const w = new World('nursery', 5); w.player.sail = 1; w.setSail(true); this.demo = { world: w, light: { x: -150, z: 190, rise: 1 }, leg: 0, water: 'nursery', phase: 'out' }; this.voyage = null; this.stage.setWorld(w, this.profile); this.stage.dusk = 0; this.hud.show(false); if (!behind) this.menus.title(); this.audio.setTune('harbour'); this.audio.hush(false); }
  newGame() { if (this.busy) return; this.opened = null; this.profile = newProfile(); this.save(); this.fade(() => this.sail('nursery', true)); }
  continue() { const p = this.profile; if (p.voyage) this.fade(() => this.embark(new Voyage(p, p.voyage.route, { resume: p.voyage }))); else if (!p.taught.done && !p.stats.voyages) this.sail('nursery'); else this.toHarbour(); }
  sail(water, now) { const go = () => this.embark(new Voyage(this.profile, water)); now ? go() : this.fade(go); }
  embark(v) { this.voyage = v; this.mode = 'sea'; this.menus.close(); this.tutor = new Tutor(this); this.stage.setWorld(v.world, this.profile); this.hud.show(true); this.audio.setTune(v.water); this.audio.hush(false); this.side = 1; this.idle = 9; this.acc = this.freeze = this.snapT = 0; this.time = 1; this.hitT = this.eyeOn = null; this.input.clear(); this.lock(); this.pulse = null; this.hud.bigT = this.hud.sayT = 0; const I = v.open ? OPEN : WATERINFO[v.water]; this.hud.shout(I.name, I.line, 3.4); this.save(); if (v.phase === 'choice') for (const e of v.world.drain()) this.event(e); }
  toHarbour(result = null) {
    if (this.party) { this.partyPort(result); return; } this.unlock(); this.fade(() => this.dock(result));
  }
  dock(result) {
    const P = this.party, lead = !P || P.host; this.menus.hurry = 0; this.mode = 'harbour'; this.voyage = null; this.harbour ??= new Harbour(this.r, this.settings); this.harbour.resize(innerWidth, innerHeight); this.harbour.enter(this.profile, P ? SEATS[P.self.colour] : null); this.hud.show(false); this.audio.setTune('harbour'); this.audio.hush(false); this.audio.play('gull'); let note = ''; if (result?.how === 'home') { note = result.planks ? `<b>${result.planks} planks home.</b>` : 'Home with an empty hold.'; for (const k of result.newParts || []) note += ` <b>${PARTS[k].name}</b> won. ${PARTS[k].does}`; if (result.newParts?.length) this.audio.play('unlock'); else if (result.planks) this.audio.play('claimed'); } if (this.opened) { note += ` <b>${WATERINFO[this.opened].name}</b> is open${lead ? ', and your course is set for it' : ''}.`; this.profile.water = this.opened; this.opened = null; } this.save(); this.menus.harbour(note); this.partyTell();
  }
  pause() { if (this.mode !== 'sea' || this.busy) return; if (this.party) { if (!this.menus.cur) { this.unlock(); this.input.clear(); this.friends.pause(); } return; } this.mode = 'paused'; if (this.world.charge) this.world.charge = null; this.unlock(); this.input.clear(); this.audio.hush(true); this.menus.pause(); }
  resume() { this.mode = 'sea'; this.menus.close(); this.audio.hush(false); this.audio.play('ok'); this.lock(); const w = this.world; this.input.clear(); if (w?.charge) w.charge = null; }
  leave() { if (this.busy) return; const v = this.voyage; if (v?.world.player.state === 'sunk') v.finish('lost'); this.save(); this.fade(() => this.toTitle()); }
  lock() { this.input.active = true; this.canvas.style.cursor = 'none'; document.body.style.cursor = 'none'; if (this.settings.mouse !== false && !window.__manual) this.input.lock(); }
  unlock() { this.input.active = false; document.body.style.cursor = this.canvas.style.cursor = ''; if (document.pointerLockElement) document.exitPointerLock(); }
  afterBoss() { if (this.party) { this.partyPort(this.landed); return; } const v = this.voyage; this.menus.close(); this.mode = 'sea'; v.finish('home'); }

  // ---- loop
  frame(t) {
    requestAnimationFrame((x) => this.frame(x)); const dt = clamp((t - this.last) / 1000, 0, 0.1); this.last = t;
    // One bad frame must not stop the game. If they keep coming, go back to the title; the voyage is saved.
    try { this.tick(dt); this.perf(dt); this.bad = 0; } catch (e) { this.bad = (this.bad || 0) + 1; if (this.bad < 4) console.error(e); if (this.bad === 60) { this.busy = false; this.party?.leave(); this.toTitle(); } }
  }
  /** Quietly lowers the picture's resolution if the computer can't keep up. */
  perf(dt) { if (document.hidden) return; this.slowAvg += (dt - this.slowAvg) * 0.03; this.perfT = (this.perfT || 0) + dt; if (this.perfT < 2.5) return; this.perfT = 0; if (this.slowAvg > 1 / 47 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale * 0.86); this.resize(); } else if (this.slowAvg < 1 / 57 && this.scale < 1) { this.scale = Math.min(1, this.scale * 1.06); this.resize(); } }
  tick(dt, draw = true) {
    const i = this.input.poll(dt); if (this.party) { if (this.party.playing && this.mode === 'sea') { this.partyTick(dt, i, draw); return; } this.party.pump(); } if (this.mode !== 'sea') { if (this.busy) i.menu = []; else this.menus.nav(i.start && this.mode === 'paused' ? ['back'] : i.menu, dt); if (this.mode === 'sea') return; /* the press that closed a menu is not an order */ } else if (i.pause && !this.busy) { this.pause(); return; }
    if (this.mode === 'sea') this.sea(dt, i, draw); else if (this.mode === 'title') this.titleScene(dt, draw); else if (this.mode === 'harbour') { this.harbour.update(dt); this.audio.seaState(0.2, 0); this.audio.conduct(null, 1, 0, dt); if (draw) this.harbour.render(); } else { this.audio.conduct(null, 1, 0, dt); if (draw) this.stage.render(); }
  }
  titleScene(dt, draw) {
    const d = this.demo, w = d.world; w.player.steer = Math.sin(w.t * 0.1) * 0.12; w.step(dt); w.drain(); this.stage.look.yaw = w.player.heading; const L = d.light, p = w.player; const lx = L.x - p.x, lz = L.z - p.z, q = 250 / Math.hypot(lx, lz); L.x = p.x + lx * q; L.z = p.z + lz * q; this.stage.update(dt, d);
    const a = p.heading + 2.35 + Math.sin(w.t * 0.07) * 0.35, c = this.stage.cam, r = 32; c.position.set(p.x + Math.sin(a) * r, 8.5, p.z + Math.cos(a) * r); const rx = Math.cos(a) * -11, rz = Math.sin(a) * 11; c.lookAt(p.x + rx, 7.5, p.z + rz); this.audio.seaState(0.5, 4); this.audio.conduct(w, 1, 0, dt); if (draw) this.stage.render();
  }
  /** Eases the view round: no jerk when it starts, never faster than max. */
  swing(v, max, dt) { this.swingV = damp(this.swingV || 0, clamp(v, -max, max), 7, dt); return this.swingV * dt; }
  /** Turn the view, by hand or towards the nearest rival, and pick the side whose guns are in use. */
  lookAbout(dt, i) {
    const v = this.voyage, w = v.world, p = w.player, S = this.settings;
    const L = this.stage.look; this.idle = Math.abs(i.lx) + Math.abs(i.ly) > 0.0012 ? 0 : this.idle + dt; L.yaw += i.lx; L.pitch = clamp(L.pitch + i.ly * 0.6, -0.35, 0.4); if (i.lookPort || i.lookStar) { this.snapSide = i.lookPort ? 1 : -1; this.snapT = 2.6; this.idle = 9; }
    if (this.idle <= 1.5 || this.snapT > 0) this.swingV = 0;
    if (this.snapT > 0) { this.snapT -= dt; const want = p.heading + this.snapSide * 1.42; L.yaw += angDiff(L.yaw, want) * (1 - Math.exp(-6 * dt)); } else if (S.autolook && this.idle > 1.5) {
      let want = p.heading, rate = 1.7; const foes = (v.phase === 'choice' ? [] : w.live()).filter((s) => dist2d(s, p) < 135 && s.reveal > 0.02); if (w.claim) { want = Math.atan2(p.x - w.claim.ship.x, p.z - w.claim.ship.z) + 0.35; rate = 1.3; } else if (foes.length) { const score = (s) => dist2d(s, p) + (s === this.eyeOn ? -22 : 0) + (s.tell ? -14 : 0) + (s.state === 'crippled' && foes.length > 1 ? 40 : 0); const t = foes.sort((a, b) => score(a) - score(b))[0]; this.eyeOn = t; want = Math.atan2(t.x - p.x, t.z - p.z); rate = 2.6; } L.yaw += this.swing(angDiff(L.yaw, want) * rate, w.claim ? 1.5 : 2.3, dt); L.pitch = damp(L.pitch, 0, 1, dt);
    }
    const rel = angDiff(p.heading, L.yaw); if (Math.abs(Math.sin(rel)) > 0.12) { if (!w.claim) this.side = rel > 0 ? 1 : -1; } w.lookSide = this.side;
  }
  sea(dt, i, draw) {
    const v = this.voyage, w = v.world, p = w.player, S = this.settings; w.gentle = (S.easy ? 0.5 : 1) * (w.tutor ? 0.55 : 1); this.lookAbout(dt, i);
    // orders
    if (v.phase !== 'over') { p.steer = i.steer; if (i.full) w.setSail(true); if (i.half) w.setSail(false); if (i.brace) w.orderBrace(); if (i.fire) w.orderFire(this.side); if (i.fireUp && w.charge) w.releaseFire(); if (i.patch) w.patch(); } else p.steer = 0;
    this.tutor.update(dt); if (this.freeze > 0) this.freeze -= dt; const rate = (this.freeze > 0 ? 0.06 : 1) * this.tutor.slow; this.time = damp(this.time, rate, rate < this.time ? 40 : 9, dt); const gdt = dt * this.time;
    this.acc += gdt; let n = 0; while (this.acc >= STEP && n++ < 8) { this.acc -= STEP; v.step(STEP); for (const e of w.drain()) this.event(e); if (this.voyage !== v || this.mode !== 'sea') break; } if (n >= 8) this.acc = 0; this.profile.stats.time += gdt; if (this.voyage !== v) return;
    this.stage.update(gdt, v, i); this.hud.update(dt, this); const fight = v.phase === 'fight' ? 1 : 0; this.audio.seaState(clamp(0.5 + w.sea.height(p.x, p.z) / w.sea.maxAmp * 0.5, 0, 1), p.speed);
    this.audio.conduct(w, this.time, fight, dt); if (v.phase === 'over' && v.t > 3.2 && !v.done && this.mode === 'sea' && !this.busy) { this.mode = 'end'; this.unlock(); this.hud.show(false); this.menus.ending(w.ships.some((s) => s.def.boss && s.state === 'claimed') || v.bossClaimed); }
    if (draw) this.stage.render();
  }
  // ---- playing with friends. The party steps the fight; we only look, listen and pass on orders.
  partyStart() {
    const G = this.party.game, fleet = G.plan.kind === 'fleet'; for (const c of G.crew) { const { sail, flag } = SEATS[c.colour]; Object.assign(c, { hullPlanks: (fleet ? c.ship : c.look).hullPlanks, mends: fleet ? c.ship.mends : { hull: [], sails: 0 }, sail, flag }); }
    this.aboard = fleet; if (fleet) this.profile.unlocked = Math.max(this.profile.unlocked, G.plan.opened); // friends share their charts
    this.hud.fade.classList.add('on'); setTimeout(() => this.hud.fade.classList.remove('on'), 320); this.friends.hangUp(); this.voyage = G.match; this.mode = 'sea'; this.menus.close(); this.tutor = new Tutor(this); this.hud.show(true); this.partyScene(); this.idle = 9; this.time = 1; this.hitT = this.eyeOn = null; this.input.clear(); this.lock(); this.hud.bigT = this.hud.sayT = 0;
    const I = G.plan.water === 'open' ? OPEN : WATERINFO[G.plan.water]; this.hud.shout(I.name, G.plan.kind === 'fleet' ? (G.mine ? `Follow ${G.crew[0].name}. They choose when to go home` : 'You lead. Your friends follow where you sail') : `First to ${G.plan.goal} wins`, 4);
    if (fleet && !this.profile.taught.done) return; // the lessons will say all this, one thing at a time
    const k = (a) => `<kbd>${this.input.label(a)}</kbd>`; this.hud.tip(`${G.plan.kind === 'fleet' ? (G.mine ? `Follow ${G.crew[0].name}. ` : 'You lead the way. ') : ''}Fire ${k('fire')}, brace ${k('brace')}, full sail ${k('full')}, half sail ${k('half')}, patch a hole ${k('patch')}`, 9);
  }
  /** A new round is a new sea. */
  partyScene() { const G = this.party.game, w = G.match.world; this.stage.setWorld(w, this.profile, G.crew); this.audio.setTune(G.match.water); this.audio.hush(false); this.side = 1; this.swingV = 0; }
  partySwap() { this.voyage = this.party.game.match; this.stage.world = this.voyage.world; }
  partyResume() { this.menus.close(); this.lock(); this.input.clear(); }
  partyTick(dt, i, draw) {
    if (this.menus.cur) { this.menus.nav(i.start && this.menus.page === 'pause' ? ['back'] : i.menu, dt); if (!this.party?.playing) return; i = { ...i, steer: 0, lx: 0, ly: 0, full: false, half: false, fire: false, fireUp: false, brace: false, patch: false, lookPort: false, lookStar: false }; } else if (i.pause) { this.pause(); i.fire = i.brace = false; }
    const P = this.party, G = P.game; if (this.stage.world !== this.voyage.world) this.partyScene(); this.lookAbout(dt, i); if (G.plan.kind === 'fleet') { if (this.world.player === P.own && !this.menus.cur) this.tutor.update(dt); else this.pulse = null; } P.advance(dt, { steer: i.steer, side: this.side, full: i.full, half: i.half, brace: i.brace, fire: i.fire, fireUp: i.fireUp, patch: i.patch });
    if (this.party !== P || P.game !== G) return; const v = this.voyage = G.match; if (this.stage.world !== v.world) this.partyScene(); const w = v.world, p = w.player; if (G.plan.kind === 'battle') this.beware(w, dt);
    this.stage.update(dt, v, i); this.hud.update(dt, this); this.friends.draw(this.hud, this.stage); this.audio.seaState(clamp(0.5 + w.sea.height(p.x, p.z) / w.sea.maxAmp * 0.5, 0, 1), p.speed); this.audio.conduct(w, 1, v.phase === 'fight' ? 1 : 0, dt); if (draw) this.stage.render();
  }
  /** People give no warning before they fire, so warn while a loaded broadside is pointing at us. */
  beware(w) { this.danger = w.player.state !== 'fight' ? [] : w.players.filter((s) => s !== w.player && s.state === 'fight' && s.brace <= 0 && w.as(s, () => [1, -1].some((k) => s.reload[k] <= 0 && w.target(s, k) === w.me))); }
  partyEvents(list) {
    const G = this.party?.game; if (!G) return; this.voyage = G.match; const w = G.match.world, H = this.hud, A = this.audio, own = this.party.own, name = (s) => G.crew[s.crew.seat].name, duel = G.plan.kind === 'battle';
    for (const e of list) {
      const s = e.ship, mine = s === own;
      switch (e.type) {
        // someone else's crew at work: nothing to hear from here
        case 'loaded': case 'nofire': case 'nopatch': case 'steam': case 'sail': case 'brace': case 'ropes': case 'ropesCut': case 'haul': case 'scoop': case 'patch': case 'bump': case 'crate': if (e.by !== own) { if (e.type === 'patch' || e.type === 'crate') this.stage.event(e); continue; } break;
        case 'ram': if (e.by !== own) { if (mine) { H.shout('', `Pinned by ${name(e.by)}!`, 1.6); A.play('crack'); this.input.rumble(1, 260); } continue; } break;
        case 'bell': if (e.by !== own) { A.play('bell'); if (own.wild > 0) H.shout('', 'Their fog bell rings. Your aim is gone', 1.8); continue; } break;
        case 'gum': if (mine) H.shout('', 'Dough in the guns!', 1.4); break;
        case 'round': if (e.n > 1) H.shout(`Round ${e.n}`, '', 2.4); continue;
        case 'storm': H.shout('A storm is up', 'Every hull is leaking. Finish it', 3.2); A.play('steam'); continue;
        case 'rescued': this.stage.event(e); H.tip(mine ? 'Your friends fished you out. She will hold together, just about.' : `${name(s)} is back afloat.`, 4); continue;
        case 'left': H.tip(`${name(s)} has left.`, 3.5); continue;
        case 'sunk': if (!s.crew) break; if (!duel && mine) this.save(); this.stage.event(e); A.play('sink'); if (mine) { A.play('lost', { delay: 0.6 }); H.shout('You’re sunk', '', 2.4); } else { if (duel) A.play('fanfare', { delay: 0.7 }); H.shout('', `${name(s)} is sunk`, 2.2); } continue;
        case 'roundWon': H.shout(e.ship === own ? 'Your round' : e.ship ? `${name(e.ship)} takes it` : 'Nobody’s round', '', 3.4); A.play(e.ship === own ? 'claimed' : 'wood'); if (e.ship) this.stage.view(e.ship).cheer(); continue;
        case 'battleOver': { const won = e.seat === G.mine; this.unlock(); this.input.clear(); A.play(won ? 'fanfare' : 'claimed'); this.friends.result(won ? 'The sea is yours' : e.seat === null ? 'A draw' : `${G.crew[e.seat].name} wins`, this.friends.scores(G)); continue; }
        case 'captainDown': { A.play('unlock', { delay: 0.3 }); const o = bankCaptain(this.profile, e.kind, G.match.open ? null : G.match.water); if (o) { this.opened = o; H.shout(WATERINFO[o].name, 'is open. Get home to plan a course', 3.8); } else H.shout('Captain beaten', '', 2); this.save(); continue; }
        case 'bossDown': A.play('unlock'); this.profile.boss++; this.profile.beaten.nocturne = (this.profile.beaten.nocturne || 0) + 1; this.save(); H.shout('Madame Largo is beaten', 'Turning for home', 5); continue;
        case 'choice': A.setTune(G.match.water); if (G.mine) H.tip(`${G.crew[0].name} chooses: home, or the next ship.`, 5); break;
        case 'voyageOver': this.partyHome(G); continue;
      }
      this.event(e);
    }
    // The last choice is kept on every computer, so any of us can host and carry on from it.
    const kept = G.match.profile?.voyage; if (!duel && !G.match.done && kept !== G.kept) { G.kept = kept; this.profile.voyage = kept; this.save(); }
  }
  /** A voyage of the campaign is over. Write it into our own captain's log, then on to the harbour. */
  partyHome(G) {
    const m = G.match, r = this.landed = m.result, p = this.profile; r.newParts = bankVoyage(p, r, m.world.players[G.mine]); this.save(); this.input.clear();
    if (r.how === 'home' && !m.bossDown) { this.hud.shout('Home', '', 1.4); this.partyPort(r); return; }
    this.mode = 'end'; this.unlock(); this.hud.show(false); this.audio.hush(false); if (r.how === 'home') this.menus.ending(m.bossClaimed, true); else this.menus.lost(r);
  }
  /** Into the harbour between voyages. Everyone builds on their own ship, and the host plans the course. */
  partyPort(result = null) {
    if (this.docking) return; this.docking = true; this.unlock(); this.input.clear();
    const dock = () => { this.docking = false; const P = this.party; if (!P || P.closed || (P.playing && !P.game.match.done)) return; this.danger = []; this.aboard = true; this.friends.hangUp(); this.dock(result); };
    const go = () => { if (this.busy) setTimeout(go, 100); else this.fade(dock); }; go();
  }
  /** Keep friends up to date: what our ship looks like, and if we host, what the chart says. */
  partyTell() { const P = this.party, p = this.profile; if (!P || P.closed) return; P.setShip(this.friends.ship()); if (P.host) P.setPlan({ kind: 'fleet', port: true, water: p.water, opened: p.unlocked, boss: p.boss > 0, tide: p.tide }); }
  /** Host: set sail together, or carry on from the last choice. */
  partySail() { const P = this.party, p = this.crew, v = p.voyage; P.setPlan({ water: v ? v.route : p.water, opened: p.unlocked, boss: p.boss > 0, tide: p.tide }); return P.start({ beaten: p.beaten, resume: v, easy: this.settings.easy, learn: !p.taught.done && !v }); }
  /** Someone came, went or changed something, or the host moved us on. */
  partyNews() {
    const P = this.party, F = this.friends; if (!P || P.closed || P.playing) return; const page = this.menus.page;
    if (P.plan.kind === 'fleet' && P.plan.port) { if (this.mode === 'title' && !P.host) this.partyPort(); else if (page === 'harbour') this.menus.refresh(); }
    else if (this.mode === 'harbour' || this.mode === 'end') { if (!P.host) { this.toTitle(true); F.room(0, 'Back to the menu for a moment.'); } }
    else if (page === 'room') F.room(this.menus.sel?.dataset.a); else if (page === 'waiting') F.room();
  }
  /** Back in the room, between games. */
  partyEnd(why, G) { if (why === 'done') return; const kept = G.plan.kind === 'fleet' && this.profile.voyage; this.danger = []; this.party && this.friends.draw(this.hud, this.stage); const lines = G.match.done ? '' : 'The host called everyone in.' + (kept ? ' Your last choice is saved.' : ''); this.hud.show(false); this.toTitle(true); this.friends.room(this.party.host ? 'go' : 0, lines || 'Ready for another?'); }
  partyOver(why, G) {
    this.friends.hangUp(); let note = OVER[why] ?? OVER.lost; if (why === 'version') note = `Your friend has version ${this.party.hostVersion || 'something else'} of Uproll and you have ${this.version}. You both need the same one.`;
    if (G && G.plan.kind === 'fleet' && !G.match.done && why !== 'left' && this.profile.voyage) note += ' Your last choice is saved. Host a game to carry on from it.';
    this.danger = []; this.friends.draw(this.hud, this.stage); this.party = null; this.friends.draw(this.hud, this.stage); this.toTitle(); if (note) this.friends.open(0, note);
  }

  pan(x, z) { const p = this.voyage.world.player, y = this.stage.look.yaw, a = angDiff(y, Math.atan2(x - p.x, z - p.z)); return clamp(-Math.sin(a) * 0.85, -0.85, 0.85); }
  event(e) {
    const v = this.voyage, w = v.world, p = w.player, A = this.audio, H = this.hud, S = this.party && !this.aboard ? {} : this.profile.stats, s = e.ship, mine = s === p; const at = s ? { pan: mine ? 0 : this.pan(s.x, s.z), near: mine ? 1 : clamp(1.15 - dist2d(s, p) / 130, 0.25, 1) } : e.x !== undefined ? { pan: this.pan(e.x, e.z), near: clamp(1.1 - Math.hypot(e.x - p.x, e.z - p.z) / 120, 0.2, 1) } : {};
    this.stage.event(e); if (!this.party || this.aboard) this.tutor.event(e);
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
      case 'claimed': S.claimed++; A.play('fanfare'); if (!this.party) this.profile.taught.claimed2 = 1; H.shout('Claimed', `${e.planks} planks${e.part && !this.profile.won.includes(e.part) ? ' and the ' + PARTS[e.part].name : ''}`, 2.6); if (s.def.boss) v.bossClaimed = true; break;
      case 'patch': A.play('patch'); if (this.party?.game.plan.kind === 'battle') break; mendHull(this.profile, e.hole, e.kinds); this.stage.view(p).setMends(this.profile.mends); this.stage.view(p).setPlanks(this.profile.hullPlanks); break; case 'nopatch': A.play('no'); if (e.why === 'busy') H.tip('Dill is still hammering. Wait a moment.', 1.6); break; case 'stun': A.play('steam', at); break; case 'clang': A.play('iron', at); break; case 'bounce': A.play('bounce', at); if (mine) { S.bounces++; H.shout('', 'Bounced!', 1); this.freeze = 0.08; } break; case 'gum': A.play('dough', at); break; case 'shutters': A.play('iron', at); break; case 'murk': A.play('bell', at); break; case 'toss': A.play('dough', at); break;
      case 'ram': A.play('crack'); A.play('bigcannon', { near: 0.4 }); H.shout('', 'Pinned!', 1.6); this.freeze = 0.08; this.input.rumble(1, 260); break; case 'bump': case 'crate': A.play('wood'); this.input.rumble(0.5, 140); break; case 'running': H.shout('', `The ${s.name} is running for it`, 2.2); break;
      case 'engage': { const n = e.ships; const f = n[0]; if (w.tutor) { break; } H.shout(f.def.boss ? 'Madame Largo' : e.captain ? (n.length > 1 ? 'Fine and Coarse' : f.name) : n.length > 1 ? (n[1].kind === f.kind ? (f.kind === 'comb' ? 'The Comb Brothers' : `Two ${f.name}s`) : `${f.name} and ${n[1].name}`) : f.name, f.def.sizeUp, 3.2); if (f.def.boss) this.audio.setTune('nocturne'); break; }
      case 'movement': A.setMovement(e.n); if (e.n > 1) { A.play('lid'); H.shout(e.n === 2 ? 'Second movement' : 'Last movement', e.n === 2 ? 'The lid is down. Half her keys are muffled, and she plays it backwards' : 'She plays with both hands', 3); } break;
      case 'choice': { const n = Math.floor((p.torn || 0) / 5); if (n) { p.torn -= n * 5; mendSails(this.profile, n); this.stage.view(p).setMends(this.profile.mends); } } if (this.profile.taught.fired) { this.profile.taught.done = 1; if (!this.party) w.tutor = false; } this.save(); this.audio.setTune(v.water); break; case 'captainDown': A.play('unlock', { delay: 0.3 }); if (e.opened) { this.opened = e.opened; H.shout(WATERINFO[e.opened].name, 'is open. Get home to plan a course', 3.8); } else H.shout('Captain beaten', '', 2); this.save(); break; case 'bossDown': A.play('unlock'); this.save(); break; case 'water': this.audio.setTune(e.water); this.hud.fade.classList.add('on'); setTimeout(() => this.hud.fade.classList.remove('on'), 300); H.shout(WATERINFO[e.water].name, WATERINFO[e.water].line, 3); break;
      case 'escaped': if (e.was) H.tip('You left a helpless ship behind.', 3); break;
      case 'voyageOver': this.save(); if (e.how === 'home') { H.shout('Home', '', 1.4); this.toHarbour(v.result); } else { this.mode = 'end'; this.unlock(); this.hud.show(false); this.audio.hush(false); this.menus.lost(v.result); } break;
    }
  }
}
try { window.game = new Game(); } catch (e) {
  console.error(e); const d = document.createElement('div'); d.className = 'nogl'; d.style.cssText = 'position:fixed;inset:0;display:grid;place-content:center;text-align:center;padding:2em;background:#0a4a9f;color:#fff1cf;font:1.2rem/1.5 sans-serif';
  d.innerHTML = '<h1>Uproll can\'t draw the sea</h1><p>This computer\'s graphics (WebGL) didn\'t start. Update the graphics driver, restart, and try again.</p>'; document.body.append(d);
}
