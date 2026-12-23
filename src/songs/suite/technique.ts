// How the suite is written: its motif, held chords, drifting arpeggios and small imperfections.

import { EMPTY, type Pattern } from '../../song/types';
import { RIM, SHAKER, melody, off, put, type Phrase } from '../compose';

export type Four = [string, string, string, string];

/** Where each note of the motif starts and how long it lasts, in rows. */
export type Rhythm = [at: number, len: number][];
export const WALK: Rhythm = [[0, 6], [6, 10], [16, 8], [24, 18]];
export const SLOW: Rhythm = [[0, 14], [14, 22], [36, 18], [54, 26]];
export const VAST: Rhythm = [[0, 24], [24, 38], [62, 30], [92, 28]];
export const RUN: Rhythm = [[0, 3], [3, 3], [6, 6], [12, 12]];

export function motif(p: Pattern, at: number, notes: Four, rhythm: Rhythm, inst: number, track: number, vol: number) {
  const phrase = notes.map((n, i) => [at + rhythm[i][0], n, rhythm[i][1]]) as Phrase;
  // It leans on the leap and lets go of the last note.
  const lean = [-6, 6, 0, -10];
  melody(p, phrase, inst, track, vol);
  phrase.forEach(([row], i) => (p.cells[row][track].vol = Math.min(127, vol + lean[i])));
}

/** Holds chords on neighbouring tracks, one chord every `rows` rows. */
export function chords(p: Pattern, voicings: string[][], rows: number, inst: number, track: number, vol: number) {
  voicings.forEach((v, i) => v.forEach((n, t) => {
    // A note shared with the last chord is held, not struck again.
    if (i === 0 || voicings[i - 1][t] !== n) put(p, i * rows, track + t, n, inst, vol);
  }));
}

/** An arpeggio whose cell is not a divisor of the bar, so its accent drifts against the beat. */
export function drift(p: Pattern, cells: string[][], opts: { every: number; inst: number; track: number; vol: number; rest?: number[]; from?: number; to?: number }) {
  const per = p.rows / cells.length;
  let i = 0;
  for (let r = opts.from ?? 0; r < (opts.to ?? p.rows); r += opts.every, i++) {
    const cell = cells[Math.floor(r / per)];
    const k = i % cell.length;
    if (opts.rest?.includes(k)) continue;
    put(p, r, opts.track, cell[k], opts.inst, opts.vol + (k === 0 ? 0x14 : k % 2 ? -8 : 0));
  }
}

/** Releases what is still sounding from the pattern before, on tracks that start this one empty. */
export function clear(p: Pattern, ...tracks: number[]) {
  for (const t of tracks) if (p.cells[0][t].note === EMPTY) off(p, 0, t);
}

/** Cutoff moves for an instrument, spread evenly over the pattern. */
export function sweep(p: Pattern, track: number, inst: number, values: number[]) {
  const step = p.rows / values.length;
  values.forEach((v, i) => put(p, i * step, track, null, inst, -1, 'C', v));
}

/** Small, repeatable unevenness: loudness everywhere, and a tick of lateness on some tracks. */
export function human(patterns: Pattern[], loose: number[], seed: number) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const p of patterns) for (const row of p.cells) row.forEach((c, t) => {
    if (c.note < 0 || c.vol === EMPTY) return;
    c.vol = Math.max(8, Math.min(127, Math.round(c.vol + (rnd() - 0.5) * 12)));
    if (loose.includes(t) && !c.fx && rnd() < 0.35) {
      c.fx = 'D';
      c.param = 1;
    }
  });
}

/** Irregular ticks, like a counter or a cooling engine. Density runs from a to b over the pattern; rim scales the rim's loudness. */
export function ticks(p: Pattern, track: number, inst: number, a: number, b: number, vol: number, seed: number, rim = 1) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < p.rows; r++) {
    const hit = rnd() < a + ((b - a) * r) / p.rows;
    const level = vol * (0.5 + rnd() * 0.5);
    if (!hit || p.cells[r][track].note !== EMPTY) continue;
    const isRim = rnd() < 0.7;
    put(p, r, track, isRim ? RIM : SHAKER, inst, Math.round(isRim ? level * rim : level));
  }
}
