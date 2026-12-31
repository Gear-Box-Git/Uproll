// Keyboard, mouse and up to two controllers, all reduced to the same few orders.
export const ACTIONS = { left: 'Steer to port (left)', right: 'Steer to starboard (right)', full: 'Full sail', half: 'Half sail', fire: 'Fire', brace: 'Brace', patch: 'Patch a hole', lookPort: 'Look to port', lookStar: 'Look to starboard' };
export const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], full: ['KeyW', 'ArrowUp'], half: ['KeyS', 'ArrowDown'], fire: ['KeyF', 'Mouse0'], brace: ['Space', 'Mouse2'], patch: ['KeyR', ''], lookPort: ['KeyQ', ''], lookStar: ['KeyE', ''] };
const NAMES = { Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', Mouse3: 'Mouse button 4', Mouse4: 'Mouse button 5', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\', BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`', IntlBackslash: '\\', NumpadAdd: 'Numpad +', NumpadSubtract: 'Numpad -', NumpadMultiply: 'Numpad *', NumpadDivide: 'Numpad /', NumpadDecimal: 'Numpad .' };
export const keyName = (c) => NAMES[c] || (c || '').replace(/^Key|^Digit/, '').replace(/^(Shift|Alt|Meta)(Left|Right)$/, '$2 $1').replace(/^Numpad(?=.)/, 'Numpad ').replace(/([a-z])([A-Z])/g, '$1 $2');
const PAD = { fire: 'RT', brace: 'LT', patch: 'X', full: 'A', half: 'B', left: 'Left stick', right: 'Left stick', lookPort: 'LB', lookStar: 'RB' };
const GUNNER = ['fire', 'brace', 'lookPort', 'lookStar']; // what the second player does
const NAV = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back' };
const MOVES = ['up', 'down', 'left', 'right'], FIRST = 0.4, AGAIN = 0.11; // hold a direction to repeat it
const NEVER = ['Escape', 'MetaLeft', 'MetaRight', 'ContextMenu', 'F11', 'F12', '', 'Unidentified'];

export class Input {
  constructor(canvas, settings) {
    this.s = settings; this.down = new Set(); this.hit = new Set(); this.up = new Set(); this.mx = this.my = 0; this.device = 'keys'; this.pads = []; this.prev = {}; this.menu = []; this.capture = null; this.canvas = canvas; this.active = false; this.steerS = 0; this.rep = {}; this.helmPad = null;
    addEventListener('keydown', (e) => {
      if (e.target.tagName === 'INPUT') return; // typing a name
      if (this.capture) { e.preventDefault(); if (e.repeat || (NEVER.includes(e.code) && e.code !== 'Escape')) return; this.caught(e.code === 'Escape' ? null : e.code); return; }
      if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && !this.active) this.menu.push(e.shiftKey ? 'prev' : 'next'); } if (NAV[e.code] || /^F\d$|^Alt/.test(e.code)) e.preventDefault(); if (e.repeat) return;
      this.device = 'keys'; this.press(e.code); const m = NAV[e.code]; if (m) { this.menu.push(m); if (MOVES.includes(m)) this.rep.keys = { m, c: e.code, t: FIRST }; }
    });
    addEventListener('keyup', (e) => { this.release(e.code); if (this.rep.keys?.c === e.code) this.rep.keys = null; }); addEventListener('blur', () => { for (const c of [...this.down]) this.release(c); this.rep = {}; this.onblur?.(); });
    // A click never gives a button the browser's own focus, or Enter would press it twice.
    addEventListener('mousedown', (e) => { if (e.target.tagName === 'INPUT' || e.target.closest?.('.code')) return; e.preventDefault(); if (this.capture) { this.caught('Mouse' + e.button); return; } this.device = 'keys'; if (!this.active) return; if (!document.pointerLockElement && this.s.mouse !== false) this.lock(); this.press('Mouse' + e.button); });
    addEventListener('mouseup', (e) => this.release('Mouse' + e.button)); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (this.active) { this.mx += e.movementX; this.my += e.movementY; } else if (Math.abs(e.movementX) + Math.abs(e.movementY) > 3) this.device = 'keys'; });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.active) this.onunlock?.(); });
    addEventListener('gamepaddisconnected', (e) => { if (this.active && e.gamepad?.index === this.lastPad) this.onblur?.(); });
  }
  /** Take the mouse. Browsers refuse for a second after Esc, so ask once more. */
  lock(again = true) { const retry = () => { if (again) setTimeout(() => { if (this.active && !document.pointerLockElement) this.lock(false); }, 1400); }; try { const p = this.canvas.requestPointerLock(); p?.catch?.(retry); } catch { retry(); } }
  caught(c) { const f = this.capture; this.capture = null; this.menu = []; this.rep = {}; f(c); }
  press(c) { this.down.add(c); this.hit.add(c); } release(c) { if (this.down.delete(c)) this.up.add(c); }
  /** Forget anything pressed so far. Used when moving between a menu and the sea. */
  clear() { this.poll(0); this.steerS = 0; this.mx = this.my = 0; for (const k in this.rep) if (this.rep[k]) this.rep[k].t = Infinity; }
  bind(a) { return this.s.keys?.[a] || KEYS[a]; }
  is(set, a) { return this.bind(a).some((c) => c && set.has(c)); }
  /** With two players and one controller, the controller has the guns and the keyboard has the helm. */
  isPad(a) { return this.s.coop ? (this.pads.length > 1 ? true : this.pads.length === 1 && GUNNER.includes(a)) : this.device === 'pad'; }
  label(a) { if (this.isPad(a)) return PAD[a]; const b = this.bind(a), own = b[0] && b[0] !== KEYS[a][0]; return keyName((a === 'fire' && this.s.mouse !== false && !own && b[1]) || b[0] || b[1]); }
  rumble(a, ms = 120) { if (this.s.rumble === false || !(this.s.coop || this.device === 'pad')) return; for (const p of this.pads) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * 0.6 })?.catch?.(() => {}); }

  /** Read everything once per frame. */
  poll(dt) {
    const free = !Object.keys(KEYS).some((a) => this.bind(a).includes('KeyP'));
    const o = { steer: 0, full: this.is(this.hit, 'full'), half: this.is(this.hit, 'half'), fire: this.is(this.hit, 'fire'), fireUp: this.is(this.up, 'fire'), fireHeld: this.is(this.down, 'fire'), brace: this.is(this.hit, 'brace'), patch: this.is(this.hit, 'patch'), lookPort: this.is(this.hit, 'lookPort'), lookStar: this.is(this.hit, 'lookStar'), lx: 0, ly: 0, pause: this.hit.has('Escape') || (free && this.hit.has('KeyP')), start: false, menu: this.menu };
    const k = (this.is(this.down, 'left') ? 1 : 0) - (this.is(this.down, 'right') ? 1 : 0); this.steerS += (k - this.steerS) * Math.min(1, dt * 9); o.steer = Math.abs(this.steerS) < 0.02 ? 0 : this.steerS;
    const sens = 0.0024 * (this.s.sens ?? 1); o.lx = -this.mx * sens; o.ly = -this.my * sens * (this.s.invert ? -1 : 1); this.mx = this.my = 0;
    this.pads = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected && p.axes.length >= 2);
    const dz = (v) => (Math.abs(v || 0) < 0.16 ? 0 : (Math.abs(v) - 0.16) / 0.84 * Math.sign(v));
    const edge = (p, i, th = 0.35) => { const v = p.buttons[i]?.value > th || p.buttons[i]?.pressed, key = p.index + ':' + i, was = this.prev[key]; this.prev[key] = v; return [v && !was, !v && was, v]; };
    const E = new Map(); for (const p of this.pads) {
      const m = {}; for (let i = 0; i < 17; i++) m[i] = edge(p, i); E.set(p, m); if (Object.values(m).some((x) => x[0]) || p.axes.slice(0, 4).some((a) => Math.abs(a) > 0.5)) { this.device = 'pad'; this.lastPad = p.index; }
      if (this.capture) { if (Object.values(m).some((x) => x[0])) this.caught(null); this.prev['nav' + p.index] = 'none'; continue; }
      const key = 'nav' + p.index, was = this.prev[key], ax = p.axes[0], ay = p.axes[1], big = Math.max(Math.abs(ax), Math.abs(ay)), stick = big > (was ? 0.4 : 0.6) ? (Math.abs(ax) > Math.abs(ay) ? (ax < 0 ? 'left' : 'right') : ay < 0 ? 'up' : 'down') : null; const st = m[12][2] ? 'up' : m[13][2] ? 'down' : m[14][2] ? 'left' : m[15][2] ? 'right' : stick;
      if (st !== was) { this.prev[key] = st; this.rep[key] = st && { m: st, t: FIRST }; if (st && was !== 'none') this.menu.push(st); } if (m[0][0]) this.menu.push('ok'); if (m[1][0]) this.menu.push('back'); if (m[9][0]) o.start = o.pause = true;
    }
    for (const k in this.rep) { const r = this.rep[k]; if (!r) continue; r.t -= dt; if (r.t <= 0) { r.t = AGAIN; this.menu.push(r.m); } }
    const two = !!this.s.coop, last = this.pads.find((p) => p.index === this.lastPad) || this.pads[0], helm = two ? (this.pads.length > 1 ? this.pads[0] : null) : last, guns = two ? this.pads[1] || this.pads[0] : last;
    if (helm) { const m = E.get(helm); const a = dz(helm.axes[0]); if (a) o.steer = -a; if (m[14][2]) o.steer = 1; if (m[15][2]) o.steer = -1; if (m[0][0] || m[12][0]) o.full = true; if (m[1][0] || m[13][0]) o.half = true; if (m[2][0]) o.patch = true; }
    if (guns) { const m = E.get(guns); o.lx -= dz(guns.axes[2]) * dt * 2.7 * (this.s.sens ?? 1); o.ly -= dz(guns.axes[3]) * dt * 1.5 * (this.s.invert ? -1 : 1); if (m[7][0]) o.fire = true; if (m[7][1]) o.fireUp = true; if (m[7][2]) o.fireHeld = true; if (m[6][0]) o.brace = true; if (m[4][0]) o.lookPort = true; if (m[5][0]) o.lookStar = true; if (two && m[2][0]) o.patch = true; }
    this.hit.clear(); this.up.clear(); this.menu = []; return o;
  }
}
