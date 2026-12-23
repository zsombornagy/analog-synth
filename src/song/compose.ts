import { parseNote } from './notes';
import { NOTE_OFF, type Pattern } from './types';

// Small helpers for writing songs in code, shared by the built-in songs.

/** The drum machine's sounds, at their normal tuning. Subtract 12 for a lower, duller hit. */
export const K = parseNote('C-4');
export const RIM = parseNote('C#4');
export const SN = parseNote('D-4');
export const CLAP = parseNote('D#4');
export const HAT = parseNote('E-4');
export const TOM_L = parseNote('F-4');
export const OHAT = parseNote('F#4');
export const TOM_M = parseNote('G-4');
export const SHAKER = parseNote('G#4');
export const TOM_H = parseNote('A-4');
export const CYM = parseNote('B-4');

/** Writes into a cell, leaving alone whatever is not given. */
export function put(p: Pattern, row: number, track: number, note: string | number | null, inst = -1, vol = -1, fx = '', param = 0) {
  const c = p.cells[row][track];
  if (note !== null) c.note = typeof note === 'number' ? note : parseNote(note);
  if (inst >= 0) c.inst = inst;
  if (vol >= 0) c.vol = vol;
  if (fx) {
    c.fx = fx;
    c.param = param;
  }
}

export const off = (p: Pattern, row: number, track: number) => {
  p.cells[row][track].note = NOTE_OFF;
};

/** A line of notes: where each starts, what it is, how many rows it lasts, and an optional effect. */
export type Phrase = [row: number, note: string, len: number, fx?: string, param?: number][];

export function melody(p: Pattern, phrase: Phrase, inst: number, track: number, vol = 0x70) {
  for (const [row, note, len, fx, param] of phrase) {
    put(p, row, track, note, inst, vol, fx ?? '', param ?? 0);
    const end = row + len;
    const next = phrase.find((x) => x[0] > row);
    if (end < p.rows && (!next || next[0] > end)) off(p, end, track);
  }
}
