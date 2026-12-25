// What a dance version needs besides the tune: drums, basses and chords that repeat, drawn as rows of characters.

import { NOTE_OFF, EMPTY, type Pattern } from '../../song/types';
import { parseNote } from '../../song/notes';
import { CLAP, COWBELL, CYMBAL, HAT, KICK, OPEN_HAT, SHAKER, SNARE, TOM_H, TOM_L, TOM_M, put } from '../compose';

/** How loud each character is. H and h are also an octave higher. */
const LOUD: Record<string, number> = { X: 1, x: 0.8, o: 0.6, g: 0.42, H: 1, h: 0.8 };

/** From one row up to another one, which is not included. */
export type Span = [from: number, to: number];

interface Line {
  track: number;
  inst: number;
  vol: number;
  /** For how many rows a note is held. Drums ring by themselves. */
  hold?: number;
}

/**
 * Plays a drawing over and over: one character per row, and a dot is a rest. `notes` says what is played on a row. More
 * than one note goes on the tracks next to each other.
 */
export function strike(sheet: Pattern, { track, inst, vol, hold = 0 }: Line, drawing: string, [from, to]: Span, notes: (row: number) => (string | number)[]) {
  for (let row = from; row < to; row++) {
    const c = drawing[(row - from) % drawing.length];
    if (c === '.') continue;
    notes(row).forEach((note, voice) => {
      const pitch = (typeof note === 'number' ? note : parseNote(note)) + (c === 'H' || c === 'h' ? 12 : 0);
      put(sheet, row, track + voice, pitch, inst, Math.round(vol * LOUD[c]));
      if (!hold) return;
      // Whatever comes next on the track ends it anyway.
      const end = sheet.cells[row + hold]?.[track + voice];
      if (end && end.note === EMPTY) end.note = NOTE_OFF;
      for (let r = row + 1; r < Math.min(row + hold, sheet.rows); r++) if (sheet.cells[r][track + voice].note === NOTE_OFF) sheet.cells[r][track + voice].note = EMPTY;
    });
  }
}

/** The bass note of a chord, and the three notes above it. */
export type Chords = Record<string, [bass: string, ...notes: string[]]>;

/** Which chord is on a row, for "Am E Am" with a chord every `each` rows. */
const chordOn = (book: Chords, names: string, each: number, from: number) => {
  const list = names.split(/\s+/).filter((name) => name && name !== '|');
  return (row: number) => book[list[Math.floor((row - from) / each) % list.length]];
};

/** The bass and the chords of a part. */
export function harmony(sheet: Pattern, book: Chords, names: string, each: number, span: Span, parts: { bass?: [Line, string]; chords?: [Line, string] }) {
  const on = chordOn(book, names, each, span[0]);
  if (parts.bass) strike(sheet, ...parts.bass, span, (row) => [on(row)[0]]);
  if (parts.chords) strike(sheet, ...parts.chords, span, (row) => on(row).slice(1));
}

interface Kit {
  inst: number;
  kick: number;
  clap: number;
  hats: number;
  bell: number;
}

/**
 * Four kicks to the bar. `size` 1 is the kick and quiet hats, 2 adds the clap and the open hats between the kicks, and
 * 3 the cowbell and fast hats.
 */
export function disco(sheet: Pattern, { inst, kick, clap, hats, bell }: Kit, span: Span, size: number, { claps = '....X...', bells = '..o..o....o..o..' } = {}) {
  const hit = (track: number, drum: number, drawing: string, vol: number) => strike(sheet, { track, inst, vol }, drawing, span, () => [drum]);
  // The cymbal at the end of a fill stays.
  const first = sheet.cells[span[0]];
  const cymbal = first[hats].note === CYMBAL ? first[hats] : null;
  if (cymbal) first[hats] = { ...cymbal };
  hit(kick, KICK, 'X...', 0x6a);
  hit(hats, HAT, size > 2 ? 'xgog' : 'g.x.', 0x40);
  if (size > 1) hit(hats, OPEN_HAT, '..X.', 0x44);
  if (cymbal) first[hats] = cymbal;
  if (size < 2) return;
  hit(clap, CLAP, claps, 0x60);
  hit(bell, SHAKER, 'gogo', 0x34);
  if (size > 2) hit(bell, COWBELL, bells, 0x38);
}

/** Runs down the toms into the next part, which starts with a cymbal. */
export function fill(sheet: Pattern, { inst, clap, hats }: Kit, next: number, rows = 8) {
  const drums = [SNARE, SNARE, TOM_H, TOM_H, TOM_M, TOM_M, TOM_L, TOM_L];
  for (let i = 0; i < rows; i++) put(sheet, next - rows + i, clap, drums[Math.floor((i * 8) / rows)], inst, 0x48 + Math.round((i * 32) / rows));
  put(sheet, next, hats, CYMBAL, inst, 0x50);
}

/** A snare that gets louder and faster, for the last bars before everybody comes in. */
export function roll(sheet: Pattern, { inst, clap }: Kit, [from, to]: Span) {
  for (let row = from; row < to; row++) {
    const done = (row - from) / (to - from);
    if ((row - from) % (done < 0.5 ? 4 : done < 0.75 ? 2 : 1) === 0) put(sheet, row, clap, SNARE, inst, Math.round(0x2c + done * 0x3c));
  }
}

/** Opens or closes the filter of an instrument little by little. 128 is where its knob is set. */
export function sweep(sheet: Pattern, track: number, inst: number, [from, to]: Span, start: number, end: number, every = 4) {
  for (let row = from; row <= to; row += every) {
    const cell = sheet.cells[row]?.[track];
    if (!cell || cell.fx) continue;
    const value = Math.round(start + ((end - start) * (row - from)) / (to - from));
    // The end of a note is on the same track, and has no instrument of its own.
    if (cell.note === NOTE_OFF) put(sheet, row, track, null, -1, -1, 'C', value);
    else if (cell.note === EMPTY || cell.inst === inst) put(sheet, row, track, null, inst, -1, 'C', value);
  }
}
