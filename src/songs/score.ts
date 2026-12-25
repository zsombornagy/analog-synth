// How the classical and club pieces are written: from the first bar to the last on one long sheet,
// which is cut into patterns at the end.

import { noteName, parseNote } from '../song/notes';
import { EMPTY, NOTE_OFF, defaultFx, emptyPattern, type Instrument, type Pattern, type Song } from '../song/types';
import { melody, off, type Phrase } from './compose';

/**
 * Reads a line of notes that follow each other: "G-4/4 A-4 ./2 B-4/8 | C-5".
 * The number after the slash is the length in rows, and it stays until there is another one.
 * A dot is a rest, and G-3*4 is the same note four times. A note with ~ in front starts a quarter of a row late, if a row has 8 ticks. The bar lines are only for the eye.
 */
export function read(text: string, at = 0): Phrase {
  const phrase: Phrase = [];
  let length = 1;
  for (const word of text.split(/\s+/)) {
    if (!word || word === '|') continue;
    const [what, times = '1'] = word.split('*');
    const [name, rows] = what.split('/');
    if (rows) length = Number(rows);
    for (let i = 0; i < Number(times); i++, at += length) {
      if (name.startsWith('~')) phrase.push([at, name.slice(1), length, 'D', 2]);
      else if (name !== '.') phrase.push([at, name, length]);
    }
  }
  return phrase;
}

interface Playing {
  /** The row where the line starts. */
  at?: number;
  vol?: number;
  /** Octaves up. */
  up?: number;
  /** How much of its length a note is held, for playing short. */
  hold?: number;
}

/** Writes a line of notes on a track. */
export function play(sheet: Pattern, track: number, inst: number, text: string, { at = 0, vol = 0x60, up = 0, hold = 1 }: Playing = {}) {
  const phrase = read(text, at).map(([row, note, length, ...fx]) =>
    [row, noteName(parseNote(note) + up * 12), Math.max(1, Math.round(length * hold)), ...fx]) as Phrase;
  // The end of a note that was here before would also end a new one.
  for (const [row, , length] of phrase) for (const cells of sheet.cells.slice(row + 1, row + length)) if (cells[track].note === NOTE_OFF) cells[track].note = EMPTY;
  melody(sheet, phrase, inst, track, vol);
}

/** Makes tracks louder and softer over time. Between two points it changes evenly. */
export function shape(sheet: Pattern, tracks: number[], points: [row: number, amount: number][]) {
  sheet.cells.forEach((cells, row) => {
    const next = points.findIndex(([at]) => at > row);
    const [from, a] = points[next < 0 ? points.length - 1 : Math.max(0, next - 1)];
    const [to, b] = next < 0 ? [from + 1, a] : points[next];
    const amount = row <= from ? a : a + ((b - a) * (row - from)) / (to - from);
    for (const t of tracks) if (cells[t].vol !== EMPTY) cells[t].vol = Math.max(1, Math.min(127, Math.round(cells[t].vol * amount)));
  });
}

/**
 * Cuts the sheet into patterns. A note that goes on across a cut is written again, as a glide to itself, which is not struck again.
 * Drums are left out: they ring by themselves, and cannot glide.
 */
export function cut(sheet: Pattern, parts: [name: string, rows: number][], instruments: Instrument[] = []): Pattern[] {
  const held = sheet.cells[0].map(() => ({ note: EMPTY, inst: EMPTY, vol: EMPTY }));
  let row = 0;
  return parts.map(([name, rows]) => {
    const pattern = emptyPattern(held.length, rows, name);
    pattern.cells = sheet.cells.slice(row, row + rows).map((cells, r) => cells.map((cell, t) => {
      if (r === 0 && cell.note === EMPTY && held[t].note >= 0 && instruments[held[t].inst]?.kind !== 'drums' && !cell.fx) return { ...held[t], fx: 'G', param: 1 };
      if (cell.note !== EMPTY) held[t] = { note: cell.note, inst: cell.inst, vol: cell.vol };
      return cell;
    }));
    // The end of the piece may still sound when it starts again.
    if (row === 0) for (let t = 0; t < held.length; t++) if (pattern.cells[0][t].note === EMPTY) off(pattern, 0, t);
    row += rows;
    return pattern;
  });
}

interface Piece {
  title: string;
  bpm: number;
  /** Rows per beat. */
  lpb: number;
  /** Ticks per row. */
  tpr?: number;
  tracks: string[];
  instruments: Instrument[];
  sheet: Pattern;
  parts: [name: string, rows: number][];
  fx: Partial<Song['fx']>;
}

export function piece({ title, bpm, lpb, tpr = 6, tracks, instruments, sheet, parts, fx }: Piece): Song {
  const patterns = cut(sheet, parts, instruments);
  return {
    version: 1,
    title,
    bpm,
    lpb,
    tpr,
    tracks: tracks.map((name) => ({ name, mute: false, solo: false })),
    // Every track is a voice of its own. A synth that plays one note at a time would leave out notes when two tracks
    // share it, and join two equal notes into one.
    instruments: instruments.map((inst) => (inst.kind === 'synth' ? { ...inst, patch: { ...inst.patch, voiceMode: 0, glide: 0 } } : inst)),
    patterns,
    order: patterns.map((_, i) => i),
    fx: { ...defaultFx(), ...fx },
  };
}

/** `count` parts of the same length, named by the bars they hold. */
export const byBars = (bars: number, each: number, rowsPerBar: number): [string, number][] =>
  Array.from({ length: Math.ceil(bars / each) }, (_, i) => {
    const last = Math.min(bars, (i + 1) * each);
    return [`Bars ${i * each + 1}-${last}`, (last - i * each) * rowsPerBar];
  });
