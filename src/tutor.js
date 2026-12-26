// Teaches by watching what the player does. Each lesson shows once and leaves
// as soon as the player has done it.
import { dist2d } from './sim/util.js';
export class Tutor {
  constructor(game) { this.g = game; this.t = 0; this.cur = null; this.slow = 1; this.steered = 0; this.shots = 0; this.sawTell = 0; }
  get T() { return this.g.profile.taught; }
  k(a) { return `<kbd>${this.g.input.label(a)}</kbd>`; }
  done(id) { this.T[id] = 1; this.g.hud.untip(id); if (this.cur === id) this.cur = null; }
  show(id, html, t = 9) { if (this.cur !== id) { this.cur = id; this.g.hud.tip(html, t, id); this.shown = this.t; } }
  event(e) {
    const g = this.g, p = g.voyage?.world.player, T = this.T; if (!p) return;
    if (e.type === 'fire' && e.ship === p) { this.shots++; T.fired = 1; this.done('fire'); if (this.shots === 1 && !T.done) { const z = { sails: 'High. That hits <i>sails</i>', guns: 'Level. That hits <i>guns</i>', hull: 'Low. That hits the <i>hull</i>' }[e.zone]; g.hud.tip(z + '.', 3.5, 'z'); } }
    if (e.type === 'brace') { T.brace = 1; this.done('brace'); } if (e.type === 'ropes') this.done('along'); if (e.type === 'choice' && !T.choice) { this.cur = 'choice'; g.hud.tip('Steer for the <i>light</i> and your planks are safe. Steer for the <i>next ship</i> and it carries more.', 11, 'choice'); T.choice = 1; }
    if (e.type === 'nofire' && e.why === 'reload' && !T.reload) { T.reload = 1; g.hud.tip('That side is still loading. Turn and use the other one.', 4, 'reload'); }
    if (e.type === 'escaped' && !e.was) g.hud.tip(`The ${e.ship.name} got away. Tear its sails sooner.`, 4.5); if (e.type === 'nopatch' && e.why === 'planks') g.hud.tip('Patching takes three planks.', 2.5); if (e.type === 'intruder') g.hud.tip(`Company! Finish hauling, or set full sail ${this.k('full')} to cut the ropes and keep what you've got.`, 6);
    if (e.type === 'clang' && !T.iron) { T.iron = 1; g.hud.tip('Low shots bounce off iron. Fire <i>level</i> into the boiler to stop it.', 6); } if (e.type === 'stun' && !T.stun) { T.stun = 1; g.hud.tip('The boiler has burst. For five seconds its hull is open to low shots.', 5); }
    if (e.type === 'shutters' && !e.open && !T.shut) { T.shut = 1; g.hud.tip('Shutters down. Shots at closed iron come back at you.', 5); } if (e.type === 'crate' && !T.crate) { T.crate = 1; g.hud.tip('Crates slow you down. Steer round them.', 4); }
    if (e.type === 'murk') g.hud.tip('Mister Wick rang for fog. Watch for the flash.', 4); if (e.type === 'gum' && e.ship === p && !T.gum) { T.gum = 1; g.hud.tip('Dough in the guns. Reloading takes longer.', 4); }
    if (e.type === 'charge0' || e.type === 'steam') { if (!T.steam) { T.steam = 1; g.hud.tip('Hold to build steam. Let go when the roll is right.', 5); } }
  }
  update(dt) {
    const g = this.g, v = g.voyage; this.slow = 1; if (!v || v.phase === 'choice') { if (this.cur && this.cur !== 'choice') this.done(this.cur); return; } this.t += dt; const w = v.world, p = w.player, T = this.T, foe = w.rivals()[0], side = g.side; g.pulse = null; if (this.cur === 'choice') { this.cur = null; g.hud.untip('choice'); }
    if (Math.abs(p.steer) > 0.3) this.steered += dt;
    if (!T.steer) { if (this.t > 1.2) this.show('steer', g.input.device === 'pad' ? `Steer with the <kbd>left stick</kbd>. ${this.k('full')} is full sail, ${this.k('half')} is half.` : `Steer with ${this.k('left')} and ${this.k('right')}. ${this.k('full')} is full sail, ${this.k('half')} is half.`, 12); if (this.steered > 1.1) this.done('steer'); return; }
    if (T.done) { const c = w.live().find((s) => s.state === 'crippled'); if (c && !w.claim && !T.claimed2) this.along(c); return; }
    if (!foe) { const c = w.live().find((s) => s.state === 'crippled'); if (c && !w.claim) this.along(c); return; }
    const d = dist2d(p, foe), tgt = w.target(p, side);
    if (!T.turn && d > 45 && !tgt) { this.show('turn', 'There is a Snipe. Your guns face sideways, so turn until it is <i>beside</i> you.', 14); return; } if (tgt && !T.turn) this.done('turn');
    if (!T.fired && tgt) { const z = w.zone(p, side); g.pulse = 'sails'; const now = z === 'sails'; this.show('fire', `Your guns rise and fall with the ship. Press ${this.k('fire')} when the needle is on <i>Sails</i>.`, 30); this.slow = now ? 0.42 : 1; return; }
    if (foe.tell && !T.brace) { this.show('brace', `Its guns are glinting. Brace with ${this.k('brace')} just before they fire!`, 3); if (foe.tell.t < 0.5) this.slow = 0.3; return; }
    if (T.fired && !T.other && p.reload[side] > 0 && this.t - (this.oT ||= this.t) > 2.5) { this.show('other', 'While this side loads, turn right round and fire the other. That is the dance.', 7); T.other = 1; return; }
    if (T.other && !T.aim && this.shots >= 2 && !foe.tell) { this.show('aim', 'Turn <i>towards</i> a ship and your guns lift. Turn <i>away</i> and they drop.', 7); T.aim = 1; return; }
    if (T.aim && !T.plan && this.shots >= 3) { T.plan = 1; this.show('plan', 'Break its <i>sails and guns</i> and you can claim it whole. Or hit the <i>hull</i> and sink it, for a third of the planks.', 8); }
  }
  along() { this.show('along', `It can't fight or run. Close in, then go to half sail ${this.k('half')} beside it to haul its planks across.`, 30); }
}
