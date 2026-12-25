// What a club version needs besides the tune: drums, basses and chords that repeat, drawn as rows of characters, and what
// leads up to a drop, which is the moment when everything comes in.

import { NOTE_OFF, EMPTY, type Instrument, type Pattern } from '../../song/types';
import { parseNote } from '../../song/notes';
import { CLAP, CYMBAL, HAT, KICK, OPEN_HAT, SHAKER, SNARE, instrument, put } from '../compose';

/** All four pieces have the same tracks. */
export const TRACKS = ['Tune', 'Second', 'Chord 1', 'Chord 2', 'Chord 3', 'Sub', 'Bass', 'Noise', 'Kick', 'Snare', 'Clap', 'Hats', 'Cymbal'];
export const [T_TUNE, T_SECOND, T_CHORD, , , T_SUB, T_BASS, T_NOISE, T_KICK, T_SNARE, T_CLAP, T_HATS, T_CYMBAL] = TRACKS.keys();

/** How loud each character is. H and h are also an octave higher, and R and r strike twice in the row. */
const LOUD: Record<string, number> = { X: 1, x: 0.8, o: 0.6, g: 0.4, H: 1, h: 0.8, R: 1, r: 0.7 };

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
 * than one note goes on the tracks next to each other. `left` says how many rows a note may be held at most.
 */
export function strike(sheet: Pattern, { track, inst, vol, hold = 0 }: Line, drawing: string, [from, to]: Span, notes: (row: number) => (string | number)[], left: (row: number) => number = () => Infinity) {
  for (let row = from; row < to; row++) {
    const c = drawing[(row - from) % drawing.length];
    if (c === '.') continue;
    const length = Math.min(hold, left(row));
    notes(row).forEach((note, voice) => {
      const pitch = (typeof note === 'number' ? note : parseNote(note)) + (c === 'H' || c === 'h' ? 12 : 0);
      put(sheet, row, track + voice, pitch, inst, Math.round(vol * LOUD[c]), c === 'R' || c === 'r' ? 'R' : '', 3);
      if (!length) return;
      // Whatever comes next on the track ends it anyway.
      const end = sheet.cells[row + length]?.[track + voice];
      if (end && end.note === EMPTY) end.note = NOTE_OFF;
      for (let r = row + 1; r < Math.min(row + length, sheet.rows); r++) if (sheet.cells[r][track + voice].note === NOTE_OFF) sheet.cells[r][track + voice].note = EMPTY;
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

/** Parts that follow the chords: any number of basses, and the chords themselves. No note is held into another chord. */
export function harmony(sheet: Pattern, book: Chords, names: string, each: number, span: Span, parts: { bass?: [Line, string][]; chords?: [Line, string] }) {
  const on = chordOn(book, names, each, span[0]);
  const left = (row: number) => {
    let rows = 1;
    while (row + rows < span[1] && on(row + rows) === on(row)) rows++;
    return rows;
  };
  for (const part of parts.bass ?? []) strike(sheet, ...part, span, (row) => [on(row)[0]], left);
  if (parts.chords) strike(sheet, ...parts.chords, span, (row) => on(row).slice(1), left);
}

/** A drawing for each drum. */
export interface Groove {
  kick?: string;
  snare?: string;
  clap?: string;
  hats?: string;
  open?: string;
  shaker?: string;
}

/** Half as fast as it is counted: one kick and one snare to the bar. For dubstep and future bass. */
export const HALF_TIME: Groove = {
  kick: 'X.....x...o.....X..x......x..o..',
  snare: '........X...............X.......',
  clap: '........X...............X.....g.',
  hats: 'x.o.x.oox.o.xoxox.o.x.oox.xoxrrr',
};
/** The broken beat of drum and bass, in four. */
export const BREAK: Groove = {
  kick: 'X.........X.....X.o.......X..o..',
  snare: '....X..g.g..X..g....X..g.gg.X.gg',
  clap: '....X.......X.......X.......X...',
  hats: 'x.o.x.o.x.o.x.oox.o.x.oox.o.x.rr',
};
/** The same for bars of three, two of which make one round. */
export const BREAK_IN_THREE: Groove = {
  kick: 'X.........X.....X..o....',
  snare: '....X..g.g..X..g.g..X.gg',
  clap: '....X.......X.......X...',
  hats: 'x.o.x.o.x.o.x.oox.o.x.rr',
};
/** A kick on every beat. */
export const HOUSE: Groove = { kick: 'X...', clap: '....X...', hats: 'g.o.', open: '..X.', shaker: 'gogo' };

/** Plays a groove. The cymbal track is for `crash`, and for the shaker while nothing crashes. */
export function drums(sheet: Pattern, inst: number, span: Span, { kick, snare, clap, hats, open, shaker }: Groove) {
  const hit = (track: number, drum: number, vol: number, drawing?: string) => drawing && strike(sheet, { track, inst, vol }, drawing, span, () => [drum]);
  hit(T_KICK, KICK, 0x74, kick);
  hit(T_SNARE, SNARE, 0x70, snare);
  hit(T_CLAP, CLAP, 0x5c, clap);
  hit(T_HATS, HAT, 0x40, hats);
  hit(T_HATS, OPEN_HAT, 0x44, open);
  hit(T_CYMBAL, SHAKER, 0x34, shaker);
}

export const crash = (sheet: Pattern, inst: number, row: number, vol = 0x64) => put(sheet, row, T_CYMBAL, CYMBAL, inst, vol);

/** Clears the drums and basses from some rows. A moment of silence makes what follows louder. */
export function hush(sheet: Pattern, [from, to]: Span, tracks = [T_SUB, T_BASS, T_NOISE, T_KICK, T_SNARE, T_CLAP, T_HATS, T_CYMBAL]) {
  for (const cells of sheet.cells.slice(from, to)) for (const t of tracks) Object.assign(cells[t], { note: EMPTY, inst: EMPTY, vol: EMPTY, fx: '', param: 0 });
  for (const t of tracks.filter((t) => t < T_KICK)) sheet.cells[from][t].note = NOTE_OFF;
}

/** Leads up to a drop: a snare that gets louder and faster, and rising noise. */
export function build(sheet: Pattern, kit: number, noise: number, [from, to]: Span) {
  for (let row = from; row < to; row++) {
    const done = (row - from) / (to - from);
    if ((row - from) % (done < 0.5 ? 4 : done < 0.75 ? 2 : 1)) continue;
    put(sheet, row, T_SNARE, SNARE, kit, Math.round(0x28 + done * 0x44), done >= 0.875 ? 'R' : '', 3);
  }
  rise(sheet, noise, [from, to]);
}

/** Noise with a filter that opens. */
export function rise(sheet: Pattern, noise: number, [from, to]: Span) {
  put(sheet, from, T_NOISE, 'C-4', noise, 0x60);
  sweep(sheet, T_NOISE, noise, [from, to - 1], 40, 176, 2);
  if (sheet.cells[to]) sheet.cells[to][T_NOISE].note = NOTE_OFF;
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

// ── Sounds ─────────────────────────────────────────────────────────────────

const [TWIN_12, SVF_24] = [3, 5];

/**
 * The wobbling bass of dubstep. Every note opens the filter and lets it close again, so the drawing is the rhythm of the
 * wobble. Louder notes open it further. The lowest tone is left to the sub, which holds still.
 */
export const wobble = (volume: number, patch: Record<string, number> = {}): Instrument => instrument('Mudslide', volume, { reverbSend: 0.03 }, {
  osc3Oct: 0, cutoff: 110, resonance: 0.55, filterEnv: 1, keyTrack: 0.2, fA: 0.06, fD: 0.2, fS: 0.02, fR: 0.1,
  aA: 0.003, aS: 1, aR: 0.04, hpf: 90, drive: 0.85, velCutoff: 0.9, velAmp: 0.15, vintage: 0.2, ...patch,
});

/** Two saws that are a little out of tune beat against each other. This is the bass of drum and bass. */
export const reese = (volume: number, patch: Record<string, number> = {}): Instrument => instrument('Mudslide', volume, { reverbSend: 0.04 }, {
  osc2Detune: 19, osc3Wave: 0, osc3Oct: 0, osc3Detune: -17, cutoff: 480, resonance: 0.22, filterEnv: 0.2, fA: 0.08, fD: 0.9, fS: 0.6,
  aA: 0.006, aS: 1, aR: 0.06, hpf: 90, drive: 0.7, lfoRate: 0.7, lfoDelay: 0, lfoCutoff: 0.12, ...patch,
});

export const sub = (volume: number): Instrument => instrument('Earth Sub', volume, { reverbSend: 0 }, { osc1Wave: 3, osc2Oct: 0, osc2Level: 0.2, cutoff: 300, aR: 0.05, velAmp: 0.4 });

/** Wide saws for chords. They come in softly, as if the kick pushed them aside. */
export const wide = (volume: number, patch: Record<string, number> = {}): Instrument => instrument('Silver Strings', volume, { reverbSend: 0.3 }, {
  osc1Wave: 0, osc2Wave: 0, osc2Level: 0.8, osc2Detune: 14, unison: 2, spread: 0.7, chorus: 1, cutoff: 5200, resonance: 0.12, filterEnv: 0.2,
  fA: 0.03, fD: 0.3, fS: 0.6, aA: 0.02, aD: 0.4, aS: 0.85, aR: 0.12, hpf: 180, lfoPitch: 0, ...patch,
});

export const noise = (volume: number): Instrument => instrument('Silver Strings', volume, { reverbSend: 0.35 }, {
  osc1Level: 0, osc2Level: 0, noiseLevel: 1, filterType: SVF_24, cutoff: 1400, resonance: 0.45, filterEnv: 0, keyTrack: 0, aA: 0.8, aS: 1, aR: 0.25, hpf: 250, chorus: 0, lfoPitch: 0,
});

/** A harsh voice that answers the wobble. The first oscillator is bent while the second one keeps the pitch. */
export const scream = (volume: number): Instrument => instrument('Sync Signal', volume, { delaySend: 0.12, reverbSend: 0.12 }, {
  filterType: TWIN_12, cutoff: 1500, resonance: 0.35, filterEnv: 0.55, fA: 0.04, fD: 0.22, fS: 0.1, aA: 0.004, aS: 0.9, aR: 0.06, drive: 0.7, hpf: 220, lfoPitch: 0,
});
