// Original tunes. One row of steps is one full roll of the ship, so the band
// speeds up and slows down with the sea. "-" holds a note, 0 rests.
const n = (s) => { const K = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }; const out = []; for (const w of s.trim().split(/\s+/)) { if (w === '|') continue; if (w === '.' || w === '0') { out.push(0); continue; } if (w === '-') { out.push('-'); continue; } const m = /^([A-G])([#b]?)(\d)$/.exec(w); out.push(12 * (+m[3] + 1) + K[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)); } return out; };
const D = [50, 57, 62, 66], G = [43, 55, 59, 62], A = [45, 57, 61, 64], Bm = [47, 54, 59, 62], Em = [52, 55, 59, 64], Fsm = [42, 54, 57, 61];
const Am = [45, 57, 60, 64], F = [41, 53, 57, 60], C = [48, 55, 60, 64], Gm = [43, 55, 58, 62], Dm = [50, 57, 62, 65], E7 = [40, 56, 59, 62], Bb = [46, 53, 58, 62], A7 = [45, 55, 61, 64], Cm = [48, 55, 60, 63], Fm = [41, 53, 56, 60], Ab = [44, 56, 60, 63], G7 = [43, 55, 59, 65], Eb = [51, 55, 58, 63];

export const TUNES = {
  // The Nursery: a rolling jig, four small bars to one swell.
  nursery: { steps: 24, chords: [[D, G], [D, A], [Bm, G], [Em, A], [D, G], [Fsm, Bm], [G, A], [D, D]], lead: 'reed', leadV: 0.085, second: 'flute', pat: { bass: '1..5..1..5..', pluck: '..1.2...1.3.', shake: 'x.xx.x', tap: 't..r..t.tr..', pad: false }, rest: 3,
    tune: n(`D5 - F#5 A5 - F#5 | G5 - F#5 E5 - D5 | B4 - D5 G5 - F#5 | E5 - - D5 - .
    F#5 - E5 D5 - E5 | F#5 - G5 A5 - - | A5 - G5 E5 - C#5 | E5 - - - . .
    D5 - D5 F#5 - B5 | A5 - F#5 D5 - . | B4 - D5 G5 - B5 | A5 - G5 F#5 - E5
    G5 - F#5 E5 - F#5 | G5 - B5 E5 - - | C#5 - E5 A5 - G5 | F#5 - E5 C#5 - .
    D5 - F#5 A5 - D6 | B5 - A5 F#5 - A5 | G5 - B5 D6 - B5 | A5 - - F#5 - .
    A5 - G5 F#5 - C#5 | F#5 - - A5 - - | B5 - A5 F#5 - D5 | B4 - - - . .
    G5 - F#5 G5 - A5 | B5 - G5 D5 - . | E5 - F#5 G5 - E5 | C#5 - D5 E5 - .
    D5 - A4 D5 - F#5 | E5 - F#5 D5 - - | D5 - - - - - | . . . . . .`) },
  // Chopwater: short waves, short breaths. Two bars to a roll.
  chopwater: { steps: 16, chords: [Am, G, F, G, Am, C, Dm, E7], lead: 'flute', leadV: 0.1, second: 'reed', pat: { bass: '1.1.5.1.', pluck: '.2.1.3.2', shake: 'x.x.xxx.', tap: 't.rt.tr.', pad: false }, rest: 3,
    tune: n(`A4 - C5 E5 - D5 C5 - | A4 - E5 - D5 C5 A4 -
    B4 - D5 G5 - F5 D5 - | B4 - G4 - B4 - D5 -
    C5 - A4 C5 - F5 E5 - | C5 - A5 - G5 F5 E5 -
    D5 - G5 - D5 - B4 - | G4 - A4 B4 - . . .
    A5 - G5 E5 - D5 C5 - | E5 - A5 - G5 E5 C5 -
    G5 - E5 C5 - E5 G5 - | C6 - B5 A5 - G5 E5 -
    F5 - D5 F5 - A5 G5 - | F5 - D5 - F5 E5 D5 -
    E5 - B4 E5 - D5 B4 - | G#4 - B4 - E4 - . .`) },
  // The Crossing: broad and proud, for giants.
  crossing: { steps: 24, chords: [[Dm, Bb], [C, F], [Gm, Dm], [A7, A7], [Dm, C], [Bb, F], [Gm, A7], [Dm, Dm]], lead: 'reed', leadV: 0.08, second: 'reed', pat: { bass: '1..1..5..1..', pluck: '..2..1..3..1', shake: 'x..x.x', tap: 't.tr..t..r.r', pad: true }, rest: 3,
    tune: n(`D5 - - A4 - - | D5 - E5 F5 - - | F5 - - D5 - - | Bb4 - - - . .
    E5 - - C5 - - | G4 - C5 E5 - - | F5 - - A5 - - | C5 - - - . .
    G5 - - F5 - E5 | D5 - - Bb4 - - | A4 - - D5 - - | F5 - - - . .
    E5 - - C#5 - - | A4 - - E5 - - | G5 - F5 E5 - D5 | C#5 - - - . .
    A5 - - F5 - - | D5 - F5 A5 - - | G5 - - E5 - - | C5 - - - . .
    D5 - - F5 - - | Bb5 - - A5 - G5 | A5 - - F5 - - | C5 - - - . .
    Bb4 - D5 G5 - - | Bb5 - A5 G5 - - | A5 - - G5 - - | E5 - - C#5 - .
    D5 - - A4 - - | F4 - - A4 - - | D5 - - - - - | . . . . . .`) },
  // The Pan: hardly any wave, hardly any music.
  pan: { steps: 16, chords: [[D, D], [Bm, Bm], [G, G], [Em, Em]], drums: false, lead: 'flute', leadV: 0.07, pat: { pluck: '1.......3.......', tap: 'r...t...r...t.t.', bass: '1...............' }, pluckUp: 12, pluckV: 0.11, rest: 2,
    tune: n(`A5 - - - - - - - | F#5 - - - E5 - - - | D5 - - - - - - - | . . . . . . . .
    B5 - - - - - - - | A5 - - - F#5 - - - | E5 - - - - - - - | . . . . . . . .`) },
  // Largo's Deep: a slow night waltz before she arrives.
  deep: { steps: 24, chords: [[Cm, Ab], [Fm, G7], [Cm, Eb], [Ab, G7]], lead: 'flute', leadV: 0.085, pluckOn: 'piano', pluckV: 0.1, pat: { bass: '1.....1.....', pluck: '..1.2...1.2.', tap: 't..t.rt..r..', shake: '' }, rest: 3,
    tune: n(`C5 - - Eb5 - - | G5 - - F5 - Eb5 | Eb5 - - C5 - - | Ab4 - - - . .
    F5 - - Ab5 - - | C6 - - Bb5 - Ab5 | G5 - - F5 - - | D5 - - B4 - .
    C5 - - G5 - - | Eb5 - - D5 - C5 | Bb4 - - Eb5 - - | G5 - - - . .
    Ab5 - - G5 - - | Eb5 - - C5 - - | D5 - - F5 - - | B4 - - - . .`) },
  // Madame Largo plays for herself. The left hand never stops.
  nocturne: { steps: 24, chords: [[Cm, G7], [Cm, Fm], [Ab, Eb], [Fm, G7], [Cm, G7], [Ab, Fm], [Dm, G7], [Cm, Cm]], lead: 'piano', leadV: 0.17, second: 'reed', pluckOn: 'piano', pluckV: 0.1, pat: { bass: '1..1..5..1..', pluck: '012321012321', tap: 't.rt.rt.rtrr', shake: 'x.xx.x', pad: true },
    tune: n(`G5 - - Eb5 - C5 | G5 - F5 Eb5 - D5 | B4 - - D5 - F5 | Ab5 - G5 F5 - D5
    Eb5 - G5 C6 - - | Bb5 - C6 G5 - - | Ab5 - G5 F5 - Eb5 | F5 - - C5 - .
    C6 - - Ab5 - Eb5 | C5 - Eb5 Ab5 - - | Bb5 - - G5 - Eb5 | Bb4 - - Eb5 - .
    F5 - Ab5 C6 - Ab5 | F5 - - C5 - - | B4 - D5 F5 - G5 | Ab5 - F5 D5 - B4
    C6 - - C6 - B5 | C6 - G5 Eb5 - - | D5 - F5 B5 - - | Ab5 - G5 F5 - D5
    Eb5 - Ab5 C6 - Eb6 | C6 - Ab5 Eb5 - - | F5 - Ab5 C6 - - | Ab5 - F5 C5 - .
    D5 - F5 Ab5 - F5 | D5 - - A4 - - | B4 - D5 G5 - F5 | D5 - B4 G4 - .
    C5 - Eb5 G5 - Eb5 | C5 - G4 Eb4 - - | C4 - - - - - | . . . . . .`) },
  // Spindle Rock: soup on, boots off.
  harbour: { steps: 24, chords: [[G, C], [G, D], [Em, C], [Am, D]], drums: false, lead: 'reed', leadV: 0.055, pat: { bass: '1.....5.....', pluck: '..1..2..3..2', shake: '...x.....x..' }, rest: 2,
    tune: n(`B4 - D5 G5 - D5 | E5 - D5 B4 - - | C5 - E5 G5 - E5 | D5 - - - . .
    B4 - D5 G5 - A5 | B5 - A5 G5 - - | A5 - F#5 D5 - E5 | F#5 - - - . .
    G5 - F#5 E5 - B4 | E5 - G5 B5 - - | A5 - G5 E5 - C5 | E5 - - - . .
    C5 - E5 A5 - G5 | E5 - C5 A4 - - | F#4 - A4 D5 - F#5 | E5 - D5 A4 - .`) },
};
