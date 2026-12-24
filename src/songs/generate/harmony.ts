// Keys, chords and how one chord moves to the next.

import type { Dice } from './dice';

/** A pitch class: a note without its octave. 0 is C, 2 is D, 11 is B. */
type PitchClass = number;

export interface Chord {
  root: PitchClass;
  /** Root, third, fifth, and sometimes one more note for colour. */
  tones: PitchClass[];
  /** Notes a melody can rest on: those of the chord and just outside it that do not rub against the pad. */
  stable: PitchClass[];
  /** Three notes for the pad, low to high. */
  voicing: number[];
  bass: number;
}

/** Four chords, each lasting `rows` rows, going round. */
export interface Harmony {
  chords: Chord[];
  rows: number;
}

/** A chord from outside the scale: how many semitones its root is above the tonic, and whether it is a minor one. */
export interface Borrowed {
  up: number;
  minor: boolean;
}

/** A chord by its step in the scale, counted from 1, or a borrowed one. */
export type Step = number | Borrowed;

export interface Mood {
  name: string;
  /** Semitones above the tonic. */
  scale: number[];
  /** Five notes of the scale that sound good over nearly everything, for melodies. */
  five: number[];
  bpm: [number, number];
  /** Chord progressions as steps of the scale: the main one, and one for the other half of the song. */
  main: number[][];
  other: number[][];
  /** Chords from outside the scale that can take the place of one. */
  borrowed: Borrowed[];
  /** The step the drone holds. In major it is the fifth, because the tonic rubs against the V chord. */
  drone: number;
}

const MINOR_FIVE = [0, 3, 5, 7, 10];

export const MOODS: Mood[] = [
  {
    name: 'dusk',
    scale: [0, 2, 3, 5, 7, 8, 10], // natural minor
    five: MINOR_FIVE,
    bpm: [74, 90],
    main: [[1, 6, 3, 7], [1, 6, 4, 7], [1, 3, 7, 4], [1, 7, 6, 4], [1, 6, 4, 1], [1, 5, 6, 4], [1, 4, 6, 7]],
    other: [[6, 7, 1, 1], [4, 1, 6, 7], [6, 3, 7, 4], [3, 7, 4, 6], [4, 6, 3, 7]],
    // The major chord that pulls home the most, a bright one, and a dark one just above home.
    borrowed: [{ up: 7, minor: false }, { up: 5, minor: false }, { up: 1, minor: false }],
    drone: 1,
  },
  {
    name: 'road',
    scale: [0, 2, 3, 5, 7, 9, 10], // Dorian: minor, with a brighter sixth
    five: MINOR_FIVE,
    bpm: [82, 102],
    main: [[1, 3, 7, 4], [1, 7, 4, 1], [1, 4, 3, 7], [1, 5, 7, 4], [1, 4, 1, 4]],
    other: [[3, 7, 1, 4], [7, 4, 1, 1], [7, 3, 4, 1], [3, 4, 1, 7]],
    borrowed: [{ up: 8, minor: false }, { up: 7, minor: false }],
    drone: 1,
  },
  {
    name: 'home',
    scale: [0, 2, 4, 5, 7, 9, 11], // major
    five: [0, 2, 4, 7, 9],
    bpm: [74, 94],
    main: [[1, 5, 6, 4], [1, 6, 4, 5], [6, 4, 1, 5], [1, 3, 6, 4], [1, 4, 6, 5]],
    other: [[4, 1, 5, 6], [6, 5, 4, 1], [2, 4, 1, 5], [4, 6, 1, 5]],
    // The first is the sad one that so many ballads have.
    borrowed: [{ up: 5, minor: true }, { up: 10, minor: false }, { up: 8, minor: false }, { up: 4, minor: false }],
    drone: 5,
  },
  {
    name: 'night',
    scale: [0, 1, 3, 5, 7, 8, 10], // Phrygian: minor, with a dark second just above home
    five: MINOR_FIVE,
    bpm: [66, 84],
    main: [[1, 2, 1, 7], [1, 6, 2, 1], [1, 4, 2, 1], [1, 7, 6, 2], [1, 2, 3, 2]],
    other: [[6, 7, 1, 1], [4, 6, 2, 1], [3, 2, 1, 7], [6, 3, 4, 2]],
    borrowed: [{ up: 7, minor: false }, { up: 5, minor: false }],
    drone: 7, // the tonic would be right below the root of the second chord
  },
  {
    name: 'sky',
    scale: [0, 2, 4, 6, 7, 9, 11], // Lydian: major, with a raised fourth that never quite settles
    five: [0, 2, 4, 7, 9],
    bpm: [84, 112],
    main: [[1, 2, 1, 2], [1, 2, 6, 5], [1, 5, 2, 6], [6, 2, 1, 5], [1, 3, 2, 5]],
    other: [[6, 2, 3, 5], [2, 1, 5, 6], [3, 6, 2, 1], [5, 2, 6, 1]],
    borrowed: [{ up: 10, minor: false }, { up: 8, minor: false }, { up: 5, minor: true }],
    drone: 2,
  },
  {
    name: 'chase',
    scale: [0, 2, 3, 5, 7, 8, 10], // natural minor again, but fast, and staying longer on one chord
    five: MINOR_FIVE,
    bpm: [108, 124],
    main: [[1, 1, 6, 7], [1, 7, 6, 7], [1, 1, 4, 6], [1, 3, 7, 6], [1, 1, 7, 7]],
    other: [[6, 6, 7, 1], [4, 4, 1, 7], [3, 7, 6, 4], [6, 7, 5, 1]],
    borrowed: [{ up: 7, minor: false }, { up: 5, minor: false }, { up: 1, minor: false }],
    drone: 1,
  },
];

const mod12 = (n: number) => ((n % 12) + 12) % 12;

/** The note with this pitch class in the octave that starts at `low`. */
export const above = (low: number, pc: PitchClass) => low + mod12(pc - low);

/** The note with one of these pitch classes nearest to `target`. */
export function nearest(target: number, classes: PitchClass[], lean = 0): number {
  let best = target;
  let least = Infinity;
  for (let n = target - 7; n <= target + 7; n++) {
    if (!classes.includes(mod12(n))) continue;
    // Of two notes equally far away, take the one the melody was heading for.
    const cost = Math.abs(n - target) - (Math.sign(n - target) === Math.sign(lean) ? 0.1 : 0);
    if (cost < least) [best, least] = [n, cost];
  }
  return best;
}

/** Whether two notes sit a semitone apart in any octave, which sounds sour when both are held. */
export const rubs = (a: number, b: number) => mod12(a - b) === 1 || mod12(b - a) === 1;

const PAD_LOW = 50;
const PAD_HIGH = 67;
const PAD_CENTRE = 58.5;
const BASS_LOW = 31; // G-1

/** Every way to play the chord with three notes in the pad's range, and how good each is after the previous chord. */
function voice(tones: PitchClass[], before: number[] | null): number[] {
  const [, third, , colour] = tones;
  const notes: number[] = [];
  for (let n = PAD_LOW; n <= PAD_HIGH; n++) if (tones.includes(mod12(n))) notes.push(n);
  let best: number[] = [];
  let least = Infinity;
  for (const a of notes) for (const b of notes) for (const c of notes) {
    // Close notes turn to mud low down, and are lovely higher up.
    if (b - a < (a < 55 ? 4 : 2) || c - b < 2 || b - a > 9 || c - b > 9) continue;
    const classes = [a, b, c].map(mod12);
    if (new Set(classes).size < 3 || !classes.includes(third)) continue;
    // A semitone is sour and an octave more does not help, while eleven of them, the same two notes turned over, glow.
    if ([b - a, c - b, c - a].some((gap) => gap % 12 === 1)) continue;
    const moved = before ? Math.abs(a - before[0]) + Math.abs(b - before[1]) + Math.abs(c - before[2]) : 0;
    const cost = moved
      + Math.abs((a + b + c) / 3 - PAD_CENTRE) * 1.5
      + (colour !== undefined && !classes.includes(colour) ? 6 : 0)
      // The bass has the root already.
      + (classes.includes(tones[0]) ? 1 : 0);
    if (cost < least) [best, least] = [[a, b, c], cost];
  }
  return best;
}

type Unvoiced = Omit<Chord, 'voicing' | 'stable'> & { near: PitchClass[] };

/** One chord on a step of the scale, coloured by chance where that is safe. */
function chordOn(step: number, tonic: number, scale: number[], richness: number, dice: Dice): Unvoiced {
  const at = (i: number) => mod12(tonic + scale[(step - 1 + i) % 7]);
  const [root, third, fifth, seventh, ninth, fourth] = [at(0), at(2), at(4), at(6), at(1), at(3)];
  const minor = mod12(third - root) === 3;
  const colours: PitchClass[] = [];
  // A ninth a whole step up shimmers. A half step up it only sounds wrong.
  const goodNinth = mod12(ninth - root) === 2;
  if (goodNinth) colours.push(ninth, ninth);
  // Major chords take a dreamy major seventh, minor ones a soft minor seventh. The third kind belongs to the blues.
  if (minor || mod12(seventh - root) === 11) colours.push(seventh);
  const tones = [root, third, fifth];
  if (colours.length && dice.chance(richness)) tones.push(dice.pick(colours));
  const near = [...tones, ...(goodNinth ? [ninth] : []), ...(minor ? [fourth] : [])];
  return { root, tones, near, bass: above(BASS_LOW, root) };
}

/** A plain chord, without colours: those of the scale would not fit. */
function borrow({ up, minor }: Borrowed, tonic: number): Unvoiced {
  const root = mod12(tonic + up);
  const tones = [root, mod12(root + (minor ? 3 : 4)), mod12(root + 7)];
  return { root, tones, near: tones, bass: above(BASS_LOW, root) };
}

/** Chords for a progression, each voiced to move as little as it can from the one before. */
export function harmonise(steps: Step[], rows: number, tonic: number, scale: number[], richness: number, dice: Dice): Harmony {
  let before: number[] | null = null;
  // The same step gets the same chord each time, or it would sound like a slip.
  const known = new Map<Step, Unvoiced>();
  const chords = steps.map((step) => {
    if (!known.has(step)) known.set(step, typeof step === 'number' ? chordOn(step, tonic, scale, richness, dice) : borrow(step, tonic));
    const { near, ...chord } = known.get(step)!;
    const voicing = (before = voice(chord.tones, before));
    return { ...chord, voicing, stable: near.filter((n) => !voicing.some((v) => rubs(n, v))) };
  });
  return { chords, rows };
}

export const chordAt = (h: Harmony, row: number): Chord => h.chords[Math.floor(row / h.rows) % h.chords.length];

/** Where each chord of a pattern starts. */
export function changes(h: Harmony, rows: number): { row: number; chord: Chord; next: Chord }[] {
  return Array.from({ length: Math.ceil(rows / h.rows) }, (_, i) => ({
    row: i * h.rows,
    chord: chordAt(h, i * h.rows),
    next: chordAt(h, (i + 1) * h.rows),
  }));
}
