import type { MeterId } from './meter';
import type { InstrumentKind, Patch } from './params';
import type { Tuning } from './tuning';

/** Note values in a cell. 0..119 are MIDI notes (C-0 .. B-9). */
export const EMPTY = -1;
export const NOTE_OFF = -2;

export interface Cell {
  /** MIDI note, EMPTY, or NOTE_OFF. */
  note: number;
  /** Instrument index, or EMPTY. */
  inst: number;
  /** Velocity 0..127 (shown as hex 00..7F), or EMPTY. */
  vol: number;
  /** Effect letter, or '' for none. */
  fx: string;
  /** Effect parameter 0..255. */
  param: number;
}

export interface Pattern {
  name: string;
  rows: number;
  /** cells[row][track] */
  cells: Cell[][];
  /** In a generated song, which part of its plan this is. */
  section?: number;
}

export interface Track {
  name: string;
  mute: boolean;
  solo: boolean;
}

/** Effect commands that turn a knob chosen for each instrument. */
export const KNOB_COMMANDS = ['E', 'X', 'Y', 'Z'] as const;
export type KnobCommand = (typeof KNOB_COMMANDS)[number];

/** A named setting of all the knobs of a machine. */
export interface Sound {
  name: string;
  patch: Patch;
}

export interface Instrument {
  name: string;
  kind: InstrumentKind;
  patch: Patch;
  volume: number; // 0..1
  pan: number; // -1..1
  delaySend: number; // 0..1
  reverbSend: number; // 0..1
  /** Set by the mixer's buttons, and left out when off. */
  mute?: boolean;
  solo?: boolean;
  /** Which knob each of the free effect commands turns, by its parameter. */
  knobs?: Partial<Record<KnobCommand, string>>;
  /** In a generated song, what it is there for: 'bass', 'lead' and so on. */
  role?: string;
  /** The sounds it had on other machines, by machine, for switching back. */
  shelf?: Record<string, Sound>;
}

/** How a generated song was made, so that a part of it can be rolled again to fit the rest. */
export interface Recipe {
  /** Which generator wrote it. A later one may choose other chords for the same number. */
  version: number;
  seed: number;
  /** How many times each part has been rolled again. */
  rolls: Record<string, number>;
}

export interface GlobalFx {
  delayTime: number; // in beats
  delayFeedback: number;
  delayTone: number; // 0 dark .. 1 bright
  delayWow: number;
  delayPingPong: number; // 0/1
  reverbSize: number; // 0..1
  reverbDecay: number; // seconds
  reverbDamp: number; // 0..1
  reverbMod: number; // 0..1
  tape: number; // master saturation 0..1
  age: number; // master tape wow, flutter, softness and hiss 0..1
  master: number; // 0..1
}

export interface Song {
  version: 1;
  title: string;
  bpm: number;
  /** Rows per beat. */
  lpb: number;
  /** Ticks per row, for effects. */
  tpr: number;
  /** Left out in 4/4. It only draws the lines in the tracker. */
  meter?: MeterId;
  /** Left out if the synths are tuned like a piano. */
  tuning?: Tuning;
  tracks: Track[];
  instruments: Instrument[];
  patterns: Pattern[];
  order: number[];
  fx: GlobalFx;
  /** Only in generated songs. */
  recipe?: Recipe;
}

export const MAX_TRACKS = 16;
export const MAX_INSTRUMENTS = 32;
export const MAX_PATTERNS = 128;
export const MAX_ROWS = 256;
/** The most slots in the song order. */
export const MAX_SLOTS = 256;
/** The slowest tempo, for a song and for the F effect. */
export const MIN_BPM = 32;

export const emptyCell = (): Cell => ({ note: EMPTY, inst: EMPTY, vol: EMPTY, fx: '', param: 0 });

export const isEmptyCell = (c: Cell) => c.note === EMPTY && c.inst === EMPTY && c.vol === EMPTY && c.fx === '';

export function emptyPattern(tracks: number, rows = 64, name = ''): Pattern {
  return { name, rows, cells: Array.from({ length: rows }, () => Array.from({ length: tracks }, emptyCell)) };
}

export const defaultFx = (): GlobalFx => ({
  delayTime: 0.75,
  delayFeedback: 0.38,
  delayTone: 0.45,
  delayWow: 0.35,
  delayPingPong: 1,
  reverbSize: 0.75,
  reverbDecay: 4.5,
  reverbDamp: 0.45,
  reverbMod: 0.5,
  tape: 0.35,
  age: 0.25,
  master: 0.8,
});

/** Effect commands. `usage` is how one is written in a cell, `text` is for the help. */
export const EFFECTS: { key: string; usage: string; name: string; text: string }[] = [
  { key: '0', usage: '0xy', name: 'Arpeggio', text: 'Cycles the note, +x and +y semitones, every tick' },
  { key: '1', usage: '1xx', name: 'Slide up', text: 'Bends the note up by xx/16 semitones per tick' },
  { key: '2', usage: '2xx', name: 'Slide down', text: 'Bends the note down by xx/16 semitones per tick' },
  { key: 'G', usage: 'Gxx', name: 'Glide', text: 'Glides to the new note over xx ticks, without retriggering' },
  { key: 'C', usage: 'Cxx', name: 'Cutoff', text: 'Shifts the instrument cutoff: 80 none, 00 four octaves down, FF four up' },
  { key: 'Q', usage: 'Qxx', name: 'Resonance', text: 'Adds resonance: 00 none, FF maximum' },
  { key: 'M', usage: 'Mxx', name: 'Mod wheel', text: 'Extra vibrato depth, 00 none' },
  { key: 'P', usage: 'Pxx', name: 'Pan', text: 'Instrument pan: 00 left, 80 centre, FF right' },
  { key: 'E', usage: 'Exx', name: 'Own knob', text: 'Turns a knob that is chosen on the Synth page: 00 lowest, FF highest. X, Y and Z do the same for three others' },
  { key: 'D', usage: 'Dxx', name: 'Delay', text: 'Starts the note xx ticks late' },
  { key: 'K', usage: 'Kxx', name: 'Cut', text: 'Releases the note after xx ticks' },
  { key: 'R', usage: 'Rxx', name: 'Retrigger', text: 'Retriggers the note every xx ticks' },
  { key: 'F', usage: 'Fxx', name: 'Tempo', text: 'Sets the tempo to xx BPM (hex, 20 to FF)' },
];

export const EFFECT_KEYS = new Set([...EFFECTS.map((e) => e.key), ...KNOB_COMMANDS]);

export const isKnobCommand = (fx: string): fx is KnobCommand => (KNOB_COMMANDS as readonly string[]).includes(fx);
