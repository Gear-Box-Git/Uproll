// Playing with friends: the menus for hosting and joining, and everything drawn
// over the sea that a game with friends needs.
import { el } from './hud.js'; import { Link } from '../net/link.js'; import { Party, cleanName } from '../net/party.js'; import { MAX_CAPTAINS } from '../sim/match.js';
import { PARTS, SLOTS, SEATS, WATERINFO, WATER_ORDER, OPEN } from '../sim/data.js'; import { newCrewCaptain, copyCaptain } from '../sim/profile.js'; import { clamp, dist2d } from '../sim/util.js';

const NAMES = ['Fennel', 'Pickle', 'Marrow', 'Sorrel', 'Biscuit', 'Turnip', 'Nutmeg', 'Barley', 'Clove', 'Radish'];
const SLOTNAME = { bow: 'Bow', guns: 'Guns', keel: 'Keel' }, PATIENCE = 25000;
const WHY = {
  none: 'There is no code on the clipboard. Copy the whole message, then try again.', damaged: 'Part of that code is missing. Copy it again and take the whole thing.', version: 'That code comes from a different version of Uproll. You both need the same one.',
  reply: 'That is a reply code. You need the invite your friend sent you.', invite: 'That is an invite code. You need the reply your friend sends back.', other: 'That reply is for an older invite. Send your friend the new one.', failed: 'That code did not work. Make a new one and try again.',
};
const OVER = { lost: 'The line went dead.', closed: 'The host closed the game.', full: 'That game is already full.', left: '' };
const waterName = (w) => (w === 'open' ? OPEN : WATERINFO[w]).name;
const chip = (p, extra = '') => `<span class="cap"><i style="background:${SEATS[p.colour].sail}"></i>${p.name}${extra}</span>`;

export class Friends {
  constructor(game) {
    this.g = game; this.kit = { bow: null, guns: null, keel: null }; this.note = ''; addEventListener('paste', (e) => { const t = e.clipboardData?.getData('text'); if (t && this.onpaste && e.target.tagName !== 'INPUT') { e.preventDefault(); this.onpaste(t); } });
  }
  get party() { return this.g.party; }
  get name() { const s = this.g.settings; if (!s.name) { s.name = NAMES[Math.floor(Math.random() * NAMES.length)]; } return s.name; }
  /** Opens a screen and remembers which, so news from friends only redraws the one it belongs to. */
  screen(page, html, wire, o) { this.onpaste = null; this.g.menus.open('party', `<div class="panel">${html}</div>`, wire, o); this.g.menus.page = page; }
  at(page) { return this.g.menus.page === page; }
  async copy(text) { try { if (window.uproll?.copy) await window.uproll.copy(text); else await navigator.clipboard.writeText(text); return true; } catch { return false; } }
  async paste() { try { return window.uproll?.paste ? await window.uproll.paste() : await navigator.clipboard.readText(); } catch { return ''; } }
  /** What friends see of our campaign ship. */
  ship(p = this.g.crew) { return { hullPlanks: p.hullPlanks, mends: p.mends, fit: p.fit, hullLvl: p.hullLvl }; }
  tale(p) { if (!p.stats.voyages && !p.voyage && !p.built.length) return 'Brand new'; const n = p.built.length; return `${p.boss ? 'Beat Madame Largo' : waterName(WATER_ORDER[p.unlocked - 1])}, ${n} ${n === 1 ? 'part' : 'parts'} built`; }
  hangUp() { this.pending?.close(); this.pending = null; this.code = ''; clearTimeout(this.patience); }

  // ---- first screen
  open(focus = 0, note = '') {
    const g = this.g, back = () => { g.audio.play('back'); g.menus.title(); };
    this.screen('friends', `<h2>Play with friends</h2>${note ? `<p class="news">${note}</p>` : ''}<p>Up to four captains, each on their own computer. One hosts. The others join with a code.</p><div class="set"><button data-a="host">Host a game</button><button data-a="join">Join a game</button><button data-a="name">Your name<b>${this.name}</b></button></div><p class="small">Everyone needs the same version of Uproll. This is ${g.version}.</p><div class="row"><button data-a="back">Back</button></div>`, (a, b) => {
      if (a === 'back') back(); if (a === 'name') this.rename(b); if (a === 'host') { g.audio.play('ok'); this.host(); } if (a === 'join') { g.audio.play('ok'); this.join(); }
    }, { back, focus });
  }
  rename(b) {
    if (b.querySelector('input')) return; const g = this.g, i = el('input'); i.maxLength = 16; i.value = this.name; i.spellcheck = false; b.querySelector('b').replaceWith(i); i.focus(); i.select(); let over = false;
    const done = (keep) => { if (over) return; over = true; if (keep && i.value.trim()) { g.settings.name = cleanName(i.value); g.applySettings(); } if (this.at('friends')) this.open('name'); }; i.addEventListener('blur', () => done(true)); i.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); done(e.key === 'Enter'); } });
  }
  begin(host) {
    const g = this.g, look = this.ship(g.solo);
    return g.party = new Party({ host, name: this.name, look, ship: this.ship(), kit: this.kit, version: g.version, hooks: { changed: () => g.partyNews(), started: () => g.partyStart(), stepped: (e) => g.partyEvents(e), swapped: () => g.partySwap(), ended: (why, G) => g.partyEnd(why, G), over: (why, G) => g.partyOver(why, G) } });
  }

  // ---- hosting
  host() { this.begin(true); this.party.setPlan({ kind: 'fleet' }); this.note = 'Invite a friend to get started.'; this.room('invite'); }
  room(focus = 0, note = null) {
    const g = this.g, P = this.party; if (!P) return; const plan = P.plan, duel = plan.kind === 'battle', lead = P.host; if (note !== null) this.note = note; else if (P.lately) this.note = P.lately + '.'; P.lately = null;
    const say = (label, v, a, h) => (lead ? `<button data-a="${a}" data-adj="1" data-h="${h}">${label}<b>${v}</b></button>` : `<div class="line">${label}<b>${v}</b></div>`);
    const part = (s) => PARTS[P.self.kit[s]], n = P.players.length, W = plan.water === 'open' ? OPEN : WATERINFO[plan.water], kept = !duel && lead && g.crew.voyage;
    const rows = [say('Game', duel ? 'Battle' : 'Campaign', 'kind', duel ? 'Captain against captain. The last one afloat wins the round.' : 'Every water, captain and part, all the way to Madame Largo. Everyone brings home every plank and builds on their own ship.'), duel ? say('Water', waterName(plan.water), 'water', W.line) : `<button data-a="cap" data-h="${lead ? 'Your chart decides which waters are open to everyone. ' : ''}This captain is kept apart from the one you play alone.">Your captain<b>${this.tale(g.crew)}</b></button>`, duel ? say('Rounds to win', plan.goal, 'goal', 'The first captain to win this many rounds wins the battle.') : '',
      ...(duel ? SLOTS.map((s) => `<button data-a="kit:${s}" data-adj="1" data-h="${part(s) ? part(s).does : 'Pick any part for this battle, won or not. Everyone has the same hull.'}">Your ${SLOTNAME[s].toLowerCase()}<b>${part(s)?.name || 'Plain'}</b></button>`) : [])];
    const change = (b, d) => {
      const a = b.dataset.a, turn = (list, v) => list[(list.indexOf(v) + d + list.length) % list.length]; g.audio.play('tick');
      if (a === 'kind') { P.setPlan({ kind: duel ? 'fleet' : 'battle', water: WATER_ORDER.includes(plan.water) ? plan.water : 'nursery' }); } else if (a === 'water') P.setPlan({ water: turn(WATER_ORDER, plan.water) }); else if (a === 'goal') P.setPlan({ goal: turn([1, 2, 3, 5], plan.goal) });
      else if (a.startsWith('kit:')) { const s = a.slice(4); this.kit = { ...P.self.kit, [s]: turn([null, ...Object.keys(PARTS).filter((k) => PARTS[k].slot === s)], P.self.kit[s] || null) }; P.setKit(this.kit); if (!lead) this.room(a); }
    };
    const quit = () => { g.audio.play('back'); const go = () => { this.hangUp(); P.leave(); }; if (n > 1) g.menus.confirm(lead ? 'Close the game?' : 'Leave the game?', lead ? 'Everyone will be sent back to the title.' : 'Your friends can carry on without you.', lead ? 'Close it' : 'Leave', go, () => this.room()); else go(); };
    this.screen('room', `<h2>${lead ? 'Your game' : `${P.players[0]?.name || 'Your friend'}’s game`}</h2><div class="caps">${P.players.map((p) => chip(p, p.id === P.self.id ? ' <small>you</small>' : '')).join('')}</div><p class="news">${this.note}</p><div class="set">${rows.join('')}</div><div class="hint"></div><div class="row">${lead ? `<button data-a="go" class="pri" ${n < 2 ? 'disabled' : ''}>${kept ? 'Back to your voyage' : 'Set off'}</button><button data-a="invite" ${P.full ? 'disabled' : ''}>${this.code ? 'Back to the invite' : 'Invite a friend'}</button>` : '<span class="wait">The host starts the game.</span>'}<button data-a="quit">${lead ? 'Close' : 'Leave'}</button></div>`, (a, b) => {
      if (a === 'go') { g.audio.play('ok'); if (duel) P.start(); else if (kept) g.partySail(); else g.partyPort(); } else if (a === 'invite') { g.audio.play('ok'); this.invite(); } else if (a === 'quit') quit(); else if (a === 'cap') { g.audio.play('ok'); this.captain(); } else change(b, 1);
    }, { back: quit, focus: focus || (lead && n > 1 ? 'go' : 'invite'), adj: change, onfocus: (b) => { const h = g.menus.cur?.querySelector('.hint'); if (h) h.textContent = b.dataset.h || ''; } });
  }
  /** Who sails in the campaign: the captain you have there, a new one, or a copy of your own. */
  captain(focus = 0) {
    const g = this.g, c = g.crew, back = () => { g.audio.play('back'); this.room('cap'); }, take = (p) => { g.crew = p; g.aboard = true; g.save(); g.aboard = false; this.party?.setShip(this.ship()); this.room('cap', `Your captain for the campaign: ${this.tale(p)}.`); };
    const swap = (p, a) => { g.audio.play('ok'); if (this.tale(c) === 'Brand new') take(p); else g.menus.confirm('Swap captains?', 'The captain you have in the campaign with friends, ship and planks and all, will be gone for good. The one you play alone is not touched.', 'Swap', () => take(p), () => this.captain(a)); };
    this.screen('captain', `<h2>Your captain</h2><p>For the campaign with friends you have a captain of their own: <b>${this.tale(c)}</b>. Nothing you do here changes the game you play alone.</p><div class="set"><button data-a="new">Start a new captain</button><button data-a="copy">Copy the one you play alone<b>${this.tale(g.solo)}</b></button></div><div class="row"><button data-a="back" class="pri">Keep this one</button></div>`, (a) => { if (a === 'back') back(); if (a === 'new') swap(newCrewCaptain(g.solo), a); if (a === 'copy') swap(copyCaptain(g.solo), a); }, { back, focus });
  }
  async invite() {
    const g = this.g, P = this.party; if (this.code) { this.showInvite(); return; }
    this.screen('invite', '<h2>Invite a friend</h2><p>Making a code…</p><div class="row"><button data-a="x">Cancel</button></div>', () => { this.hangUp(); this.room(); }, { back: () => { this.hangUp(); this.room(); } });
    const L = this.pending = new Link(); L.onopen = () => { if (this.pending === L) { this.pending = null; this.code = ''; clearTimeout(this.patience); } if (P.closed) { L.close(); return; } P.admit(L); g.audio.play('unlock'); if (this.at('invite')) this.room('go', 'A friend is coming aboard.'); };
    try { const code = await L.invite(); if (this.pending !== L) return; this.code = code; } catch (e) { console.warn(e); if (this.pending === L) { this.hangUp(); this.room('invite', WHY.failed); } return; }
    const ok = await this.copy(this.code); if (this.at('invite')) this.showInvite(ok ? 'Your invite code is copied.' : '');
  }
  showInvite(said = '') {
    const g = this.g, L = this.pending, back = () => { g.audio.play('back'); this.room('invite'); };
    this.screen('invite', `<h2>Invite a friend</h2><p class="news">${said}</p><ol><li>Send this code to <b>one</b> friend, in any chat.</li><li>They send a reply code back. Copy it.</li><li>Press <b>Paste their reply</b>.</li></ol><div class="code">${this.code}</div><p class="small">Each code works for one friend, while this game is open. It holds your internet address, so send it only to people you trust.</p><div class="row"><button data-a="paste" class="pri">Paste their reply</button><button data-a="copy">Copy the code again</button><button data-a="new">Make a new code</button><button data-a="back">Back</button></div>`, async (a) => {
      if (a === 'back') back(); if (a === 'new') { this.hangUp(); this.invite(); } if (a === 'copy') { const ok = await this.copy(this.code); if (this.at('invite')) this.news(ok ? 'Copied.' : 'Select the code and copy it by hand.'); } if (a === 'paste') take(await this.paste());
    }, { back });
    const take = async (t) => {
      if (this.pending !== L || !this.at('invite')) return; try { await L.accept(t); } catch (e) { g.audio.play('no'); this.news(WHY[e.message] || WHY.failed); return; }
      g.audio.play('ok'); this.news('Good. Getting through to them…'); clearTimeout(this.patience); this.patience = setTimeout(() => { if (this.pending === L && this.at('invite')) this.news('No luck yet. Check that your friend still has Uproll open on the join screen, or make a new code. Some work, school and phone networks block direct games.'); }, PATIENCE);
    }; this.onpaste = take;
  }
  news(t) { const n = this.g.menus.cur?.querySelector('.news'); if (n) n.textContent = t; }

  // ---- joining
  join(note = '') {
    const g = this.g, back = () => { g.audio.play('back'); this.hangUp(); this.open('join'); };
    this.screen('join', `<h2>Join a game</h2><p class="news">${note}</p><p>Copy the invite code your friend sent you. Then paste it here.</p><div class="row"><button data-a="paste" class="pri">Paste the invite</button><button data-a="back">Back</button></div>`, async (a) => { if (a === 'back') back(); if (a === 'paste') take(await this.paste()); }, { back });
    const take = async (t) => {
      if (!this.at('join') || this.pending) return; const L = this.pending = new Link(); this.news('Making your reply…');
      L.onopen = () => { if (this.pending !== L) return; this.pending = null; clearTimeout(this.patience); this.begin(false); this.party.join(L); g.audio.play('unlock'); this.waiting(); };
      let code; try { code = await L.answer(t); } catch (e) { if (this.pending === L) this.hangUp(); g.audio.play('no'); if (this.at('join')) this.news(WHY[e.message] || WHY.failed); return; }
      if (this.pending !== L) return; if (!this.at('join')) { this.hangUp(); return; } this.code = code; const ok = await this.copy(code); this.reply(ok);
    }; this.onpaste = take;
  }
  reply(copied) {
    const g = this.g, back = () => { g.audio.play('back'); this.hangUp(); this.join(); };
    this.screen('reply', `<h2>Send this back</h2><p class="news">${copied ? 'Your reply code is copied.' : ''}</p><p>Send it to your friend and stay on this screen. You will be let in as soon as they paste it.</p><div class="code">${this.code}</div><div class="row"><button data-a="copy" class="pri">Copy the reply again</button><button data-a="back">Start over</button></div>`, async (a) => { if (a === 'back') back(); if (a === 'copy') { const ok = await this.copy(this.code); if (this.at('reply')) this.news(ok ? 'Copied.' : 'Select the code and copy it by hand.'); } }, { back });
  }
  waiting() { this.code = ''; const quit = () => this.party?.leave(); this.screen('waiting', '<h2>You’re through</h2><p>Coming aboard…</p><div class="row"><button data-a="x">Leave</button></div>', quit, { back: quit }); }

  // ---- while playing
  pause(focus = 0) {
    const g = this.g, P = this.party, G = P.game, on = () => { g.audio.play('ok'); this.g.partyResume(); }, back = (a) => () => (P.playing ? this.pause(a) : this.room()); if (!G) return;
    const fleet = G.plan.kind === 'fleet', kept = !fleet ? '' : g.profile.voyage ? ' Your last choice between home and the next ship is saved. Host a game to carry on from it.' : ' You have not reached a choice yet, so this voyage will not be saved.';
    const out = () => { g.audio.play('back'); g.menus.confirm(P.host ? 'Close the game?' : 'Leave the game?', P.host ? 'This ends the game for everyone.' + kept : 'Your friends can carry on without you.' + kept, P.host ? 'Close it' : 'Leave', () => P.leave(), back('q')); };
    this.screen('pause', `<h2>At sea with friends</h2><p>The sea doesn’t stop for menus.</p><div class="set"><button data-a="r">Carry on</button><button data-a="h">How to play</button><button data-a="s">Settings</button>${P.host ? '<button data-a="c">Call everyone back to the menu</button>' : ''}<button data-a="q">${P.host ? 'Close the game' : 'Leave'}</button></div>${fleet ? `<p class="small">${g.profile.voyage ? 'The voyage is saved at your last choice between home and the next ship.' : 'The voyage is saved each time you reach a choice between home and the next ship.'}</p>` : ''}`, (a) => { if (a === 'r') on(); if (a === 'h') g.menus.how(back('h')); if (a === 's') g.menus.settings(back('s')); if (a === 'c') { g.audio.play('back'); P.stop(); } if (a === 'q') out(); }, { back: on, focus });
  }
  /** The last screen of a battle. The host takes everyone back to the room. */
  result(title, body, lost = false) {
    const P = this.party, done = () => { if (P.host) { this.g.audio.play('ok'); P.stop(); } else P.leave(); };
    this.screen('result', `<h2>${title}</h2>${body}<div class="row">${P.host ? '<button data-a="go" class="pri">Back to the menu, together</button>' : '<span class="wait">Waiting for the host.</span><button data-a="q">Leave</button>'}</div>`, done, { back: P.host ? done : null, guard: 1.2 }); if (lost) this.g.menus.cur.firstChild.classList.add('lost');
  }
  scores(G) { const m = G.match; return `<div class="scores">${G.crew.map((c, i) => ({ c, i })).sort((a, b) => m.score[b.i] - m.score[a.i]).map(({ c, i }) => `<div>${chip(c, m.gone[i] ? ' <small>left</small>' : '')}<b>${m.score[i]}</b></div>`).join('')}</div>`; }

  // ---- over the sea
  /** Name plates, the score and who has gone quiet. */
  draw(hud, stage) {
    const P = this.party, G = P?.game; if (!this.plates) { this.plates = SEATS.map(() => { const e = el('div', 'plate off', '<span></span><i><b></b></i>'); hud.e.prepend(e); return e; }); this.board = el('div', 'tag board off'); hud.e.append(this.board); }
    const put = (e, v) => { if (e._v !== v) { e._v = v; e.innerHTML = v; } }, show = (e, v) => { if (e._on !== v) { e._on = v; e.classList.toggle('off', !v); } };
    if (!G) { for (const e of this.plates) show(e, false); show(this.board, false); hud.e.classList.remove('boarded'); return; }
    const w = G.match.world, me = w.player; this.plates.forEach((e, i) => {
      const s = w.players[i], q = s && s !== me && s.state === 'fight' && stage.project(s.x, 19 + w.sea.height(s.x, s.z) * stage.calm, s.z); if (!q || q.behind || q.x < 0.02 || q.x > 0.98) { show(e, false); return; }
      const c = G.crew[i], d = Math.round(dist2d(s, me)); put(e.firstChild, `${c.name}${this.lag(c) ? ' …' : ''}<small>${d} m</small>`); e.style.setProperty('--c', SEATS[c.colour].sail); e.lastChild.firstChild.style.width = clamp(s.hull / s.maxHull, 0, 1) * 100 + '%'; e.style.left = clamp(q.x, 0.06, 0.94) * 100 + '%'; e.style.top = clamp(q.y, 0.09, 0.75) * 100 + '%'; show(e, true);
    });
    const duel = G.plan.kind === 'battle', own = w.players[G.mine], down = own !== me || own.state !== 'fight', wait = P.host ? '' : G.starve > 1.2 ? 'Waiting for the host…' : '';
    const say = wait || (down && G.match.phase === 'fight' ? (me !== own ? `Watching ${G.crew[me.crew.seat].name}${duel ? '' : '. You’ll be fished out after the fight'}` : '') : '');
    put(this.board, (duel ? `<div class="sc">${G.crew.map((c, i) => `<span class="${w.players[i].state === 'fight' ? '' : 'out'}"><i style="background:${SEATS[c.colour].sail}"></i>${G.match.score[i]}</span>`).join('')}</div>` : '') + (say ? `<small>${say}</small>` : '')); show(this.board, duel || !!say); hud.e.classList.toggle('boarded', duel || !!say);
  }
  lag(c) { return this.party.host ? !!this.party.players.find((p) => p.id === c.id)?.lag : false; }
}
export { WHY, OVER, waterName, MAX_CAPTAINS };
