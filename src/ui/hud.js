// Everything drawn over the sea. It reads the simulation and never changes it.
import { PARTS, PATCH_COST, DIAL_MAX, LEVEL } from '../sim/data.js';
import { PLANKS } from '../view/materials.js';
import { clamp, dist2d } from '../sim/util.js';

export const el = (tag, cls = '', html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; return e; };
export const stackHtml = (hold, max = 60) => { let s = '', n = 0; for (const k in hold) for (let i = 0; i < hold[k] && n < max; i++, n++) s += `<i style="background:${PLANKS[k]?.[i % 3] || '#e99f38'}"></i>`; return s; };
const txt = (e, v) => { if (e._t !== v) { e._t = v; e.innerHTML = v; } };
const on = (e, c, v) => { if (e['_' + c] !== v) { e['_' + c] = v; e.classList.toggle(c, v); } };

export class Hud {
  constructor(root) {
    this.e = el('div', 'hud off'); root.append(this.e); const add = (c, h) => { const x = el('div', c, h); this.e.append(x); return x; };
    this.foe = add('tag foe off'); this.hold = add('tag hold'); this.guns = add('tag guns', '<div class="p"><span></span><span class="pips"></span></div><div class="s"><span></span><span class="pips"></span></div>'); this.ship = add('tag ship');
    this.dial = add('dial', `<svg viewBox="0 -24 250 148"><defs><path id="aS" d="M30 96A95 95 0 0 1 77.5 13.7"/><path id="aG" d="M77.5 13.7A95 95 0 0 1 172.5 13.7"/><path id="aH" d="M172.5 13.7A95 95 0 0 1 220 96"/></defs><path d="M6 96A119 119 0 0 1 244 96V110Q244 123 231 123H19Q6 123 6 110Z" fill="#141a4a"/><g fill="none" stroke-width="27"><path class="z sails" d="M24 94A101 101 0 0 1 72 9" stroke="#ffb52e"/><path class="z guns" d="M78 5A101 101 0 0 1 172 5" stroke="#fff1cf"/><path class="z hull" d="M178 9A101 101 0 0 1 226 94" stroke="#f2705a"/></g><g text-anchor="middle"><text class="sails"><textPath href="#aS" startOffset="50%">Sails</textPath></text><text class="guns"><textPath href="#aG" startOffset="50%">Guns</textPath></text><text class="hull"><textPath href="#aH" startOffset="50%">Hull</textPath></text></g><g class="nd"><path d="M118 94L122.5 18L127.5 18L132 94Z" fill="#fff"/></g><circle cx="125" cy="94" r="8" fill="#fff"/><text class="cap" x="125" y="118" text-anchor="middle"></text></svg>`); this.cap = this.dial.querySelector('.cap');
    this.needle = this.dial.querySelector('.nd'); this.zones = Object.fromEntries(['sails', 'guns', 'hull'].map((z) => [z, [...this.dial.querySelectorAll('.' + z)]]));
    this.say = add('say off'); this.big = add('big off'); this.brace = add('bracec off', 'Brace!'); this.haul = add('tag haul off', '<span></span><div class="bar"><i></i></div>'); this.warns = []; this.signs = [add('sign off'), add('sign r off'), add('sign r off')]; this.fade = el('div', 'fade'); root.append(this.fade); this.bigT = 0; this.sayT = 0; this.ang = 0;
  }
  show(v) { on(this.e, 'off', !v); }
  shout(a, b = '', t = 2.6) { txt(this.big, a + (b ? `<small>${b}</small>` : '')); this.bigT = t; }
  tip(html, t = 6, id = null) { txt(this.say, html); this.sayT = t; this.sayId = id; }
  untip(id) { if (!id || this.sayId === id) this.sayT = 0; }
  warn(i) { while (this.warns.length <= i) { const w = el('div', 'warn off', '<svg viewBox="-50 -50 100 100"><circle r="40" fill="#e8553d"/><circle class="r" r="46" fill="none" stroke="#fff" stroke-width="7"/></svg><b>!</b>'); w.ring = w.querySelector('.r'); this.e.append(w); this.warns.push(w); } return this.warns[i]; }

  update(dt, g) {
    const { world: w, stage: st, voyage: v, side, settings, input } = g, p = w.player;
    this.bigT -= dt; on(this.big, 'off', this.bigT <= 0); this.sayT -= dt; on(this.say, 'off', this.sayT <= 0);
    // dial
    const elev = w.elevation(p, side), z = w.zone(p, side), L = w.levelOf(p), M = DIAL_MAX * (L < LEVEL ? 1.5 : 1.1), a = Math.abs(elev) <= L ? elev / L * 29 : Math.sign(elev) * (29 + clamp((Math.abs(elev) - L) / (M - L), 0, 1) * 55); this.ang += (-a - this.ang) * Math.min(1, dt * 26); this.needle.setAttribute('transform', `rotate(${this.ang.toFixed(1)} 125 94)`);
    for (const k in this.zones) for (const e of this.zones[k]) { if (e._on !== (k === z)) { e._on = k === z; e.classList.toggle('on', k === z); } const pu = g.pulse === k; if (e._pu !== pu) { e._pu = pu; e.classList.toggle('pulse', pu); } } const ready = p.reload[side] <= 0 && p.brace <= 0; if (this.needle._d !== !ready) { this.needle._d = !ready; this.needle.classList.toggle('dim', !ready); } on(this.dial, 'off', !settings.dial || v.phase === 'choice'); const aim = w.target(p, side), cap = p.brace > 0 ? 'Braced' : p.reload[side] > 0 ? 'Loading' : w.charge ? 'Building steam' : !aim ? (w.target(p, side, 60) ? 'Out of reach' : 'No ship this side') : aim.shut > 0 ? 'Hold your fire' : 'Ready'; if (this.cap._t !== cap) { this.cap._t = cap; this.cap.textContent = cap; }
    // guns
    const n = w.gunCount(p), rows = this.guns.children; [[1, 'Port guns'], [-1, 'Starboard guns']].forEach(([s, name], i) => { const r = rows[i], f = p.reload[s] <= 0 ? 5 : Math.floor((1 - p.reload[s] / p.def.reload) * 5), tgt = w.target(p, s); on(r, 'on', s === side); on(r, 'aim', !!tgt && p.reload[s] <= 0); txt(r.children[0], name + (tgt && p.reload[s] <= 0 ? '<em>in reach</em>' : '')); let h = ''; for (let k = 0; k < 5; k++) h += `<i class="${k >= n ? 'x' : k < f ? 'f' : ''}"></i>`; txt(r.children[1], h); });
    // own ship
    const mh = Math.ceil(p.maxHull), hp = Math.ceil(p.hull - 0.05); let h = `Hull<div class="pl">`; for (let k = 0; k < mh; k++) h += `<i class="${k < hp ? '' : 'x'}"></i>`; h += '</div>'; if (p.sails < p.maxSails * 0.55) h += '<small>Sails torn: slower</small>'; if (n < 5) h += `<small>${5 - n} gun${n === 4 ? '' : 's'} out</small>`; if (p.gum > 0) h += '<small>Guns full of dough</small>'; if (w.canPatch()) h += `<div class="pt">${input.label('patch')}: patch a hole, ${PATCH_COST} planks</div>`; txt(this.ship, h);
    // hold
    const tot = w.holdTotal(); txt(this.hold, `<b>${tot}</b> planks aboard<div class="stack">${stackHtml(w.hold, 48)}</div>${[...new Set(w.parts)].map((k) => `<small class="pt">${PARTS[k].name}</small>`).join('')}`); on(this.hold, 'off', !tot && !w.parts.length); if (this.bumpT > 0) this.bumpT -= dt; on(this.hold, 'bump', this.bumpT > 0);
    if (this.hold._h !== this.hold._t + innerHeight) { this.hold._h = this.hold._t + innerHeight; this.holdLow = (this.hold.offsetTop + this.hold.offsetHeight + parseFloat(getComputedStyle(this.e).fontSize) * 2.8) / innerHeight; }
    // the ship you're facing
    const live = w.live().filter((s) => !s.ai.hold); let t = w.target(p, side, 60) || live.sort((a, b) => dist2d(a, p) - dist2d(b, p))[0]; if (t && t.def.fog && t.reveal < 0.2 && t.state === 'fight') { txt(this.foe, `<b>${t.name}</b><small>Somewhere in the fog</small>`); on(this.foe, 'off', false); } else if (t && v.phase !== 'choice') { const helped = w.claim && w.claim.ship === t; txt(this.foe, `<b class="${t.captain ? 'ch' : ''}">${t.name}</b>${t.def.boss ? `<small>${['First', 'Second', 'Last'][(t.movement || 1) - 1]} movement</small>` : t.def.shipName ? `<small>Captain of ${t.def.shipName}</small>` : ''}<small>${helped ? 'Hauling. Full sail cuts the ropes' : state(t)}</small>`); on(this.foe, 'off', false); } else on(this.foe, 'off', true);
    // incoming fire
    let i = 0; for (const s of w.ships) { if (!s.tell || s.state !== 'fight') continue; const q = st.project(s.x, 9 * (s.def.boss ? 1.8 : 1), s.z), e = this.warn(i++); let x = q.x, y = q.y; if (q.behind) { x = x < 0.5 ? 0.97 : 0.03; y = 0.5; } e.style.left = clamp(x, 0.04, 0.96) * 100 + '%'; e.style.top = clamp(y, 0.1, 0.8) * 100 + '%'; e.ring.setAttribute('r', (42 + 60 * Math.max(0, s.tell.t)).toFixed(0)); on(e, 'off', false); } for (; i < this.warns.length; i++) on(this.warns[i], 'off', true);
    on(this.brace, 'off', !(p.brace > 0));
    // hauling
    const c = w.claim; on(this.big, 'low', !!c || v.phase === 'choice'); on(this.haul, 'off', !c); if (c) { const s = c.ship; txt(this.haul.children[0], c.near < 3.6 ? `Hauling<small>${s.gotPlanks || 0} of ${s.prizeTotal} planks</small>` : 'Closing in<small>Ropes across</small>'); this.haul.querySelector('i').style.width = clamp(c.t / 6, 0, 1) * 100 + '%'; }
    // the choice
    const ch = v.phase === 'choice'; const put = (e, html, x, y, z2, cls) => { const q = st.project(x, y, z2); let X = q.x, Y = q.y, ar = ''; const W = innerWidth; if (q.behind) { X = X < 0.5 ? 1 : 0; Y = 0.45; } if (X < 0.07 || X > 0.93) { ar = X < 0.5 ? '← ' : ' →'; } txt(e, ar === '← ' ? ar + html : html.replace('</b>', '</b>' + ar)); if (e._w !== e._t + W) { e._w = e._t + W; e._half = e.offsetWidth / 2 + W * 0.022; } const lo = Math.min(0.5, e._half / W); e.style.left = clamp(X, lo, 1 - lo) * 100 + '%'; e.style.top = clamp(Y, X > 0.6 ? Math.max(0.27, this.holdLow || 0) : 0.27, 0.6) * 100 + '%'; on(e, 'off', false); on(e, 'cap', !!cls); };
    if (ch) { put(this.signs[0], `<b>Home</b><small>${tot ? `Keep ${tot} planks` : 'Back to harbour'}</small>`, v.light.x, 62, v.light.z); const N = v.next[0]; if (N) { const cap = v.captain, two = v.next.length > 1; put(this.signs[1], `<b>${N.def.boss ? 'Madame Largo' : cap ? (two ? 'The Elder Combs' : N.name) : two ? (N.kind === v.next[1].kind ? (N.kind === 'comb' ? 'Comb Brothers' : 'Two ' + N.name + 's') : N.name + ' and ' + v.next[1].name) : N.name}</b><small>Carries ${v.prizeAhead()} planks${N.def.part && !g.profile.won.includes(N.def.part) && !w.parts.includes(N.def.part) ? '<br>Wears the ' + PARTS[N.def.part].name : ''}</small>`, N.x, N.def.boss ? 34 : 24, N.z, cap); } } else { on(this.signs[0], 'off', true); on(this.signs[1], 'off', true); }
  }
}
function state(t) {
  if (t.state === 'crippled') return 'Helpless. Come alongside at half sail'; if (t.stun > 0) return 'Boiler burst. Aim for the hull!'; if (t.pin > 0) return 'Pinned'; if (t.shut > 0) return 'Shutters down. Hold your fire!'; if (t.gum > 0) return 'Guns full of dough'; if (t.ai.run) return 'Running for it!';
  const w = (v, m, a, b, c, d) => { const u = v / m; return u <= 0 ? a : u < 0.34 ? b : u < 0.72 ? c : d; }; const S = t.kind === 'kettle' ? 'Funnel' : t.def.boss ? 'Sails and lid' : 'Sails', G = t.def.boss ? 'Keys' : t.def.guns ? 'Guns' : 'Ovens';
  const parts = [[t.sails / t.maxSails, w(t.sails, t.maxSails, S + ' gone', S + ' nearly gone', S + ' torn', '')], [t.guns / t.maxGuns, w(t.guns, t.maxGuns, G + ' gone', G + ' nearly gone', G + ' hit', '')], [t.hull / t.maxHull, w(t.hull, t.maxHull, '', 'Sinking soon', 'Taking on water', '')]].filter((q) => q[1]); return parts.length ? parts.sort((a, b) => a[0] - b[0]).map((q) => q[1]).join('. ') : 'Not a scratch';
}
