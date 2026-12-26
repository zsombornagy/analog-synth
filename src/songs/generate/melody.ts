// The tune. A song has one short idea. It is said, said again a little differently, taken higher, and answered.
// Hearing the same idea come back is most of what makes a melody sound meant.

import { barOf, type Meter } from '../../song/meter';
import type { Dice } from './dice';
import { chordAt, type Chord, type Harmony } from './harmony';
import type { Mood } from './moods';
import { RHYTHMS, SHAPES, cadences, type Rhythm } from './rhythms';
import { PHRASES } from './tracks';

export interface Note {
  row: number;
  note: number;
  len: number;
}

/** What two bars of the tune do: play an idea, starting this many semitones from the middle, or rest. */
interface Phrase {
  rhythm: Rhythm;
  shape: number[];
  from: number;
  /** The end of the tune, which comes to rest. */
  last?: boolean;
}
export type Theme = (Phrase | null)[];

/** With `busy`, it has at least four notes, so that there is room for the ones that pass by. */
export function makeTheme(dice: Dice, meter: Meter, busy: boolean, higher = 0): Theme {
  const rhythm = dice.pick(RHYTHMS[meter.id].filter((r) => !busy || r.length > 3));
  const shape = dice.pick(SHAPES[rhythm.length]);
  // The same idea with another ending, and one that differs more but keeps the rhythm.
  const turned = [...shape.slice(0, -1), shape[shape.length - 1] + dice.pick([-2, 2])];
  const answer = dice.pick(SHAPES[rhythm.length].filter((s) => s !== shape));
  const idea = (s: number[], from: number): Phrase => ({ rhythm, shape: s, from: from + higher });
  const end: Phrase = { ...dice.pick(cadences(2 * barOf(meter))), from: higher + dice.pick([-2, 0, 0]), last: true };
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

/** Whether a note clashes with the chord, or is just above a note its bass plays. */
const sour = (note: number, chord: Chord, { rubs }: Harmony) => chord.voicing.some((v) => rubs(note, v)) || (note - chord.bass + 120) % 12 === 1;

/** How far the tune may go below and above its middle: a range somebody could sing. */
const BELOW = 8;
const ABOVE = 11;

/** What it is worth to end the tune on the home note. */
const HOME = 2;

/** What each note is worth that the scale is known by. */
const SPICE = 0.9;
/** A note that clashes may pass by if it is no longer than this, and then moves by a step of at most so many semitones. */
const PASSING = { rows: 4, step: 3 };

/** How badly a phrase starts on a note, compared with where it was meant to and with the end of the last one. Lower is better. */
function startCost(note: number, before: number | null, target: number): number {
  let cost = Math.abs(note - target) * 0.5;
  // From the end of the last phrase there may be a jump, but not a huge one.
  if (before !== null) {
    const jump = Math.abs(note - before);
    cost += Math.max(0, jump - 5) * 0.8 + Math.max(0, jump - 9) * 3;
  }
  return cost;
}

/** How badly it sings to go on to another note, compared with the shape it was meant to have. */
function moveCost(notes: number[], note: number, shape: number[]): number {
  const i = notes.length;
  const move = note - notes[i - 1];
  let cost = Math.max(0, Math.abs(move) - 7) * 1.5;
  if (Math.sign(move) !== Math.sign(shape[i] - shape[i - 1])) cost += move === 0 ? 3 : 5;
  // After a leap, a tune wants to turn back or take a step, not leap on.
  const last = i > 1 ? notes[i - 1] - notes[i - 2] : 0;
  if (Math.abs(last) > 4 && Math.abs(move) > 4 && Math.sign(last) === Math.sign(move)) cost += 4;
  if (Math.abs(last) > 7 && Math.sign(last) === Math.sign(move)) cost += 3;
  return cost;
}

/** What a tune has to fit to. */
interface Setting {
  harmony: Harmony;
  mood: Mood;
  tonic: number;
  meter: Meter;
  /** The middle of its range. */
  centre: number;
}

/** Fits a theme to chords: of all the ways to put each phrase on notes its chords like, it takes the one that sings best. */
export function fit(theme: Theme, { harmony, mood, tonic, meter, centre }: Setting): Note[] {
  const classes = mood.tune.map((s) => (s + tonic) % 12);
  const spice = (mood.spice ?? []).map((s) => (s + tonic) % 12);
  const [lowest, highest] = [centre - BELOW, centre + ABOVE];
  const steps = Array.from({ length: highest - lowest + 1 }, (_, i) => lowest + i).filter((n) => classes.includes(n % 12));
  const bar = barOf(meter);
  const notes: Note[] = [];
  theme.forEach((phrase, i) => {
    if (!phrase) return;
    const start = i * 2 * bar;
    const rows = phrase.rhythm.map(([at]) => start + at);
    const before = notes.length ? notes[notes.length - 1].note : null;
    let best: number[] = [];
    let least = Infinity;
    /** The most that the notes still to come can win. */
    const hope = (left: number) => HOME + (spice.length ? SPICE * left : 0);

    /** How far from its shape the tune may go, in semitones. */
    let reach = 4;
    /** Tries every note that would do in each place, starting from one rung of the scale. `passing` is whether the last one clashes. */
    const search = (rung: number, chosen: number[], cost: number, passing: boolean) => {
      const k = chosen.length;
      if (k === rows.length) {
        if (cost < least) [best, least] = [chosen, cost];
        return;
      }
      if (cost - hope(rows.length - k) >= least) return;
      const [at, len] = phrase.rhythm[k];
      const chord = chordAt(harmony, rows[k]);
      const wanted = steps[Math.max(0, Math.min(steps.length - 1, rung + phrase.shape[k]))];
      const final = phrase.last && k === rows.length - 1;
      const held = final || len >= 6 || at % bar === 0 || at % bar === meter.half;
      const next = phrase.rhythm[k + 1];
      const mayPass = !held && len <= PASSING.rows && next !== undefined && next[0] - at <= PASSING.rows;
      for (let n = Math.max(lowest, wanted - reach); n <= Math.min(highest, wanted + reach); n++) {
        if (passing && (n === chosen[k - 1] || Math.abs(n - chosen[k - 1]) > PASSING.step)) continue;
        const known = spice.includes(n % 12);
        const clashes = !held && sour(n, chord, harmony);
        const fits = held ? chord.stable.includes(n % 12) : steps.includes(n) && (!clashes || (mayPass && known));
        if (!fits || (clashes && passing) || (final && !chord.tones.includes(n % 12))) continue;
        const sings = k ? moveCost(chosen, n, phrase.shape) : startCost(n, before, centre + phrase.from);
        search(rung, [...chosen, n], cost + sings + Math.abs(n - wanted) * 0.6 - (final && n % 12 === tonic ? HOME : 0) - (known ? SPICE : 0), clashes);
      }
    };
    // A few chords carry only one or two notes of their scale, and those may be further away.
    for (; !best.length && reach <= 12; reach += 4) steps.forEach((_, rung) => search(rung, [], 0, false));

    best.forEach((note, k) => {
      const row = rows[k];
      // A note may hang over into the next chord only if it belongs there too.
      let end = Math.min(row + phrase.rhythm[k][1], PHRASES * 2 * bar);
      for (let r = row + 1; r < end; r++) {
        const later = chordAt(harmony, r);
        if (later !== chordAt(harmony, row) && sour(note, later, harmony)) end = r;
      }
      notes.push({ row, note, len: end - row });
    });
  });
  return notes;
}

/** The places where a melody is silent for at least `least` rows, in a pattern of `rows`. */
export function gaps(notes: Note[], least: number, rows: number): { from: number; to: number }[] {
  const found: { from: number; to: number }[] = [];
  let from = 0;
  for (const n of [...notes, { row: rows, note: 0, len: 0 }]) {
    if (n.row - from >= least) found.push({ from, to: n.row });
    from = n.row + n.len;
  }
  return found;
}
