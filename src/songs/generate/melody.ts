// The tune. A song has one short idea. It is said, said again a little differently, taken higher, and answered.
// Hearing the same idea come back is most of what makes a melody sound meant.

import type { Dice } from './dice';
import { chordAt, rubs, type Chord, type Harmony } from './harmony';
import { BAR, ROWS } from './tracks';

export interface Note {
  row: number;
  note: number;
  len: number;
}

/** Two bars of rhythm: where each note starts and how long it lasts. They all leave room to breathe at the end. */
type Rhythm = [at: number, len: number][];
const RHYTHMS: Rhythm[] = [
  [[0, 6], [6, 10], [16, 10]],
  [[0, 12], [12, 4], [16, 10]],
  [[4, 4], [8, 8], [16, 12]],
  [[0, 6], [6, 10], [16, 8], [24, 5]],
  [[0, 8], [8, 4], [12, 4], [16, 12]],
  [[4, 4], [8, 4], [12, 4], [16, 12]],
  [[0, 3], [3, 3], [6, 8], [16, 10]],
  [[2, 4], [6, 6], [12, 4], [16, 10]],
  [[0, 6], [6, 6], [12, 4], [16, 4], [20, 8]],
  [[0, 4], [4, 4], [8, 8], [16, 4], [20, 8]],
  // Off the beat, and with long waits.
  [[3, 3], [6, 6], [12, 4], [19, 9]],
  [[0, 3], [6, 3], [12, 4], [16, 10]],
  [[0, 14], [16, 3], [19, 9]],
  [[6, 2], [8, 8], [22, 6]],
];

/** Steps up and down the five-note scale from where the idea starts. */
const SHAPES: Record<number, number[][]> = {
  3: [[0, 2, 1], [0, 3, 2], [2, 1, 0], [0, -1, 1], [0, 1, 3], [0, 4, 3], [3, 0, 1]],
  4: [[0, 3, 2, -1], [0, 1, 2, 4], [3, 2, 1, 0], [0, 2, 1, -1], [0, 1, 3, 2], [2, 3, 1, 0], [0, 4, 3, 1], [0, -2, 1, 0], [3, 0, 2, 1]],
  5: [[0, 1, 2, 4, 3], [0, 2, 1, 2, -1], [3, 2, 1, 2, 0], [0, 1, 3, 2, 1], [0, 0, 3, 2, 0], [4, 3, 1, 2, 0]],
};

/** What two bars of the tune do: play an idea, starting this many semitones from the middle, or rest. */
interface Phrase {
  rhythm: Rhythm;
  shape: number[];
  from: number;
  /** The end of the tune, which comes to rest. */
  last?: boolean;
}
export type Theme = (Phrase | null)[];

const CADENCES: Pick<Phrase, 'rhythm' | 'shape'>[] = [
  { rhythm: [[0, 6], [6, 18]], shape: [1, 0] },
  { rhythm: [[0, 4], [4, 4], [8, 18]], shape: [2, 1, 0] },
  { rhythm: [[0, 8], [8, 18]], shape: [-1, 0] },
  { rhythm: [[0, 24]], shape: [0] },
];

export function makeTheme(dice: Dice, higher = 0): Theme {
  const rhythm = dice.pick(RHYTHMS);
  const shape = dice.pick(SHAPES[rhythm.length]);
  // The same idea with another ending, and one that differs more but keeps the rhythm.
  const turned = [...shape.slice(0, -1), shape[shape.length - 1] + dice.pick([-2, 2])];
  const answer = dice.pick(SHAPES[rhythm.length].filter((s) => s !== shape));
  const idea = (s: number[], from: number): Phrase => ({ rhythm, shape: s, from: from + higher });
  const end: Phrase = { ...dice.pick(CADENCES), from: higher + dice.pick([-2, 0, 0]), last: true };
  return dice.pick([
    [idea(shape, 0), idea(turned, 0), idea(shape, 5), end],
    [idea(shape, 0), idea(shape, 2), idea(answer, 5), end],
    [idea(shape, 0), idea(answer, -2), idea(shape, 0), end],
    // Say it, wait, say it higher.
    [idea(shape, 0), null, idea(shape, 4), end],
  ]);
}

/** The start of the idea, twice, without its ending: a question for the opening to leave open. */
export const hint = ([first, second]: Theme): Theme => [first, null, second ?? first, null];

/** The idea once more, a wait, and then the ending, which falls on the song's last chord. */
export const farewell = (theme: Theme): Theme => [theme[0], theme[1], null, theme[3]];

const ladder = (five: number[], tonic: number) => {
  const classes = five.map((s) => (s + tonic) % 12);
  return Array.from({ length: 60 }, (_, i) => 40 + i).filter((n) => classes.includes(n % 12));
};

/** Whether a note clashes with the chord, or is just above a note its bass plays. */
const sour = (note: number, chord: Chord) => chord.voicing.some((v) => rubs(note, v)) || (note - chord.root + 120) % 12 === 1;

/** How far the tune may go below and above its middle: a range somebody could sing. */
const BELOW = 8;
const ABOVE = 11;

/** What it is worth to end the tune on the home note. */
const HOME = 2;

/** How badly a phrase sings, compared with the shape it was meant to have. Lower is better. */
function strain(notes: number[], shape: number[], before: number | null, target: number): number {
  let cost = Math.abs(notes[0] - target) * 0.5;
  // From the end of the last phrase there may be a jump, but not a huge one.
  if (before !== null) {
    const jump = Math.abs(notes[0] - before);
    cost += Math.max(0, jump - 5) * 0.8 + Math.max(0, jump - 9) * 3;
  }
  for (let i = 1; i < notes.length; i++) {
    const move = notes[i] - notes[i - 1];
    if (Math.sign(move) !== Math.sign(shape[i] - shape[i - 1])) cost += move === 0 ? 3 : 5;
    cost += Math.max(0, Math.abs(move) - 7) * 1.5;
    // After a leap, a tune wants to turn back or take a step, not leap on.
    const last = i > 1 ? notes[i - 1] - notes[i - 2] : 0;
    if (Math.abs(last) > 4 && Math.abs(move) > 4 && Math.sign(last) === Math.sign(move)) cost += 4;
    if (Math.abs(last) > 7 && Math.sign(last) === Math.sign(move)) cost += 3;
  }
  return cost;
}

/** Fits a theme to chords: of all the ways to put each phrase on notes its chords like, it takes the one that sings best. */
export function fit(theme: Theme, harmony: Harmony, five: number[], tonic: number, centre: number): Note[] {
  const steps = ladder(five, tonic).filter((n) => n >= centre - BELOW && n <= centre + ABOVE);
  const notes: Note[] = [];
  theme.forEach((phrase, i) => {
    if (!phrase) return;
    const start = i * 2 * BAR;
    const rows = phrase.rhythm.map(([at]) => start + at);
    const before = notes.length ? notes[notes.length - 1].note : null;
    let best: number[] = [];
    let least = Infinity;

    /** Tries every note that would do in each place, starting from one rung of the scale. */
    const search = (rung: number, chosen: number[], cost: number) => {
      const k = chosen.length;
      // It can only get worse from here, but for the bonus of ending at home.
      if (cost - HOME >= least) return;
      if (k === rows.length) {
        const total = cost + strain(chosen, phrase.shape, before, centre + phrase.from);
        if (total < least) [best, least] = [chosen, total];
        return;
      }
      const [at, len] = phrase.rhythm[k];
      const chord = chordAt(harmony, rows[k]);
      const wanted = steps[Math.max(0, Math.min(steps.length - 1, rung + phrase.shape[k]))];
      const final = phrase.last && k === rows.length - 1;
      const held = final || len >= 6 || at % 8 === 0;
      for (let n = Math.max(centre - BELOW, wanted - 4); n <= Math.min(centre + ABOVE, wanted + 4); n++) {
        const fits = held ? chord.stable.includes(n % 12) : steps.includes(n) && !sour(n, chord);
        if (!fits || (final && !chord.tones.includes(n % 12))) continue;
        search(rung, [...chosen, n], cost + Math.abs(n - wanted) * 0.6 - (final && n % 12 === tonic ? HOME : 0));
      }
    };
    steps.forEach((_, rung) => search(rung, [], 0));

    best.forEach((note, k) => {
      const row = rows[k];
      // A note may hang over into the next chord only if it belongs there too.
      let end = Math.min(row + phrase.rhythm[k][1], ROWS);
      for (let r = row + 1; r < end; r++) {
        const later = chordAt(harmony, r);
        if (later !== chordAt(harmony, row) && sour(note, later)) end = r;
      }
      notes.push({ row, note, len: end - row });
    });
  });
  return notes;
}

/** The places where a melody is silent for at least `least` rows. */
export function gaps(notes: Note[], least: number): { from: number; to: number }[] {
  const found: { from: number; to: number }[] = [];
  let from = 0;
  for (const n of [...notes, { row: ROWS, note: 0, len: 0 }]) {
    if (n.row - from >= least) found.push({ from, to: n.row });
    from = n.row + n.len;
  }
  return found;
}
