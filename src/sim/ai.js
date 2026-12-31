// How each rival sails and when it fires. Every volley has a one-second tell.
import { angDiff, dist2d, clamp, forward, portDir, DEG } from './util.js';
import { zoneOf, RANGE } from './data.js';
import { skirt } from './land.js';

export const TELL = 1.0;

function steerTo(s, heading, gain = 2.2) { s.steer = clamp(angDiff(s.heading, heading) * gain, -1, 1); }

/** Sail across the player's side at a set distance. */
function circle(w, s, D) {
  const p = w.player, d = dist2d(s, p), to = Math.atan2(p.x - s.x, p.z - s.z);
  if (!s.ai.tan) s.ai.tan = Math.abs(angDiff(s.heading, to + Math.PI / 2)) < Math.PI / 2 ? 1 : -1;
  // Two ships can chase each other's tails for ever. If no gun has borne for a while, go about.
  if (w.target(s, 1) || w.target(s, -1) || !s.ai.boreT) s.ai.boreT = w.t; else if (w.t - s.ai.boreT > 5) { s.ai.boreT = w.t; s.ai.tan = -s.ai.tan; }
  const close = clamp((d - D) / 26, -0.85, 1.25);
  s.ai.throttle *= 1 + clamp((d - D - 18) / 60, 0, 0.35); // hurries back into the fight
  steerTo(s, to + s.ai.tan * (Math.PI / 2 - close));
}
/** Hold a place on one side of the player, matching course. */
function station(w, s, side, D) {
  // They hold to the course you were on, so a hard turn leaves them out of place.
  const p = w.player, h = w.course ?? p.heading, pd = portDir(h), f = forward(h);
  const gx = p.x + pd.x * side * D + f.x * 4, gz = p.z + pd.z * side * D + f.z * 4;
  const dx = gx - s.x, dz = gz - s.z, d = Math.hypot(dx, dz);
  const k = clamp(d / 34, 0, 1);
  const near = p.heading + angDiff(p.heading, Math.atan2(dx, dz)) * k;
  steerTo(s, near); s.ai.throttle = clamp(0.35 + d / 30 + p.speed / 22, 0.4, 1.12);
}

/** Bear away if the next few seconds would bring the two hulls together. */
function shy(w, s) {
  const p = w.player, a = forward(s.heading), b = forward(p.heading), x = s.x - p.x, z = s.z - p.z, vx = a.x * s.speed - b.x * p.speed, vz = a.z * s.speed - b.z * p.speed;
  const room = (s.def.len + p.def.len) * 0.5 + 6, t = clamp(-(x * vx + z * vz) / (vx * vx + vz * vz + 0.01), 0, 4), mx = x + vx * t, mz = z + vz * t, miss = Math.hypot(mx, mz);
  if (miss >= room || Math.hypot(x, z) > 70) return;
  const k = 1 - miss / room, away = miss > 1.5 ? Math.atan2(mx, mz) : s.heading + Math.PI / 2; let turn = angDiff(s.heading, away);
  if (Math.abs(turn) > 2.6) turn = Math.sign(s.steer || 1) * 2.6;
  s.steer = clamp(s.steer * (1 - k) + clamp(turn * 2.2, -1, 1) * Math.min(1, k * 2.2), -1, 1);
  if (Math.abs(turn) > 1.2) s.ai.throttle *= 1 - 0.45 * k; else s.ai.throttle *= 1 + 0.25 * k;
}

function gunnery(w, s, dt) {
  const n = w.gunCount(s); if (!n || s.stun > 0) { s.tell = null; return; }
  if (s.tell) {
    s.tell.t -= dt;
    if (s.tell.t <= 0) {
      const side = s.tell.side; s.tell = null; w.fire(s, side); s.ai.shotT = w.t; s.reload[side] = s.def.reload * w.r.range(0.95, 1.15); s.reload[-side] = Math.max(s.reload[-side], 3.2);
      if (s.def.fog) s.flash = 1.9; s.ai.waited = 0; s.ai.shots = (s.ai.shots || 0) + 1;
      if (w.r() < (s.ai.weave ?? 0.45)) s.ai.tan = -(s.ai.tan || 1);
    }
    return;
  }
  // Rivals take turns, so there is always time to read one volley before the next.
  if (w.rivals().some((o) => o !== s && (o.tell || w.t - (o.ai.shotT ?? -9) < 1.4))) return;
  for (const side of [1, -1]) {
    if (s.reload[side] > 0 || w.target(s, side) !== w.player || dist2d(s, w.player) > RANGE * 0.86) continue;
    if (w.tutor && !(w.t - w.player.firedT > 4)) return; // Let a new player see their first shots land.
    // Wait for a roll it likes, but not forever.
    s.ai.waited = (s.ai.waited || 0) + dt;
    const ahead = side * (w.sea.roll(s, w.sea.t + TELL) + s.leanNow); const z = zoneOf(ahead);
    const likes = s.ai.likes || (s.ai.likes = s.kind === 'comb' ? ['sails', 'guns'] : s.kind === 'kettle' ? ['hull', 'guns'] : ['hull', 'sails', 'guns']);
    if (likes.includes(z) || s.ai.waited > 3.2) { s.tell = { side, t: TELL }; w.emit('tell', { ship: s, side }); return; }
  }
}

const minds = {
  snipe(w, s, dt) {
    // It bolts once the fight has gone on a while and nobody is troubling it.
    const left = s.def.flee ? Math.max(s.def.flee - s.age, 22 - (w.t - (s.hurtT ?? w.t - s.age))) : 99;
    if (s.def.flee && left < 0 && s.sails > s.maxSails * 0.3 && !w.tutor) {
      if (!s.ai.run) { s.ai.run = true; w.emit('running', { ship: s }); }
      steerTo(s, Math.atan2(s.x - w.player.x, s.z - w.player.z)); s.ai.throttle = 1.2;
    } else { s.ai.throttle = 1; if (s.captain) { s.ai.wob = Math.sin(s.age * 0.9); circle(w, s, s.def.dist); s.steer = clamp(s.steer + s.ai.wob * 0.7, -1, 1); } else circle(w, s, s.def.dist); }
    gunnery(w, s, dt);
  },
  kettle(w, s, dt) {
    circle(w, s, s.def.dist);
    if (s.captain) {
      // Mother Tannin slams her shutters. Shots at closed iron come back.
      s.shutT = (s.shutT ?? 7) - dt; if (s.shut > 0) { s.shut -= dt; if (s.shut <= 0) w.emit('shutters', { ship: s, open: true }); } else if (s.shutT <= 0 && s.stun <= 0 && !s.tell) { s.shut = 2.6; s.shutT = 10; w.emit('shutters', { ship: s, open: false }); }
      if (s.shut > 0) return;
    }
    gunnery(w, s, dt);
  },
  comb(w, s, dt) {
    const pals = w.rivals().filter((o) => o.kind === 'comb');
    if (pals.length > 1) { const i = pals.indexOf(s); if (s.ai.side === undefined) { const pd = portDir(w.player.heading); const m = (o) => (o.x - w.player.x) * pd.x + (o.z - w.player.z) * pd.z; s.ai.side = m(s) >= m(pals[1 - i]) ? 1 : -1; pals[1 - i].ai.side = -s.ai.side; } station(w, s, s.ai.side, s.def.dist); }
    else { s.ai.throttle = 1; circle(w, s, s.def.dist); }
    gunnery(w, s, dt);
  },
  hush(w, s, dt) {
    if (s.captain) { s.bellT = (s.bellT ?? 9) - dt; if (s.bellT <= 0) { s.bellT = 17; s.flash = 0.6; w.murk = 4.5; w.emit('murk', { ship: s }); } }
    circle(w, s, s.def.dist); gunnery(w, s, dt);
  },
  bakery(w, s, dt) {
    const p = w.player, d = dist2d(s, p);
    // It keeps its distance in a wide curve, so its side is always there to shoot at.
    circle(w, s, s.captain ? 46 : s.def.dist);
    s.ai.toss = (s.ai.toss ?? 4) - dt;
    if (s.ai.toss <= 0 && d < 100 && s.stun <= 0) {
      s.ai.toss = w.r.range(4.6, 6.4) + (s.captain ? 2.5 : 0) + (s.guns <= 0 ? 6 : 0); const f = forward(p.heading), pd = portDir(p.heading), T = 2.6;
      const n = s.captain ? 3 : 2;
      for (let i = 0; i < n; i++) w.crates.push({ sx: s.x, sz: s.z, x: p.x + f.x * p.speed * T + f.x * 6 + pd.x * (i - (n - 1) / 2) * 11 + w.r.range(-3, 3), z: p.z + f.z * p.speed * T + f.z * 6 + pd.z * (i - (n - 1) / 2) * 11 + w.r.range(-3, 3), t: -i * 0.15, spin: w.r() * 6 });
      w.emit('toss', { ship: s });
    }
    if (s.captain) gunnery(w, s, dt);
  },
  nocturne(w, s, dt) {
    const p = w.player; s.ai.weave = 0; s.ai.throttle = 1;
    circle(w, s, s.def.dist);
    const move = s.sails <= 0 ? (s.guns < s.maxGuns * 0.5 || s.hull < s.maxHull * 0.4 ? 3 : 2) : 1;
    if ((s.movement || 1) !== move) { s.movement = move; w.emit('movement', { ship: s, n: move }); if (s.scale) s.scale = null; s.rest = 3.2; }
    s.movement = move;
    const keys = liveKeys(s);
    s.rest = (s.rest ?? 5) - dt;
    if (!s.scale) {
      if (s.rest > 0 || !keys.length || dist2d(s, p) > 92) return;
      const beam = (k) => Math.abs(angDiff(s.heading + k * Math.PI / 2, Math.atan2(p.x - s.x, p.z - s.z)));
      const side = beam(1) < beam(-1) ? 1 : -1; if (beam(side) > 1.15) return;
      let order;
      if (move === 1) order = keys.map((k) => [k]); else if (move === 2) order = [...keys].reverse().map((k) => [k]);
      else { order = []; const q = [...keys]; while (q.length) { const a = q.shift(), b = q.pop(); order.push(b === undefined ? [a] : [a, b]); } order = order.concat(order.map((x) => x).reverse()); }
      s.scale = { side, order, i: 0, t: TELL, gap: move === 3 ? 0.42 : 4 / 10 * (move === 2 ? 1.25 : 1) }; w.emit('tell', { ship: s, side, boss: true }); s.tell = { side, t: TELL, boss: true };
      return;
    }
    const c = s.scale; c.t -= dt; if (s.tell) { s.tell.t -= dt; if (s.tell.t <= 0) s.tell = null; }
    if (c.t <= 0) {
      for (const k of c.order[c.i]) note(w, s, c.side, k);
      c.i++; c.t = c.gap; if (c.i >= c.order.length) { s.scale = null; s.rest = (move === 3 ? 4.2 : 5) + Math.max(0, s.gum); s.ai.tan = w.r() < 0.35 ? -(s.ai.tan || 1) : s.ai.tan; }
    }
  },
};
/** Which black keys still work. The lid muffles every second one. */
export function liveKeys(s) {
  const dead = [3, 8, 1, 6, 9, 4, 0, 7, 2, 5], n = Math.ceil(10 * s.guns / s.maxGuns - 0.001); const out = [];
  for (let i = 0; i < 10; i++) { if (dead.indexOf(i) < 10 - n) continue; if (s.sails <= 0 && i % 2 === 1 && n > 5) continue; out.push(i); }
  return out;
}
/** Key 0 is at the bow. Shots go straight out with only a little aim. */
function note(w, s, side, key) {
  const f = forward(s.heading), off = (4.5 - key) * 4.1, pd = portDir(s.heading), p = w.player;
  const sx = s.x + f.x * off + pd.x * side * 5.4, sz = s.z + f.z * off + pd.z * side * 5.4;
  const T0 = dist2d(s, p) / 54, pf = forward(p.heading);
  const want = Math.atan2(p.x + pf.x * p.speed * T0 * 0.5 - sx, p.z + pf.z * p.speed * T0 * 0.5 - sz), beam = s.heading + side * Math.PI / 2;
  const wild = s.wild > 0 ? w.r.range(-0.4, 0.4) : 0;
  const a = beam + clamp(angDiff(beam, want), -17 * DEG, 17 * DEG) + wild, R = 88;
  const zone = w.r() < 0.6 ? 'hull' : w.r() < 0.5 ? 'guns' : 'sails';
  w.balls.push({ lane: true, sx, sz, x: sx, z: sz, y: 5, sy: 5, ex: sx + Math.sin(a) * R, ez: sz + Math.cos(a) * R, t: 0, T: R / 54, zone, dmg: s.def.dmg, from: s, tgt: null, gun: key, side, elev: 0, arc: 2.5 });
  w.emit('note', { ship: s, side, key, x: sx, z: sz });
}

export function think(w, s, dt) {
  if (w.player.state !== 'fight') { s.steer = 0.2; s.tell = null; return; }
  if (s.ai.hold) { // out on the horizon, waiting to be chosen
    circle(w, s, 150); s.ai.throttle = 0.45; if (w.shore) skirt(w.shore, s, w.t); return;
  }
  s.ai.throttle = 1; minds[s.kind](w, s, dt); shy(w, s); if (w.shore) skirt(w.shore, s, w.t);
}
