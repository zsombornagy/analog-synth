// Keys, chords and how one chord moves to the next.

import { centsOf, type Tuning } from '../../song/tuning';
import type { Dice } from './dice';
import type { Borrowed, Mood } from './moods';

/** A pitch class: a note without its octave. 0 is C, 2 is D, 11 is B. */
type PitchClass = number;

export interface Chord {
  root: PitchClass;
  /** Root, third, fifth, and sometimes one more note for colour. Where the scale has no third or fifth, the nearest thing to it. */
  tones: PitchClass[];
  /** Notes a melody can rest on: those that go with what the pad, the bass and the drone hold. */
  stable: PitchClass[];
  /** Three notes for the pad, low to high. */
  voicing: number[];
  bass: number;
  /** What the bass may play besides its main note: a fifth above it, or the same note if that would rub against something. */
  second: PitchClass;
}

/** Whether two notes are so close that they sound sour when both are held, in any octave. */
type Rubs = (a: number, b: number) => boolean;

/** Four chords, each lasting `rows` rows, going round. */
export interface Harmony {
  chords: Chord[];
  rows: number;
  /** The low note that goes with all of the chords, or null if there is none. */
  drone: number | null;
  rubs: Rubs;
}

/** A chord by its step in the scale, counted from 1, or a borrowed one. */
export type Step = number | Borrowed;

/** What the chords of a song have in common. */
export interface Key {
  tonic: PitchClass;
  mood: Mood;
  tuning?: Tuning;
  /** How likely a chord is to get a fourth note. */
  richness: number;
  /** The pad plays fifths without a third. */
  open: boolean;
  /** The bass stays on the tonic wherever the chord allows it. */
  pedal: boolean;
}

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

/** Between these, in cents, an interval rubs. Three quarters of a whole tone still do. */
const [CLOSE, WIDE] = [35, 165];
/** How far a fifth may be from a pure one, in cents. */
const FIFTH_OFF = 40;

/** Measures intervals in the tuning of the song. */
class Ear {
  private readonly cents: number[];

  constructor(tuning?: Tuning) {
    this.cents = centsOf(tuning) ?? Array<number>(12).fill(0);
  }

  /** From one note up to another, without whole octaves: from 0 up to 1200 cents. */
  up(from: number, to: number): number {
    const apart = (to - from) * 100 + this.cents[mod12(to)] - this.cents[mod12(from)];
    return ((apart % 1200) + 1200) % 1200;
  }

  isHalfStep = (cents: number) => cents > CLOSE && cents < WIDE;

  rubs: Rubs = (a, b) => this.isHalfStep(this.up(a, b)) || this.isHalfStep(this.up(b, a));

  isFifth = (from: number, to: number) => mod12(to - from) === 7 && Math.abs(this.up(from, to) - 702) <= FIFTH_OFF;
}

const PAD_LOW = 50;
const PAD_HIGH = 67;
/** Bare fifths need one more note, or some of them would not fit in. */
const OPEN_HIGH = 68;
const PAD_CENTRE = 58.5;
const BASS_LOW = 31; // G-1
const DRONE_LOW = 38;

type Unvoiced = Pick<Chord, 'root' | 'tones'> & { near: PitchClass[]; colour?: PitchClass; open: boolean };

/** Every way to play the chord with three notes in the pad's range, and how good each is after the previous chord. */
function voice({ tones, colour, open }: Unvoiced, before: number[] | null, ear: Ear): number[] {
  const [root, third, fifth] = tones;
  const held = open ? [root, fifth] : tones.slice(0, 3);
  if (colour !== undefined) held.push(colour);
  const notes: number[] = [];
  for (let n = PAD_LOW; n <= (open ? OPEN_HIGH : PAD_HIGH); n++) if (held.includes(mod12(n))) notes.push(n);
  let best: number[] = [];
  let least = Infinity;
  for (const a of notes) for (const b of notes) for (const c of notes) {
    // Close notes turn to mud low down, and are lovely higher up.
    if (b - a < (a < 55 ? 4 : 2) || c - b < 2 || b - a > 9 || c - b > 9) continue;
    const classes = [a, b, c].map(mod12);
    if (open ? !classes.includes(root) || !classes.includes(fifth) : new Set(classes).size < 3 || !classes.includes(third)) continue;
    // A semitone is sour and an octave more does not help, while eleven of them, the same two notes turned over, glow.
    if (ear.isHalfStep(ear.up(a, b)) || ear.isHalfStep(ear.up(b, c)) || ear.isHalfStep(ear.up(a, c))) continue;
    const moved = before ? Math.abs(a - before[0]) + Math.abs(b - before[1]) + Math.abs(c - before[2]) : 0;
    const cost = moved
      + Math.abs((a + b + c) / 3 - PAD_CENTRE) * 1.5
      + (colour !== undefined && !classes.includes(colour) ? 6 : 0)
      // The bass has the root already.
      + (classes.includes(root) ? 1 : 0);
    if (cost < least) [best, least] = [[a, b, c], cost];
  }
  return best;
}

/** What may stand in for a third, and then for a fifth, in semitones above the root and from the best to the worst. */
const THIRDS = [4, 3, 5, 2];
const FIFTHS = { minor: [7, 8, 6, 9, 10], other: [7, 9, 8, 6, 10] };

/** One chord on a step of the scale, coloured by chance where that is safe. */
function chordOn(step: number, { tonic, mood, richness, open: wantsOpen }: Key, ear: Ear, dice: Dice): Unvoiced {
  const { scale, spice, family } = mood;
  const root = mod12(tonic + scale[step - 1]);
  const ups = scale.map((s) => mod12(s - scale[step - 1]));
  const has = (up: number) => ups.includes(up);
  const note = (up: number) => mod12(root + up);
  // Two steps up in a scale of seven notes, which decides between major and minor if there are both.
  const usual = scale.length === 7 ? mod12(scale[(step + 1) % 7] - scale[step - 1]) : 0;
  const third = usual === 3 || usual === 4 ? usual : (THIRDS.find((up) => has(up) && !ear.rubs(root, note(up))) ?? 7);
  const fifth = (third === 3 ? FIFTHS.minor : FIFTHS.other)
    .find((up) => has(up) && up !== third && !ear.rubs(note(up), note(third)) && (up !== 7 || ear.isFifth(root, note(7)))) ?? 0;
  const tones = [root, note(third), note(fifth)];
  const minor = third === 3;
  const open = wantsOpen && fifth === 7;

  const colours: PitchClass[] = [];
  // A ninth a whole step up shimmers. A half step up it only sounds wrong.
  const goodNinth = has(2) && !ear.rubs(root, note(2));
  if (family === 'familiar') {
    if (goodNinth) colours.push(note(2), note(2));
    // Major chords take a dreamy major seventh, minor ones a soft minor seventh. The third kind belongs to the blues.
    if (minor ? has(10) : has(11)) colours.push(note(minor ? 10 : 11));
  } else {
    // Whatever is in the scale. In a chord without a third, it must not get in the way of the notes that make the scale.
    const inTheWay = open ? spice!.map((s) => mod12(tonic + s)) : [];
    for (const up of [2, 5, 6, 9, 10, 11]) {
      const n = note(up);
      if (!has(up) || tones.includes(n) || ear.rubs(n, root) || inTheWay.some((s) => ear.rubs(n, s))) continue;
      colours.push(n);
      if (spice!.includes(mod12(n - tonic))) colours.push(n, n);
    }
  }
  const colour = colours.length && dice.chance(richness) ? dice.pick(colours) : undefined;
  if (colour !== undefined) tones.push(colour);

  const near = family === 'familiar'
    ? [...tones, ...(goodNinth ? [note(2)] : []), ...(minor && has(5) ? [note(5)] : [])]
    : ups.filter((up) => up === 0 || !ear.isHalfStep(ear.up(root, note(up)))).map(note);
  return { root, tones, near, colour, open };
}

/** A plain chord, without colours: those of the scale would not fit. */
function borrow({ up, minor }: Borrowed, tonic: number): Unvoiced {
  const root = mod12(tonic + up);
  const tones = [root, mod12(root + (minor ? 3 : 4)), mod12(root + 7)];
  return { root, tones, near: tones, open: false };
}

/**
 * A note that can lie under all of the chords: the home note if possible, or else the fifth. Familiar chords can also
 * float over another one, but a mode would lose its home that way.
 */
function findDrone(chords: Pick<Chord, 'voicing' | 'tones' | 'bass'>[], { tonic, mood }: Key, ear: Ear): number | null {
  const steps = [0, 7, ...(mood.family === 'familiar' ? mood.scale : [])].filter((s) => mood.scale.includes(s));
  const step = steps.find((s) => !chords.some(({ voicing, tones, bass }) => [...voicing, ...tones, bass].some((n) => ear.rubs(n, tonic + s))));
  return step === undefined ? null : above(DRONE_LOW, mod12(tonic + step));
}

/** Chords for a progression, each voiced to move as little as it can from the one before. */
export function harmonise(steps: Step[], rows: number, key: Key, dice: Dice): Harmony {
  const { tonic, pedal } = key;
  const ear = new Ear(key.tuning);
  let before: number[] | null = null;
  // The same step gets the same chord each time, or it would sound like a slip.
  const known = new Map<Step, Unvoiced>();
  const voiced = steps.map((step) => {
    if (!known.has(step)) known.set(step, typeof step === 'number' ? chordOn(step, key, ear, dice) : borrow(step, tonic));
    const { near, root, tones, colour, open } = known.get(step)!;
    const voicing = (before = voice({ near, root, tones, colour, open }, before, ear));
    const low = pedal && !tones.some((n) => ear.rubs(n, tonic)) ? tonic : root;
    return { root, tones, voicing, near, bass: above(BASS_LOW, low) };
  });
  const drone = findDrone(voiced, key, ear);
  const chords = voiced.map(({ near, ...chord }) => {
    const { bass, voicing } = chord;
    const stable = near.filter((n) => !voicing.some((v) => ear.rubs(n, v)) && !ear.isHalfStep(ear.up(bass, n)) && (drone === null || !ear.rubs(n, drone)));
    const fifth = mod12(bass + 7);
    const hasFifth = ear.isFifth(bass, fifth) && near.includes(fifth) && ![...stable, ...voicing].some((n) => ear.rubs(n, fifth));
    return { ...chord, stable, second: hasFifth ? fifth : mod12(bass) };
  });
  return { chords, rows, drone, rubs: ear.rubs };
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
