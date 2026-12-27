// Invite codes. A code holds only what two computers need to find each other and
// check who they are talking to: their addresses, a one-time password and a key
// fingerprint. No server keeps any of it.
export const PROTO = 1;
const MARK = 'UPROLL:';
const AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.+'; // no _ * or ~, which chat apps swallow
const MAX_ROUTES = 8;

function toText(bytes) {
  let s = '', acc = 0, bits = 0;
  for (const b of bytes) { acc = (acc << 8) | b; bits += 8; while (bits >= 6) { bits -= 6; s += AZ[(acc >> bits) & 63]; } acc &= (1 << bits) - 1; }
  return bits ? s + AZ[(acc << (6 - bits)) & 63] : s;
}
function toBytes(text) {
  const out = []; let acc = 0, bits = 0;
  for (const c of text) { const v = AZ.indexOf(c); if (v < 0) break; acc = (acc << 6) | v; bits += 6; if (bits >= 8) { bits -= 8; out.push((acc >> bits) & 255); } acc &= (1 << bits) - 1; }
  return out;
}
const sum = (b) => { let a = 7; for (const x of b) a = (a * 31 + x) & 0xffff; return a; };

function ip6(text) {
  const [head, tail] = text.split('::'), part = (t) => (t ? t.split(':').map((x) => parseInt(x, 16)) : []);
  const a = part(head), b = part(tail), full = text.includes('::') ? [...a, ...Array(8 - a.length - b.length).fill(0), ...b] : a;
  return full.length === 8 && full.every((n) => n >= 0 && n <= 0xffff) ? full.flatMap((n) => [n >> 8, n & 255]) : null;
}
/** One way to reach a computer, as bytes: what sort, the address, the port. */
function packRoute(line) {
  const m = /^(?:a=)?candidate:\S+ 1 (\S+) \d+ (\S+) (\d+) typ (host|srflx)/i.exec(line); if (!m || m[1].toLowerCase() !== 'udp') return null;
  const [, , host, port, typ] = m, far = typ === 'srflx' ? 1 : 0, tail = [port >> 8, port & 255];
  const mdns = /^([0-9a-f-]{36})\.local$/i.exec(host); if (mdns) return [4 | far, ...mdns[1].replace(/-/g, '').match(/../g).map((x) => parseInt(x, 16)), ...tail];
  if (host.includes(':')) { const b = ip6(host); return b && [2 | far, ...b, ...tail]; }
  const v4 = host.split('.').map(Number); return v4.length === 4 && v4.every((n) => n >= 0 && n < 256) ? [far, ...v4, ...tail] : null;
}
function readRoute(b, at, n) {
  const kind = b[at], size = kind < 2 ? 4 : 16, a = b.slice(at + 1, at + 1 + size), port = (b[at + 1 + size] << 8) | b[at + 2 + size]; if (kind > 5 || a.length < size || !port) return null;
  const hex = (x) => x.toString(16).padStart(2, '0');
  const host = kind < 2 ? a.join('.') : kind < 4 ? Array.from({ length: 8 }, (_, i) => ((a[i * 2] << 8) | a[i * 2 + 1]).toString(16)).join(':') : a.map(hex).join('').replace(/(.{8})(.{4})(.{4})(.{4})(.{12})/, '$1-$2-$3-$4-$5') + '.local';
  const far = kind & 1, rank = (far ? 100 : 126) * 2 ** 24 + (65535 - n) * 256 + 255;
  return { size: size + 3, line: `candidate:${n + 1} 1 udp ${rank} ${host} ${port} typ ${far ? `srflx raddr ${kind < 2 ? '0.0.0.0' : '::'} rport 0` : 'host'}` };
}

/** Squeeze a connection offer or answer into a code. tag: a number that ties a reply to its invite. */
export function pack(kind, sdp, tag) {
  const get = (k) => new RegExp(`^a=${k}:(.+)$`, 'm').exec(sdp)?.[1].trim(), ascii = (s) => [s.length, ...[...s].map((c) => c.charCodeAt(0))];
  const print = get('fingerprint').split(' '); if (print[0].toLowerCase() !== 'sha-256') throw new Error('unexpected fingerprint');
  const routes = sdp.split(/\r?\n/).filter((l) => l.startsWith('a=candidate')).map(packRoute).filter(Boolean), seen = new Set();
  const list = routes.filter((r) => !seen.has(r.join()) && seen.add(r.join())).sort((a, b) => (b[0] & 1) - (a[0] & 1)).slice(0, MAX_ROUTES);
  const body = [PROTO, kind === 'invite' ? 0 : 1, tag >> 8, tag & 255, ...ascii(get('ice-ufrag')), ...ascii(get('ice-pwd')), ...print[1].split(':').map((x) => parseInt(x, 16)), list.length, ...list.flat()];
  const s = sum(body); return MARK + toText([body.length >> 8, body.length & 255, ...body, s >> 8, s & 255]);
}
/** Read a code back. Returns { error } with a plain reason if it can't be used. Anything after the code is ignored. */
export function unpack(text) {
  const flat = String(text || '').slice(0, 5000).replace(/[\s`>]/g, ''), at = flat.toUpperCase().indexOf(MARK); if (at < 0) return { error: 'none' };
  const b = toBytes(flat.slice(at + MARK.length)), n = (b[0] << 8) | b[1], body = b.slice(2, 2 + n);
  if (body[0] !== undefined && body[0] !== PROTO) return { error: 'version' };
  if (!n || b.length < n + 4 || sum(body) !== ((b[n + 2] << 8) | b[n + 3])) return { error: 'damaged' };
  let i = 4; const ascii = () => { const len = body[i++], s = String.fromCharCode(...body.slice(i, i + len)); i += len; return s; };
  const ufrag = ascii(), pwd = ascii(), print = body.slice(i, i + 32); i += 32; if (!/^[\w+/]{4,64}$/.test(ufrag) || !/^[\w+/]{22,64}$/.test(pwd) || print.length !== 32) return { error: 'damaged' };
  const routes = [], count = Math.min(MAX_ROUTES, body[i++] || 0); for (let k = 0; k < count; k++) { const r = readRoute(body, i, k); if (!r) return { error: 'damaged' }; routes.push(r.line); i += r.size; }
  const kind = body[1] ? 'reply' : 'invite';
  const sdp = ['v=0', 'o=- 1 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0', `a=ice-ufrag:${ufrag}`, `a=ice-pwd:${pwd}`, `a=fingerprint:sha-256 ${print.map((x) => x.toString(16).padStart(2, '0').toUpperCase()).join(':')}`, `a=setup:${kind === 'invite' ? 'actpass' : 'active'}`, 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', ''].join('\r\n');
  return { kind, tag: (body[2] << 8) | body[3], sdp, routes, ufrag };
}
