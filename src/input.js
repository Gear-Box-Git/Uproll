// Keyboard, mouse and up to two controllers, all reduced to the same few orders.
export const ACTIONS = { left: 'Steer to port', right: 'Steer to starboard', full: 'Full sail', half: 'Half sail', fire: 'Fire', brace: 'Brace', patch: 'Patch a hole', lookPort: 'Look to port', lookStar: 'Look to starboard' };
export const KEYS = { left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], full: ['KeyW', 'ArrowUp'], half: ['KeyS', 'ArrowDown'], fire: ['KeyF', 'Mouse0'], brace: ['Space', 'Mouse2'], patch: ['KeyR', ''], lookPort: ['KeyQ', ''], lookStar: ['KeyE', ''] };
export const keyName = (c) => ({ Space: 'Space', Mouse0: 'Left click', Mouse1: 'Middle click', Mouse2: 'Right click', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', Enter: 'Enter' }[c] || (c || '').replace(/^Key|^Digit/, ''));
const PAD = { fire: 'RT', brace: 'LT', patch: 'X', full: 'A', half: 'B', left: 'Left stick', right: 'Left stick', lookPort: 'LB', lookStar: 'RB' };

export class Input {
  constructor(canvas, settings) {
    this.s = settings; this.down = new Set(); this.hit = new Set(); this.up = new Set(); this.mx = this.my = 0; this.device = 'keys'; this.pads = []; this.prev = {}; this.menu = []; this.capture = null; this.canvas = canvas; this.active = false; this.steerS = 0;
    addEventListener('keydown', (e) => { if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c(e.code === 'Escape' ? null : e.code); return; } if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); if (e.repeat) { if (!this.active) this.menuKey(e.code); return; } this.device = 'keys'; this.press(e.code); this.menuKey(e.code); });
    addEventListener('keyup', (e) => this.release(e.code)); addEventListener('blur', () => { for (const c of [...this.down]) this.release(c); this.onblur?.(); });
    addEventListener('mousedown', (e) => { if (this.capture) { e.preventDefault(); const c = this.capture; this.capture = null; c('Mouse' + e.button); return; } if (!this.active) return; this.device = 'keys'; if (e.target.closest?.('button,.menu')) return; if (!document.pointerLockElement && this.s.mouse !== false && this.lockable) { try { this.canvas.requestPointerLock()?.catch?.(() => {}); } catch { /* the game plays without it */ } } this.press('Mouse' + e.button); });
    addEventListener('mouseup', (e) => this.release('Mouse' + e.button)); addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => { if (document.pointerLockElement) { this.mx += e.movementX; this.my += e.movementY; } });
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.active) this.onunlock?.(); });
  }
  get lockable() { return true; }
  press(c) { this.down.add(c); this.hit.add(c); } release(c) { if (this.down.delete(c)) this.up.add(c); }
  menuKey(c) { const m = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back' }[c]; if (m) this.menu.push(m); }
  bind(a) { return this.s.keys?.[a] || KEYS[a]; }
  is(set, a) { return this.bind(a).some((c) => c && set.has(c)); }
  label(a) { return this.device === 'pad' ? PAD[a] : keyName(this.bind(a)[a === 'fire' && this.s.mouse !== false ? 1 : 0] || this.bind(a)[0] || this.bind(a)[1]); }
  rumble(a, ms = 120) { if (this.s.rumble === false || this.device !== 'pad') return; for (const p of this.pads) p?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * 0.6 }).catch?.(() => {}); }

  /** Read everything once per frame. */
  poll(dt) {
    const o = { steer: 0, full: this.is(this.hit, 'full'), half: this.is(this.hit, 'half'), fire: this.is(this.hit, 'fire'), fireUp: this.is(this.up, 'fire'), brace: this.is(this.hit, 'brace'), patch: this.is(this.hit, 'patch'), lookPort: this.is(this.hit, 'lookPort'), lookStar: this.is(this.hit, 'lookStar'), lx: 0, ly: 0, pause: this.hit.has('Escape') || this.hit.has('KeyP'), menu: this.menu };
    const k = (this.is(this.down, 'left') ? 1 : 0) - (this.is(this.down, 'right') ? 1 : 0); this.steerS += (k - this.steerS) * Math.min(1, dt * 9); o.steer = Math.abs(this.steerS) < 0.02 ? 0 : this.steerS;
    const sens = 0.0024 * (this.s.sens ?? 1); o.lx = -this.mx * sens; o.ly = -this.my * sens * (this.s.invert ? -1 : 1); this.mx = this.my = 0;
    this.pads = [...(navigator.getGamepads?.() || [])].filter((p) => p && p.connected && p.axes.length >= 2);
    const two = !!this.s.coop, helm = two ? (this.pads.length > 1 ? this.pads[0] : null) : this.pads[0], guns = two ? this.pads[1] || this.pads[0] : this.pads[0];
    const dz = (v) => (Math.abs(v || 0) < 0.16 ? 0 : (Math.abs(v) - 0.16) / 0.84 * Math.sign(v));
    const edge = (p, i, th = 0.35) => { const v = p.buttons[i]?.value > th || p.buttons[i]?.pressed, key = p.index + ':' + i, was = this.prev[key]; this.prev[key] = v; return [v && !was, !v && was]; };
    const E = new Map(); for (const p of this.pads) { const m = {}; for (let i = 0; i < 17; i++) m[i] = edge(p, i); E.set(p, m); if (Object.values(m).some((x) => x[0]) || p.axes.some((a) => Math.abs(a) > 0.5)) this.device = 'pad';
      const ax = p.axes[0], ay = p.axes[1], st = ax < -0.6 ? 'left' : ax > 0.6 ? 'right' : ay < -0.6 ? 'up' : ay > 0.6 ? 'down' : null, key = 'nav' + p.index; if (st !== this.prev[key]) { this.prev[key] = st; if (st) this.menu.push(st); } if (m[12][0]) this.menu.push('up'); if (m[13][0]) this.menu.push('down'); if (m[14][0]) this.menu.push('left'); if (m[15][0]) this.menu.push('right'); if (m[0][0]) this.menu.push('ok'); if (m[1][0]) this.menu.push('back'); if (m[9][0]) o.pause = true; }
    if (helm) { const m = E.get(helm); const a = dz(helm.axes[0]); if (a) o.steer = -a; if (m[0][0] || m[12][0]) o.full = true; if (m[1][0] || m[13][0]) o.half = true; if (m[2][0]) o.patch = true; }
    if (guns) { const m = E.get(guns); o.lx -= dz(guns.axes[2]) * dt * 2.7 * (this.s.sens ?? 1); o.ly -= dz(guns.axes[3]) * dt * 1.5 * (this.s.invert ? -1 : 1); if (m[7][0]) o.fire = true; if (m[7][1]) o.fireUp = true; if (m[6][0]) o.brace = true; if (m[4][0]) o.lookPort = true; if (m[5][0]) o.lookStar = true; if (two && m[2][0]) o.patch = true; }
    this.hit.clear(); this.up.clear(); this.menu = []; return o;
  }
}
