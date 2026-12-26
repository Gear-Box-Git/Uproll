// Original tunes. One line of music is one full roll of the ship (three rolls,
// giant to giant, in The Crossing). A line is made of cells, one to each half
// roll, so the band can stretch or hold a cell while the ship turns.
//
// Notes: "-" holds, "." rests. Chords: one word to a cell, "/" splits a cell.
// Form: part, then lead+second. "^" and "v" shift an octave. "-A 2" rests the
// lead over the first two lines of A.
const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, sharp = (s) => (s === '#' ? 1 : s === 'b' ? -1 : 0);
export const notes = (s) => s.trim().split(/[\s|]+/).filter(Boolean).map((w) => { if (w === '.') return 0; if (w === '-') return w; const m = /^([A-G])([#b]?)(\d)$/.exec(w); if (!m) throw new Error('note ' + w); return 12 * (+m[3] + 1) + PC[m[1]] + sharp(m[2]); });
const KIND = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus4: [0, 5, 7], m7b5: [0, 3, 6, 10], add9: [0, 4, 7, 2] };
const inRange = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);
/** Upper voices move as little as they can from chord to chord. */
function voice(name, prev) {
  const m = /^([A-G])([#b]?)(m7b5|maj7|add9|sus4|m7|m|7|)(?::([A-G])([#b]?))?$/.exec(name); if (!m) throw new Error('chord ' + name); const root = PC[m[1]] + sharp(m[2]), pcs = KIND[m[3]].map((x) => (root + x) % 12), low = m[4] ? PC[m[4]] + sharp(m[5]) : root;
  const want = pcs.length > 3 ? (m[3] === 'm7b5' ? pcs.slice(1) : [pcs[1], pcs[3], pcs[2]]) : pcs; let best = null, bs = 1e9;
  for (let i = 0; i < 27; i++) { const v = want.map((pc, k) => inRange(pc, 48) + 12 * (Math.floor(i / 3 ** k) % 3)).sort((a, b) => a - b); if (v[0] < 53 || v[2] > 69 || v[2] - v[0] > 13) continue; const c = v.reduce((s, x, k) => s + Math.abs(x - (prev || [55, 59, 64])[k]), 0) + Math.abs(v[0] + v[2] - 122) * 0.15; if (c < bs) { bs = c; best = v; } }
  return { name, root, pcs: pcs.map((p) => (p + 12) % 12), bass: inRange(low, 38), five: inRange(low, 38) + ((m[4] ? 0 : KIND[m[3]][2]) || 7), up: best };
}
const chords = (s) => { let prev = null; return s.trim().split(/[\s|]+/).filter(Boolean).map((w) => w.split('/').map((c) => { const v = voice(c, prev); prev = v.up; return v; })); };
/** The same melody played backwards, each note keeping its length. */
const back = (s) => { const out = [], run = []; for (const w of s.trim().split(/[\s|]+/).filter(Boolean)) if (w === '-') run[run.length - 1].push(w); else run.push([w]); for (const r of run.reverse()) out.push(...r); return out.join(' '); };
const backCh = (s) => s.trim().split(/[\s|]+/).filter(Boolean).reverse().map((c) => c.split('/').reverse().join('/')).join(' ');
/** Twice as many steps to a note. */
const wide = (s) => s.trim().split(/[\s|]+/).filter(Boolean).map((w) => (w === '.' ? '. .' : w + ' -')).join(' ');
const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'], nm = (m) => NAMES[m % 12] + (Math.floor(m / 12) - 1);
/** Running sixteenths up and down each chord, joined by the nearest note. */
const runs = (ch, len) => { let at = 72, dir = 1; return chords(ch).flat().map((c) => { const tones = []; for (let m = 65; m < 90; m++) if (c.pcs.includes(m % 12)) tones.push(m); let i = tones.reduce((b, m, k) => (Math.abs(m - at) < Math.abs(tones[b] - at) ? k : b), 0); const out = []; for (let k = 0; k < len; k++) { out.push(nm(tones[i])); if (i + dir < 0 || i + dir >= tones.length) dir = -dir; i += dir; } at = tones[i]; return out.join(' '); }).join(' '); };

const valse = `G5 - Eb5 - C5 - | G5 - F5 - Eb5 - | D5 - F5 - Ab5 - | B5 - G5 - F5 -
  Ab5 - F5 - C5 - | Eb5 - G5 - C6 - | D6 - C6 - Ab5 - | B5 - G5 - D5 -
  C6 - Eb6 - C6 - | Ab5 - F5 - C5 - | G5 - - - Eb5 - | C5 - D5 - Eb5 -
  F5 - Ab5 - F5 - | D5 - B4 - G4 - | C5 - Eb5 - G5 - | C6 - - - . .`, valseCh = 'Cm/Cm G7/G7 | Fm/Cm Dm7b5/G7 | Ab/Fm Cm/Cm | Dm7b5/G7 Cm/Cm';
const rise = `Eb5 - Ab5 - C6 - | Eb6 - - D6 C6 - | C6 - Ab5 - F5 - | C5 - - - - -
  D5 - G5 - B5 - | D6 - - C6 B5 - | C6 - G5 - Eb5 - | C5 - - - - -
  Eb5 - Ab5 - C6 - | Eb6 - - - C6 - | D6 - Ab5 - F5 - | D5 - - - F5 -
  G5 - B5 - D6 - | F6 - D6 - B5 - | G5 - F5 - D5 - | B4 - - - - -`, riseCh = 'Ab/Ab Fm/Fm | G7/G7 Cm/Cm | Ab/Ab Dm7b5/Dm7b5 | G7/G7 G7/G7';
const toccata = 'Cm/Cm Fm/Fm | G7/G7 Cm/Cm | Ab/Ab Dm7b5/Dm7b5 | G7/G7 G7/G7';

const RAW = {
  // The Nursery: a rolling jig, four small bars to one swell. Squeezebox and strings.
  nursery: { cell: 12, beat: 3, lines: 2, gain: 1.05,
    calm: { bass: '1..5..', pluck: '..1.2...1.3.', shake: 'x..x..' }, fight: { bass: '1..5..1.55..', pluck: '1.21.31.21.3', shake: 'x.xx.x', tap: 't..r..t.tr..' },
    A: { ch: 'D/G D/A | Bm/G Em/A | D/D G/Em | A/A7 D/D', tune: `D5 - F#5 A5 - F#5 | G5 - F#5 E5 - D5 | F#5 - A5 D5 - E5 | E5 - D5 C#5 - .
      B4 - D5 F#5 - D5 | B4 - D5 G5 - F#5 | E5 - F#5 G5 - B5 | A5 - G5 E5 - C#5
      D5 - F#5 A5 - F#5 | D5 - F#5 A5 - D6 | B5 - A5 G5 - D5 | E5 - F#5 G5 - .
      E5 - C#5 A4 - C#5 | E5 - G5 E5 - C#5 | D5 - - D5 - A4 | D5 - - . . .` },
    B: { ch: 'G/D A/D | G/D Em/A | Bm/F#m G/D | Em/A D/D', tune: `B5 - - G5 - B5 | F#5 - A5 F#5 - D5 | E5 - F#5 E5 - C#5 | F#5 - - A5 - -
      B5 - - D6 - B5 | A5 - F#5 D5 - F#5 | E5 - G5 B5 - G5 | A5 - - - . .
      F#5 - B5 D6 - B5 | A5 - F#5 C#5 - F#5 | G5 - B5 D6 - B5 | A5 - - F#5 - D5
      G5 - F#5 E5 - F#5 | E5 - C#5 E5 - G5 | F#5 - D5 A5 - F#5 | D5 - - . . .` },
    C: { ch: 'Bm/Bm F#m/F#m | G/G D/D | Em/Em Bm/Bm | G/G A/A7', tune: `F#5 - - - - - | D5 - - F#5 - - | C#5 - - - - - | A4 - - C#5 - -
      B4 - - D5 - - | G5 - - - - - | F#5 - - A5 - F#5 | D5 - - - . .
      E5 - - G5 - - | B5 - - - - - | F#5 - - B5 - - | F#5 - - D5 - -
      G5 - - B5 - A5 | G5 - - D5 - - | E5 - - - - - | C#5 - E5 A5 - G5` },
    form: ['-A 1', 'A reed', 'A reed+flute', 'B flute', 'A reed', '-C 2', 'C flute', 'C flute+reed', 'B reed+flute', 'A pluck^', '-B 2', 'B fiddle', 'A fiddle+flute', 'C reed', 'A flute'] },
  // Chopwater: short waves, short breaths. A quick reel for whistle and fiddle.
  chopwater: { cell: 8, beat: 2, lines: 2, gain: 0.92,
    calm: { bass: '1...5...', pluck: '..2...3.', shake: 'x.x.x.x.' }, fight: { bass: '1.1.5.1.', pluck: '.2.1.3.2', shake: 'x.xxx.xx', tap: 't.rt.tr.' },
    A: { ch: 'Am G | Am Am | F G | Am Am | Am G | C F | Dm E7 | Am Am', tune: `A5 - E5 - C5 D5 E5 - | D5 - B4 - G4 A4 B4 -
      A4 - - B4 C5 - E5 - | A5 - - - . . E5 -
      F5 - C5 - A4 B4 C5 - | D5 - G5 - B4 C5 D5 -
      E5 - D5 B4 A4 - C5 - | E5 - - - . . . .
      A5 - E5 - C5 D5 E5 - | D5 - G5 - B5 - G5 -
      E5 - G5 - C6 B5 G5 - | A5 - F5 - C5 - - -
      F5 - D5 - A5 G5 F5 - | E5 - D5 - B4 - G#4 -
      A4 - C5 B4 A4 - E4 - | A4 - - - . . . .` },
    B: { ch: 'C G | F C | Dm Am | E7 E7 | C G | F Em | Dm E7 | Am Am', tune: `G5 - E5 - G5 A5 G5 - | D5 - - - B4 - D5 -
      C5 - F5 - A5 - F5 - | G5 - E5 - C5 - - -
      A5 - F5 - D5 E5 F5 - | E5 - C5 - A4 - - -
      B4 - G#4 - B4 C5 D5 - | E5 - - - . . E5 F5
      E5 - G5 - C6 - G5 - | B5 - G5 - D5 - G5 -
      A5 - - G5 F5 - C5 - | G5 - E5 - B4 - - -
      D5 - F5 - A5 - F5 - | E5 - G#5 - B5 - D6 -
      C6 - B5 A5 E5 - C5 - | A5 - - - . . . .` },
    C: { ch: 'Am Am | Dm Am | F G | Am Em | Am Am | Dm Am | F E7 | Am Am', tune: `A4 A4 . A4 C5 - A4 - | . . . . E4 - G4 -
      D5 D5 . D5 F5 - D5 - | . . . . C5 - B4 -
      A4 A4 . A4 C5 - F5 - | G5 - D5 - B4 - G4 -
      A4 - - - C5 - E5 - | B4 - - - . . . .
      E5 E5 . E5 A5 - E5 - | . . . . C5 - E5 -
      F5 F5 . F5 A5 - F5 - | . . . . E5 - C5 -
      C5 - A4 - F5 - C5 - | B4 - E5 - D5 - B4 -
      A4 - - - . . . . | A4 - E5 - A5 - - -` },
    form: ['-A 2', 'A flute', 'A flute+fiddle', 'B fiddle', 'C reed', 'A fiddle+flute', '-C 4', 'B flute+reed', 'C pluck^', 'A reed', 'B fiddle+flute', '-B 2'] },
  // The Crossing: seven half rolls to a line, 2 + 3 + 2, with the giant on one. Broad horns.
  crossing: { cell: 8, beat: 2, lines: 7, gain: 1,
    calm: { bass: '1...5...', pluck: '..1...2.', pad: 1 }, fight: { bass: '1..15.1.', pluck: '.1.2.3.2', shake: 'x.xx', tap: 't..rt.t.', pad: 1 },
    A: { ch: 'Dm C Bb F Gm Dm A7 | Dm C Bb F Gm A7 Dm', tune: `D5 - - - A5 - - - | G5 - - F5 E5 - C5 - | D5 - - - F5 - D5 - | C5 - - - A4 - C5 - | D5 - - - G5 - - - | F5 - - E5 D5 - A4 - | C#5 - - - E5 - A5 -
      A5 - - - D6 - - - | C6 - - Bb5 G5 - E5 - | F5 - - - D5 - F5 - | A5 - - G5 F5 - C5 - | Bb4 - D5 - G5 - - - | E5 - - D5 C#5 - A4 - | D5 - - - . . . .` },
    B: { ch: 'Bb F C Dm Bb F C | Bb C Am Dm Gm A7 A7', tune: `D6 - - - Bb5 - F5 - | A5 - - - F5 - C5 - | E5 - G5 - C6 - - - | A5 - - G5 F5 - D5 - | F5 - - - D5 - Bb4 - | C5 - - - F5 - A5 - | G5 - - - E5 - G5 -
      D6 - - - Bb5 - D6 - | C6 - - - G5 - E5 - | A5 - - - E5 - C5 - | D5 - - E5 F5 - A5 - | Bb5 - - A5 G5 - D5 - | E5 - - - G5 - E5 - | C#5 - - - - - . .` },
    C: { ch: 'Dm Dm Gm Gm Bb Asus4 A | Dm C Bb F Gm A7 Dm', tune: `D5 - - - - - - - | A4 - - - F4 - A4 - | Bb4 - - - - - - - | G4 - - - Bb4 - D5 - | F5 - - - D5 - - - | E5 - - - D5 - - - | C#5 - - - A4 - - -
      F5 - - - - - - - | E5 - - - C5 - E5 - | D5 - - - Bb4 - D5 - | C5 - - - - - A4 - | Bb4 - - - D5 - G5 - | E5 - - - C#5 - E5 - | D5 - - - - - . .` },
    form: ['A horn', 'B horn+reed', '-C 1', 'C fiddle', 'A horn+fiddle', 'B fiddle+horn', 'C horn+reed', '-A 1', 'A flute+horn', 'B horn+fiddle'] },
  // The Pan: hardly any wave, hardly any music. Glass, thumb piano, and long gaps.
  pan: { cell: 8, beat: 2, lines: 2, gain: 1.15, soft: true,
    calm: { bass: '1...............', pluck: '1.....5.......4.' }, fight: { bass: '1.......5.......', pluck: '1...5...2...4.6.', tap: 'r...t...r...t.t.', shake: '....x...' },
    A: { ch: 'Dadd9 Dadd9 | E:D E:D | Bm7 Bm7 | A A', tune: `A5 - - - - - - - | F#5 - - - - - E5 - | G#5 - - - - - - - | B5 - - - . . . .
      F#5 - - - - - - - | D5 - - - B4 - - - | C#5 - - - - - - - | . . . . . . . .` },
    B: { ch: 'Gmaj7 Gmaj7 | Dadd9 Dadd9 | Em7 Em7 | Asus4 A', tune: `B5 - - - - - - - | D6 - - - B5 - - - | A5 - - - - - - - | . . . . F#5 - - -
      G5 - - - - - - - | E5 - - - B4 - - - | D5 - - - - - - - | C#5 - - - . . . .` },
    C: { ch: 'Bm Bm | F#m F#m | Gmaj7 Gmaj7 | E:D E:D', tune: `F#5 - - - B5 - - - | D6 - - - - - - - | C#6 - - - A5 - - - | F#5 - - - - - - -
      D5 - - - F#5 - B5 - | G5 - - - - - - - | E5 - - - G#5 - - - | B5 - - - - - . .` },
    form: ['-A 1', 'A glass', '-B 2', 'B glass', '-A 2', 'A flute', 'C glass', '-B 2', 'B flute', '-C 1', 'C glass+flute', '-A 2', 'A clar'] },
  // Largo's Deep: a slow night waltz before she arrives. Clarinet and a far piano.
  deep: { cell: 12, beat: 2, lines: 2, gain: 0.85, pluckOn: 'piano',
    calm: { bass: '1.....', pluck: '..2.3.', pad: 1 }, fight: { bass: '1...5.', pluck: '1.2.3.1.2.4.', tap: 't...t.r...t.', shake: '..x.x.', pad: 1 },
    A: { ch: 'Cm/Cm Ab/Ab | Fm/Fm G7/G7 | Cm/Eb Ab/Fm | Dm7b5/G7 Cm/Cm', tune: `G5 - - - Eb5 - | C5 - - - D5 - | Eb5 - - - C5 - | Ab4 - - - - -
      F5 - - - C5 - | Ab4 - C5 - F5 - | D5 - - - F5 - | B4 - - - - -
      Eb5 - - - G5 - | Bb5 - - - G5 - | C6 - - - Ab5 - | F5 - - - Ab5 -
      D5 - F5 - Ab5 - | G5 - F5 - D5 - | Eb5 - - - D5 - | C5 - - - . .` },
    B: { ch: 'Ab/Eb Fm/Cm | Db/Ab G7/G7 | Ab/Bb7 Eb/Cm | Fm/G7 Cm/Cm', tune: `C6 - - - Bb5 Ab5 | G5 - - - Eb5 - | Ab5 - - - F5 - | Eb5 - - - C5 -
      Db5 - - - F5 - | Ab5 - - - Eb5 - | B4 - - - D5 - | G5 - - - - -
      C6 - - - Eb6 - | D6 - Bb5 - F5 - | G5 - - - Bb5 - | Eb5 - G5 - C6 -
      Ab5 - - - F5 - | D5 - - - B4 - | C5 - - - - - | . . . . . .` },
    form: ['A clarv', 'A flute', '-B 1', 'B clar', 'A piano', 'B flute+clar', '-A 2', 'A clar+flute', 'B piano'] },
  // Madame Largo plays for herself. First movement: a concert waltz, all manners.
  nocturne: { cell: 12, beat: 2, lines: 2, gain: 1.25, pluckOn: 'piano',
    calm: { bass: '1.....', pluck: '..2.3.' }, fight: { bass: '1.....', pluck: '..5.6...4.5.', tap: 't...r.t.t.r.', shake: 'x.x.x.', pad: 1 },
    A: { ch: valseCh, tune: valse }, B: { ch: riseCh, tune: rise }, form: ['A piano', 'B piano+strings', 'A piano+strings', 'B strings+piano'] },
  // Second movement: the lid is down. The same waltz, backwards and muffled, over a tremble of strings.
  nocturne2: { cell: 12, beat: 2, lines: 2, gain: 1.15, pluckOn: 'felt',
    calm: { bass: '1.....', pluck: '..2.3.', trem: 1 }, fight: { bass: '1..1..1..11.', pluck: '1.3.2.', tap: 'tr.t.rt.r.tt', trem: 1 },
    A: { ch: backCh(valseCh), tune: back(valse) }, B: { ch: backCh(riseCh), tune: back(rise) }, form: ['A felt+clar', 'B clar+strings', 'A feltv+strings', 'B felt+clar'] },
  // Last movement: both hands. Sixteenths underneath, the waltz in octaves, everyone in.
  nocturne3: { cell: 24, beat: 4, lines: 2, gain: 1.05, pluckOn: 'piano',
    calm: { bass: '1...5...1...', pluck: '123454321234' }, fight: { bass: '1.1.5.1.1.5.', pluck: '1.3.2.4.3.5.', tap: 't.rrt.t.rrtt', shake: 'xxx.xxx.', pad: 1 },
    A: { ch: valseCh, tune: wide(valse) }, B: { ch: toccata, tune: runs(toccata, 12) }, C: { ch: riseCh, tune: wide(rise) }, form: ['B piano', 'A piano+strings', 'C strings+piano', 'B piano+strings', 'A horn+strings', 'C piano+horn'] },
  // Spindle Rock: soup on, boots off.
  harbour: { cell: 12, beat: 3, lines: 2, gain: 1.15, soft: true, drums: false,
    calm: { bass: '1.....5.....', pluck: '..1..2..3..2', shake: '...x.....x..' }, fight: { bass: '1.....5.....', pluck: '..1..2..3..2' },
    A: { ch: 'G/Em C/G | G/G D/D | Em/Em Am/C | Am/Am D/D', tune: `B4 - D5 G5 - D5 | E5 - D5 B4 - - | C5 - E5 G5 - E5 | D5 - - - . .
      B4 - D5 G5 - A5 | B5 - A5 G5 - - | A5 - F#5 D5 - E5 | F#5 - - - . .
      G5 - F#5 E5 - B4 | E5 - G5 B5 - - | A5 - G5 E5 - C5 | E5 - - - . .
      C5 - E5 A5 - G5 | E5 - C5 A4 - - | F#4 - A4 D5 - F#5 | A5 - F#5 D5 - .` },
    B: { ch: 'C/C G/G | Am/D G/G | C/Cm G/Em | Am/D7 G/G', tune: `E5 - - G5 - E5 | C5 - - E5 - - | D5 - - B4 - D5 | G4 - - - . .
      A4 - C5 E5 - C5 | D5 - - F#5 - - | G5 - F#5 G5 - A5 | B5 - - - . .
      C6 - - G5 - E5 | Eb5 - - G5 - - | D5 - - G5 - B5 | B5 - - E5 - -
      C5 - E5 A5 - E5 | F#5 - A5 C6 - A5 | G5 - - D5 - B4 | G4 - - - . .` },
    form: ['-A 1', 'A reed', 'B flute', '-A 2', 'A pluck^', 'B reed', '-B 2', 'A flute', 'B pluck^', 'A clar'] },
};

/** Cut a part into cells the band can step through. */
function part(T, P) { const m = notes(P.tune), ch = chords(P.ch); return { cells: ch.map((c, i) => ({ ch: c, n: m.slice(i * T.cell, (i + 1) * T.cell) })), notes: m, scale: new Set(m.filter((x) => x > 0).map((x) => x % 12)), lines: ch.length / T.lines }; }
export const TUNES = {};
for (const k in RAW) { const T = { ...RAW[k], parts: {} }; for (const p of ['A', 'B', 'C']) if (T[p]) { T.parts[p] = part(T, T[p]); delete T[p]; }
  T.form = T.form.map((f) => { const m = /^(-?)([ABC]) (?:(\d)|([a-z]+?)([v^]?)(?:\+([a-z]+))?)$/.exec(f); if (!m) throw new Error('form ' + f); return { part: T.parts[m[2]], lines: m[3] ? +m[3] : T.parts[m[2]].lines, lead: m[4], up: m[5] === '^' ? 12 : m[5] === 'v' ? -12 : 0, second: m[6] }; }); TUNES[k] = T; }
