// Lets the robot captain play the real game in a browser test.
import { autopilot } from './campaign.mjs'; import { human } from './bot.mjs';
window.AUTO = (skill = 0.7, greed = 3, goal = null, real = false) => { const st = { goal: goal ? new Proxy({}, { get: () => goal, set: () => true }) : undefined }; const g = window.game; g.input.poll = (dt) => { const v = g.voyage; if (g.mode === 'sea' && v && !v.done && v.phase !== 'over') autopilot(v, st, Math.max(dt, 1 / 60), { skill, greed, real }); return { steer: v ? v.world.player.steer : 0, lx: 0, ly: 0, menu: [] }; }; };

/** The same robot in a game with friends. It may only ask, as a person would, so its orders go through the menus' way in and never touch the fight. */
window.AUTOPARTY = (skill = 0.5, greed = 1) => { const g = window.game; let was = null, st = {}, see = null, ask = {}; g.input.poll = (dt) => {
  const rest = { steer: 0, lx: 0, ly: 0, menu: [] }, G = g.party?.game; if (!G || g.menus.cur) return rest; const v = G.match, w = v.world, p = w.players[G.mine]; if (p.state !== 'fight' || w.me !== p || v.done) return rest;
  if (was !== w) { was = w; st = {}; see = Object.create(w, Object.fromEntries(Object.entries({ setSail: (full) => { if ((p.sail > 0.6) !== full) ask[full ? 'full' : 'half'] = true; }, orderBrace: () => { ask.brace = true; }, orderFire: (side) => { ask.fire = true; g.side = side; ask.look = side; }, releaseFire: () => { ask.fireUp = true; }, patch: () => { ask.patch = true; } }).map(([k, value]) => [k, { value }]))); }
  ask = {}; const helm = p.steer; if (v.kind === 'fleet') autopilot(Object.create(v, { world: { value: see } }), st, dt, { skill, greed, real: true }); else { human(see, dt, st, { goal: 'sink', skill }); if (p.hull < p.maxHull - 2 && w.canPatch()) ask.patch = true; }
  const steer = p.steer; p.steer = helm; if (ask.look) g.stage.look.yaw = p.heading + ask.look * 1.42; return { ...rest, steer, ...ask }; }; };
