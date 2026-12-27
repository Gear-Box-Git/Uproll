// A direct line between two copies of the game, over WebRTC. It is encrypted, and
// nothing in between stores or relays the game. The players carry the first two
// messages themselves, as an invite code and a reply code.
import { pack, unpack } from './code.js';

// Asked only for "what address do you see me at?", so friends outside this house can find us.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const GATHER_MS = 4000, KNOCK_MS = 4000, QUIET_MS = 9000;
const servers = () => globalThis.__stun || STUN;

export class Link {
  constructor() {
    this.pc = new RTCPeerConnection({ iceServers: servers() }); this.open = false; this.closed = false; this.heard = 0;
    // main: every message arrives, in order. fast: the newest news, which may be dropped.
    this.main = this.pc.createDataChannel('main', { negotiated: true, id: 0 }); this.quick = this.pc.createDataChannel('quick', { negotiated: true, id: 1, ordered: false, maxRetransmits: 0 });
    this.onopen = this.onmessage = this.onfast = this.onclose = () => {};
    const ready = () => { if (this.open || this.main.readyState !== 'open' || this.quick.readyState !== 'open') return; this.open = true; this.heard = performance.now(); clearInterval(this.knock); this.onopen(); };
    this.main.onopen = this.quick.onopen = ready;
    this.main.onmessage = (e) => { this.heard = performance.now(); let m; try { m = JSON.parse(e.data); } catch { return; } if (m && typeof m === 'object') this.onmessage(m); };
    this.quick.onmessage = (e) => { this.heard = performance.now(); if (typeof e.data === 'string') this.onfast(e.data); };
    this.main.onclose = () => this.close();
  }
  /** Silent for too long. Only means something while both sides are sending. */
  get quiet() { return this.open && performance.now() - this.heard > QUIET_MS; }
  send(m) { if (this.main.readyState === 'open') this.main.send(JSON.stringify(m)); }
  fast(text) { if (this.quick.readyState === 'open' && this.quick.bufferedAmount < 65536) this.quick.send(text); }
  close() { if (this.closed) return; this.closed = true; clearInterval(this.knock); const was = this.open; this.open = false; setTimeout(() => this.pc.close(), was ? 150 : 0); this.onclose(); }
  /** Wait until we know our own addresses. A blocked address service must not hold things up for long. */
  gathered() {
    const pc = this.pc;
    return new Promise((ok) => {
      const late = setTimeout(ok, GATHER_MS), soon = (ms) => { clearTimeout(late); setTimeout(ok, ms); };
      pc.addEventListener('icecandidate', (e) => { if (!e.candidate) soon(0); else if (e.candidate.type === 'srflx') soon(400); });
      if (pc.iceGatheringState === 'complete') soon(0);
    });
  }

  /** Host: make an invite code. */
  async invite() { this.tag = 1 + Math.floor(Math.random() * 65534); await this.pc.setLocalDescription(await this.pc.createOffer()); await this.gathered(); return pack('invite', this.pc.localDescription.sdp, this.tag); }
  /** Host: use the reply to that invite. Throws a reason from unpack(), or 'other' for a reply to a different invite. */
  async accept(text) {
    const c = unpack(text); if (c.error) throw new Error(c.error); if (c.kind !== 'reply') throw new Error('invite'); if (c.tag !== this.tag || this.pc.signalingState !== 'have-local-offer') throw new Error('other');
    await this.pc.setRemoteDescription({ type: 'answer', sdp: c.sdp }); this.call(c);
  }
  /** Guest: read an invite and make the reply code. */
  async answer(text) {
    const c = unpack(text); if (c.error) throw new Error(c.error); if (c.kind !== 'invite') throw new Error('reply');
    await this.pc.setRemoteDescription({ type: 'offer', sdp: c.sdp }); await this.pc.setLocalDescription(await this.pc.createAnswer()); await this.gathered(); const code = pack('reply', this.pc.localDescription.sdp, c.tag); this.call(c); return code;
  }
  /** Keep knocking. The other player may take minutes to paste the code, and a home router only lets in someone we have called first. */
  call(c) {
    let n = 0; const go = () => { n++; for (const r of c.routes) this.pc.addIceCandidate({ candidate: r.replace(/^candidate:(\d+) 1 udp (\d+)/, (_, f, rank) => `candidate:${f}${n} 1 udp ${rank - n}`), sdpMid: '0', sdpMLineIndex: 0, usernameFragment: c.ufrag }).catch((e) => console.warn(e.message)); };
    go(); this.knock = setInterval(go, KNOCK_MS);
  }
}
