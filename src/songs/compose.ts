import { findPreset } from '../presets/factory';
import { instrumentFromPreset } from '../presets/preset';
import * as DRUM from '../song/drum-map';
import { parseNote } from '../song/notes';
import { NOTE_OFF, type Instrument, type Pattern } from '../song/types';

// Small helpers for writing songs in code, shared by the built-in songs.

/** The drum machine's sounds, at their normal tuning. Subtract 12 for a lower, duller hit. */
const drum = (index: number) => parseNote('C-4') + index;
export const KICK = drum(DRUM.KICK);
export const RIM = drum(DRUM.RIM);
export const SNARE = drum(DRUM.SNARE);
export const CLAP = drum(DRUM.CLAP);
export const HAT = drum(DRUM.HAT);
export const TOM_L = drum(DRUM.TOM_L);
export const OPEN_HAT = drum(DRUM.OPEN_HAT);
export const TOM_M = drum(DRUM.TOM_M);
export const SHAKER = drum(DRUM.SHAKER);
export const TOM_H = drum(DRUM.TOM_H);
export const COWBELL = drum(DRUM.COWBELL);
export const CYMBAL = drum(DRUM.CYMBAL);

/** A preset as an instrument of a song, with some of its settings changed. */
export function instrument(name: string, volume: number, changes: Partial<Instrument> = {}, patch: Record<string, number> = {}): Instrument {
  const inst = instrumentFromPreset(findPreset(name));
  return { ...inst, volume, ...changes, patch: { ...inst.patch, ...patch } };
}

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
