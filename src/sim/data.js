// Every tunable number for ships, parts and waters lives here.
import { DEG } from './util.js';

/** Gun elevation (radians) where the dial changes zone. */
export const LEVEL = 4.2 * DEG;
export const ROLL_MAX = 17 * DEG;     // about as far as a ship ever tips
export const zoneOf = (elev, level = LEVEL) => (elev > level ? 'sails' : elev < -level ? 'hull' : 'guns');

export const RANGE = 82;          // furthest a ball will carry
export const ARC = 34 * DEG;      // how far off the beam a rival's gun can still bear. Ours only fire straight out.
export const SHOT = 150, BIGSHOT = 120; // how fast our shot flies, in metres a second
export const BRACE_TIME = 1.5;
export const BRACE_REST = 0.9;
export const BRACE_TAKES = 1 / 3;
export const PERFECT = 0.25;
export const PATCH_COST = 3;
export const PATCH_REST = 6;      // seconds between patches while a rival is about
export const CLAIM_TIME = 6;

export const PLAYER = {
  kind: 'player', name: 'Second Helping', len: 21, beam: 6.2,
  full: 10.5, half: 5.6, turnFull: 21 * DEG, turnHalf: 32 * DEG,
  guns: 5, reload: 9, dmg: 1.25, hull: 10, sails: 12, gunHp: 10, lean: 0.34,
};

/** A duel is captain against captain, so ships take longer to sink. A wreck leaves planks for whoever is still afloat. */
export const DUELLIST = { ...PLAYER, hull: 18, planks: 18, plank: 'own' };
export const DUEL_PLANKS = 6;      // what each captain starts a round with: two patches
export const LEASH = 105;          // how far from the middle of the group before the current turns a captain back
/** One colour of sail for each captain, by seat. */
export const SEATS = [{ sail: '#fab22e', flag: '#b5402f' }, { sail: '#57bdb0', flag: '#1f1e48' }, { sail: '#f2789c', flag: '#7a2f8f' }, { sail: '#b9a4f5', flag: '#e99f38' }];

// planks: what a full claim pays on the first leg. mood: how the AI sails.
export const RIVALS = {
  snipe: { name: 'Snipe', kind: 'snipe', len: 19, beam: 4.4, speed: 9.6, turn: 27 * DEG, guns: 3, reload: 8.5, dmg: 0.72, hull: 16, sails: 13, gunHp: 9, planks: 12, part: 'needle', plank: 'snipe', dist: 34, lean: 0.3, flee: 75, sizeUp: 'Fast and thin. Hit its sails before it gets away.' },
  kettle: { name: 'Kettle', kind: 'kettle', len: 18, beam: 7.2, speed: 5.4, turn: 15 * DEG, guns: 3, reload: 9, dmg: 1.15, hull: 11, sails: 9.5, gunHp: 12, planks: 18, part: 'kettleguns', plank: 'kettle', dist: 40, lean: 0.12, armour: 0.4, boiler: true, sizeUp: 'Iron hull. A level shot into the boiler stops it.' },
  comb: { name: 'Comb Brother', kind: 'comb', len: 17, beam: 4.6, speed: 8.8, turn: 25 * DEG, guns: 2, reload: 9, dmg: 0.75, hull: 11, sails: 9, gunHp: 7, planks: 11, part: 'comb', plank: 'comb', dist: 33, lean: 0.25, sizeUp: 'They want one on each side. Use both broadsides.' },
  hush: { name: 'Hush', kind: 'hush', len: 20, beam: 5, speed: 6.4, turn: 22 * DEG, guns: 4, reload: 9.5, dmg: 0.8, hull: 11, sails: 7.5, gunHp: 5.5, planks: 22, part: 'feather', plank: 'hush', dist: 36, lean: 0.2, fog: true, sizeUp: 'It brings its own fog. Watch for the flash.' },
  bakery: { name: 'Bakery', kind: 'bakery', len: 19, beam: 7.6, speed: 6.2, turn: 17 * DEG, guns: 0, reload: 6, dmg: 0, hull: 16, sails: 12, gunHp: 6, planks: 26, part: null, plank: 'bakery', dist: 52, lean: 0.12, crates: true, sizeUp: 'Never shoots, but its crates block your path.' },
};

export const CAPTAINS = {
  snipe: { name: 'Pip Quill', ship: 'the Overnight', part: 'rocking' },
  kettle: { name: 'Mother Tannin', ship: 'the Long Simmer', part: 'iron' },
  comb: { name: 'Fine and Coarse', ship: 'the Elder Combs', part: 'comb' },
  hush: { name: 'Mister Wick', ship: 'the Said Nothing', part: 'fogbell' },
  bakery: { name: 'Dame Proofing', ship: 'the Upper Crust', part: 'dough' },
};

export const BOSS = {
  name: 'Madame Largo', kind: 'nocturne', len: 48, beam: 11, speed: 5.6, turn: 10 * DEG, guns: 10, reload: 5, dmg: 0.6,
  hull: 70, sails: 30, gunHp: 34, planks: 60, part: null, plank: 'nocturne', dist: 44, lean: 0.06, boss: true, scale: 4,
  sizeUp: 'Her keys fire in order. Listen, weave, and brace for the last notes.',
};

export const PARTS = {
  needle: { slot: 'bow', name: 'Needle ram', cost: 14, from: 'Claim a Snipe', does: 'Charge a ship at full sail to pin it in place until your next broadside.' },
  ladle: { slot: 'bow', name: 'Big ladle', cost: 10, from: 'Your own galley', does: 'Scoops floating planks from far off at full sail, and finds more in every wreck.' },
  fogbell: { slot: 'bow', name: 'Fog bell', cost: 44, from: 'Mister Wick, a Hush captain', does: 'Bracing rings it. Rivals fire wild for five seconds, then it needs twenty to settle.' },
  kettleguns: { slot: 'guns', name: 'Kettle guns', cost: 24, from: 'Claim a Kettle', does: 'Hold fire to build steam, then let go. One huge ball instead of five.' },
  comb: { slot: 'guns', name: 'Comb chain', cost: 32, from: 'Claim the Comb Brothers', does: 'High shots tear on through to a second ship if the two line up.' },
  dough: { slot: 'guns', name: 'Sourdough shot', cost: 44, from: 'Dame Proofing, a Bakery captain', does: 'Level shots gum up guns, so the next volley comes five seconds late.' },
  rocking: { slot: 'keel', name: 'Rocking keel', cost: 22, from: 'Pip Quill, a Snipe captain', does: 'Turning tips you much further. Go high or low at will, but level is harder to find.' },
  iron: { slot: 'keel', name: 'Iron belly', cost: 34, from: 'Mother Tannin, a Kettle captain', does: 'Brace in the last quarter second and the shot bounces back at them.' },
  feather: { slot: 'keel', name: 'Feather keel', cost: 38, from: 'Claim a Hush', does: 'Drop to half sail and you spin almost on the spot for two seconds.' },
};
export const SLOTS = ['bow', 'guns', 'keel'];
export const HULL_COSTS = [12, 20, 30, 42, 56, 72];

export const WATERINFO = {
  nursery: { name: 'The Nursery', line: 'Slow, even waves. Lots of time to think.', legs: [['snipe'], ['snipe'], ['snipe']], captains: ['snipe'] },
  chopwater: { name: 'Chopwater', line: 'Quick, short waves. Your window is half as long.', legs: [['snipe'], ['kettle'], ['kettle']], captains: ['kettle'] },
  crossing: { name: 'The Crossing', line: 'Two sets of waves meet. Every third roll is a giant.', legs: [['kettle'], ['comb', 'comb'], ['snipe', 'snipe']], captains: ['comb'] },
  pan: { name: 'The Pan', line: 'Dead calm. The only roll is the one you make by turning.', legs: [['hush'], ['bakery', 'snipe'], ['hush']], captains: ['hush', 'bakery'] },
  deep: { name: "Largo's Deep", line: 'Huge night swells. You lose each other in the dips.', legs: [['snipe'], ['kettle'], ['comb', 'comb']], captains: ['nocturne'] },
};
export const WATER_ORDER = ['nursery', 'chopwater', 'crossing', 'pan', 'deep'];
export const OPEN = { name: 'The Long Way Round', line: 'Every leg a different water. See how far you get.' };

/** Each leg pays half as much again as a first-leg ship. */
export const legBonus = (leg) => 1 + 0.5 * leg;
