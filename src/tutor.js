// Teaches by watching what the player does. Lessons are a list in order of
// urgency: the first one that fits the moment is shown, it goes the moment it is
// obeyed, and it comes back later if it wasn't. Short notes about something that
// just happened are shown over the top, then the lesson returns.
import { angDiff, dist2d } from './sim/util.js';
import { PATCH_COST } from './sim/data.js';

const REST = 7; // seconds before an ignored lesson is shown again
export class Tutor {
  constructor(game) { this.g = game; this.t = 0; this.cur = null; this.slow = 1; this.steered = 0; this.shots = 0; this.run = []; this.log = {}; this.lost = 0; this.wrong = 0; this.volleys = 0; this.aimed = 0; this.choiceT = 0; this.list = this.lessons(); }
  get T() { return this.g.profile.taught; }
  k(a) { return `<kbd>${this.g.input.label(a)}</kbd>`; }
  get pad() { return this.g.input.isPad('left'); }
  steerKeys() { return this.pad ? '<kbd>Left stick</kbd>' : `${this.k('left')} and ${this.k('right')}`; }
  lookKeys(port) { return `${this.k(port ? 'lookPort' : 'lookStar')}${this.g.input.isPad('lookPort') ? '' : ' or the mouse'}`; }
  done(id) { this.T[id] = 1; this.g.hud.untip(id); if (this.cur?.id === id) this.cur = null; }
  /** A passing remark. Once only if given a name. */
  note(html, t = 4, once = null) { if (this.cur?.l.now) return; if (once) { if (this.T[once]) return; this.T[once] = 1; } this.g.hud.tip(html, t, 'note'); this.cur = null; }

  /** Everything the lessons need to know about this moment. */
  look() {
    const g = this.g, v = g.voyage, w = v.world, p = w.player, side = g.side, foes = w.rivals().filter((s) => !s.ai.hold).sort((a, b) => dist2d(a, p) - dist2d(b, p)), foe = foes[0], prize = w.claim ? null : w.live().filter((s) => s.state === 'crippled').sort((a, b) => dist2d(a, p) - dist2d(b, p))[0];
    const at = (s) => s && { d: dist2d(s, p), rel: angDiff(p.heading, Math.atan2(s.x - p.x, s.z - p.z)) }; const reach = { 1: w.target(p, 1), '-1': w.target(p, -1) };
    return { g, v, w, p, side, foe, prize, f: at(foe), c: at(prize), near: reach[side], far: reach[-side], any: reach[1] || reach[-1], tell: foes.find((s) => s.tell), first: !(this.T.done && this.T.fired && this.T.steer), choice: v.phase === 'choice', alive: p.state === 'fight', T: this.T };
  }
  turn(rel) { const port = rel > 0; return this.pad ? `Push the <kbd>Left stick</kbd> ${port ? 'left' : 'right'}` : `Hold ${this.k(port ? 'left' : 'right')}`; }

  lessons() {
    return [
      { id: 'brace', now: 1, max: 2, rest: 0, when: (m) => m.tell && m.w.player.brace <= 0, say: (m) => `${m.tell.captain || m.tell.def.boss ? '' : 'The '}${m.tell.name}'s guns are glinting. Press ${this.k('brace')} to brace before they fire!` },
      { id: 'steer', max: 14, rest: 4, when: (m) => m.first && !m.choice, say: () => `Steer with ${this.steerKeys()}. ${this.k('full')} is full sail, ${this.k('half')} is half sail.` },
      { id: 'along', max: 60, rest: 3, when: (m) => m.prize && !m.T.claimed2 && !m.w.hauling, say: (m) => m.c.d > 48 ? `The ${m.prize.name} can't fight or run. Sail over to it. ${Math.abs(m.c.rel) > 0.7 ? this.turn(m.c.rel) + '.' : ''}` : m.p.sail > 0.6 ? `Now go to half sail with ${this.k('half')} and come alongside to haul its planks across.` : `Steer in close beside it. Ropes go across when you are near enough.` },
      { id: 'haul', max: 9, rest: 99, when: (m) => m.w.claim && !m.T.claimed2, say: () => `Stay at half sail until every plank is across. Full sail cuts the ropes.` },
      { id: 'scoop', max: 20, rest: 99, when: (m) => !m.foe && !m.prize && !m.w.claim && m.w.floats.some((f) => dist2d(f, m.p) < 90), say: (m) => (m.p.sail > 0.6 ? `Sail through the floating planks to pick them up. Half sail, ${this.k('half')}, turns tighter.` : 'Sail through the floating planks to pick them up.') },
      { id: 'choice', max: 16, rest: 6, when: (m) => m.choice && this.aimed < 2 && !this.g.party?.game?.mine, say: (m) => this.choice(m) },
      { id: 'patch', max: 10, rest: 25, when: (m) => m.alive && m.p.hull < m.p.maxHull * 0.72 && m.w.canPatch() && !m.w.claim, say: () => `Your hull is holed. Press ${this.k('patch')} to patch it with ${PATCH_COST} planks from the hold.` },
      { id: 'find', max: 30, rest: 3, when: (m) => m.first && m.foe && !m.any && (!m.T.fired || this.lost > 6), say: (m) => m.f.d > 82 ? (Math.abs(m.f.rel) > 0.8 ? `The ${m.foe.name} is ${Math.abs(m.f.rel) > 2.2 ? 'behind you' : m.f.rel > 0 ? 'off to your left' : 'off to your right'}. ${this.turn(m.f.rel)} to come round to it.` : `That is a ${m.foe.name}. Sail closer to it.`) : `Your guns fire <i>straight out</i> from the sides. Turn until the ${m.foe.name} is right beside you.` },
      { id: 'side', max: 12, rest: 5, when: (m) => m.foe && this.wrong > 1.2, say: (m) => `You fire the side you are looking at. Look to ${m.side > 0 ? 'starboard, your right,' : 'port, your left,'} with ${this.lookKeys(m.side < 0)}.` },
      { id: 'fire', max: 60, rest: 2, when: (m) => m.first && m.foe && m.near, pulse: 'sails', say: () => this.cur?.id === 'fire' && this.cur.t > 16 ? `Whenever you like. Fire with ${this.k('fire')} and see where the shot lands.` : `The pale lines show where your shots will land, and they rise and fall with the ship. Fire with ${this.k('fire')} when they reach its <i>sails</i>.` },
      { id: 'plan', max: 11, rest: 99, once: 1, when: (m) => m.first && m.foe && this.shots >= 1 && this.since('fired') > 2.6 && this.since('fired') < 60, say: (m) => `Two ways to win. Break its <i>sails</i> and <i>guns</i>, then claim every plank. Or hit the <i>hull</i> to sink it, for a third of them.` },
      { id: 'aim', max: 10, rest: 99, once: 1, when: (m) => m.foe && this.shots >= 2 && this.since('fired') > 2.6, say: () => 'You can tip the ship yourself. Steer <i>towards</i> a ship and your guns lift. Steer <i>away</i> and they drop.' },
      { id: 'other', max: 11, rest: 99, once: 13, when: (m) => m.foe && m.p.reload[m.side] > 0.5 && m.p.reload[-m.side] <= 0 && this.since('fired') > 2, say: () => `This side is loading, but your other side is ready. Come about and use it.` },
      { id: 'next', max: 9, rest: 14, when: (m) => m.foe && !m.T.claimed2 && !m.foe.def.boss && (m.foe.sails <= 0) !== (m.foe.guns <= 0), say: (m) => (m.foe.sails <= 0 ? `Its sails are gone. Now fire <i>level</i> to break its guns, and it is yours to claim.` : `Its guns are gone. Now fire <i>high</i> to tear its sails, and it is yours to claim.`) },
      { id: 'zones', max: 9, rest: 40, once: 1, when: (m) => m.foe && this.run.length >= 3 && new Set(this.run).size === 1, say: () => ({ hull: `Low shots will sink it. To claim it whole, fire when the lines reach its <i>sails</i> or its <i>guns</i>.`, guns: `Those were all level. Wait for the lines to rise and you hit the <i>sails</i>. Wait for them to drop and you hit the <i>hull</i>.`, sails: `Those were all high. Fire <i>level</i> to break its guns too, before they break you.` })[this.run[0]] },
    ];
  }
  choice(m) {
    const keep = m.w.holdTotal(), port = m.v.side > 0, N = m.v.next, name = N.length > 1 ? 'next ships' : 'next ship';
    if (this.t - this.choiceT > 22) return `Take your pick. Steer for the <i>light</i> to go home, or for the <i>${name}</i> to fight on.`;
    return keep ? `The <i>light</i> to ${port ? 'port' : 'starboard'} is home, where your ${keep} planks are safe. The <i>${name}</i> to ${port ? 'starboard' : 'port'} ${N.length > 1 ? 'have' : 'has'} more to win, but if you sink you lose the lot.` : `Your hold is empty. The <i>${name}</i> to ${port ? 'starboard' : 'port'} ${N.length > 1 ? 'have' : 'has'} planks to win. The <i>light</i> to ${port ? 'port' : 'starboard'} is home.`;
  }
  since(k) { return this.t - (this.log[k] ?? 1e9); }

  event(e) {
    const g = this.g, p = g.voyage?.world.player, T = this.T; if (!p) return; const mine = e.ship === p;
    if (e.type === 'fire' && mine) {
      this.shots++; this.log.fired = this.t; if (e.tgt) { this.run.push(e.zone); if (this.run.length > 3) this.run.shift(); this.done('fire'); T.fired = 1; if (this.lastSide && this.lastSide !== e.side) this.done('other'); this.lastSide = e.side; }
      if (!T.done && this.shots <= 3) this.note(e.tgt ? { sails: 'High. That goes for the <i>sails</i>.', guns: 'Level. That goes for the <i>guns</i>.', hull: 'Low. That goes for the <i>hull</i>.' }[e.zone] : 'Nothing was in line, so that one was for the fish. Turn until the lines touch a ship.', 2.6);
    }
    if (e.type === 'fire' && !mine) this.volleys++;
    if (e.type === 'brace' && !T.brace) { if (g.world.rivals().some((s) => s.tell)) { this.done('brace'); this.note('Well braced. That takes off two thirds of the damage.', 3); } }
    if (e.type === 'hit' && mine && !e.soft && !e.braced && !T.brace && this.t - (this.log.ouch ?? -99) > 12) { this.log.ouch = this.t; this.note(`That hurt. When guns glint, press ${this.k('brace')} just before they fire.`, 4); }
    if (e.type === 'ropes') this.done('along'); if (e.type === 'claimed' && (!g.party || e.by === p)) { this.done('haul'); T.claimed2 = 1; } if (e.type === 'scoop') this.done('scoop'); if (e.type === 'patch') this.done('patch'); if (e.type === 'choice') { this.choiceT = this.t; this.aimed = 0; T.choices = (T.choices || 0) + 1; if (T.choices > 3) T.choice = 1; }
    if (e.type === 'ropesCut' && e.how === 'cut') this.note(e.got ? `Ropes cut. You kept ${e.got} planks. Go back to half sail to haul the rest.` : `Full sail cut the ropes. Go to half sail with ${this.k('half')} to try again.`, 4);
    if (e.type === 'nofire' && e.why === 'reload') this.note('That side is still loading. Turn and use the other one.', 3.5, 'reload'); if (e.type === 'nofire' && e.why === 'brace') this.note('You can\'t fire while you brace.', 2.5, 'nobrace');
    if (e.type === 'escaped') this.note(e.was ? 'You left a helpless ship behind.' : T.fired ? `The ${e.ship.name} got away. Tear its sails sooner.` : `The ${e.ship.name} has sailed off. There is always another.`, 4);
    if (e.type === 'nopatch') this.note(e.why === 'planks' ? `Patching takes ${PATCH_COST} planks from your hold.` : 'No holes to patch.', 2.5);
    if (e.type === 'intruder') this.note(`Company! Finish hauling, or cut the ropes with ${this.k('full')} and keep what you have.`, 6);
    if (e.type === 'clang') this.note('Low shots bounce off iron. Fire <i>level</i> into the boiler to stop it.', 6, 'iron'); if (e.type === 'stun') this.note('The boiler has burst. For five seconds low shots go straight through its hull.', 5, 'stun');
    if (e.type === 'shutters' && !e.open) this.note('Shutters down. Shots at closed iron come back at you.', 5, 'shut'); if (e.type === 'crate') this.note('Crates slow you down. Steer round them.', 4, 'crate');
    if (e.type === 'murk') this.note('Mister Wick rang for fog. Watch for the flash.', 4); if (e.type === 'gum' && mine) this.note('Dough in the guns. Loading takes longer.', 4, 'gum'); if (e.type === 'steam') this.note(`Keep ${this.k('fire')} held to build steam. Let go when the roll is right.`, 5, 'steam');
  }

  update(dt) {
    const g = this.g, H = g.hud; this.slow = 1; g.pulse = null; if (!g.voyage || g.voyage.phase === 'over' || g.world.player.state !== 'fight') { if (this.cur) { H.untip(this.cur.id); this.cur = null; } return; }
    this.t += dt; const m = this.look(), T = this.T; m.any ? (this.lost = 0) : (this.lost += dt); m.far && !m.near && m.p.reload[-m.side] <= 0 ? (this.wrong += dt) : (this.wrong = 0);
    if (m.choice) { const on = (o) => Math.abs(angDiff(m.p.heading, Math.atan2(o.x - m.p.x, o.z - m.p.z))) < 0.22; if (this.t - this.choiceT > 5 && (on(m.v.light) || m.v.next.some(on))) this.aimed += dt; else this.aimed = 0; }
    if (!T.steer) { if (Math.abs(m.p.steer) > 0.3) this.steered += dt; if (this.steered > 0.9) this.done('steer'); }
    if (this.cur?.id === 'side' && this.wrong === 0 && m.near) this.done('side');
    if (m.tell && !T.brace && m.tell.tell.t < 0.5 && this.volleys < 3 && m.p.brace <= 0) this.slow = 0.3;
    const L = this.list.find((l) => !T[l.id] && (this.t > 2.4 || l.now) && (this.log['rest ' + l.id] ?? -99) < this.t && l.when(m));
    if (this.cur && this.cur.l !== L) { const c = this.cur; if (c.t < 1.4 && !L?.now && c.l.when(m)) { /* let it be read */ } else { H.untip(c.id); this.cur = null; } }
    if (!this.cur && L && (H.sayT <= 0 || L.now)) this.cur = { l: L, id: L.id, t: 0 };
    const c = this.cur; if (!c) return; c.t += dt; if (c.l.pulse) { g.pulse = c.l.pulse; if (m.near && m.p.reload[m.side] <= 0 && m.w.zone(m.p, m.side) === c.l.pulse && c.t < 40) this.slow = 0.42; }
    H.tip(c.l.say(m), 0.3, c.id); this.log['total ' + c.id] = (this.log['total ' + c.id] || 0) + dt;
    if (c.t > c.l.max) { H.untip(c.id); this.log['rest ' + c.id] = this.t + (c.l.rest ?? REST); this.cur = null; if (c.l.once) this.done(c.id); }
    else if (c.l.once && this.log['total ' + c.id] > Math.max(8, c.l.once)) this.done(c.id);
  }
}
