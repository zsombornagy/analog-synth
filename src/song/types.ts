import type { InstrumentKind, Patch } from './params';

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
}

export interface Track {
  name: string;
  mute: boolean;
  solo: boolean;
}

export interface Instrument {
  name: string;
  kind: InstrumentKind;
  patch: Patch;
  volume: number; // 0..1
  pan: number; // -1..1
  delaySend: number; // 0..1
  reverbSend: number; // 0..1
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
  tracks: Track[];
  instruments: Instrument[];
  patterns: Pattern[];
  order: number[];
  fx: GlobalFx;
}

export const MAX_TRACKS = 16;
export const MAX_INSTRUMENTS = 32;
export const MAX_PATTERNS = 128;
export const MAX_ROWS = 256;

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

/** Effect commands, shown in the help panel and used by the sequencer. */
export const EFFECTS: { key: string; name: string; text: string }[] = [
  { key: '0', name: 'Arpeggio', text: '0xy: cycle the note, +x and +y semitones every tick' },
  { key: '1', name: 'Slide up', text: '1xx: bend the note up by xx/16 semitones per tick' },
  { key: '2', name: 'Slide down', text: '2xx: bend the note down by xx/16 semitones per tick' },
  { key: 'G', name: 'Glide', text: 'Gxx: glide to the new note over xx ticks, without retriggering' },
  { key: 'C', name: 'Cutoff', text: 'Cxx: shift the instrument cutoff, 80 = none, 00 = 4 octaves down, FF = 4 up' },
  { key: 'Q', name: 'Resonance', text: 'Qxx: add resonance, 00 = none, FF = maximum' },
  { key: 'M', name: 'Mod wheel', text: 'Mxx: extra vibrato depth, 00 = none' },
  { key: 'P', name: 'Pan', text: 'Pxx: instrument pan, 00 left, 80 centre, FF right' },
  { key: 'D', name: 'Delay', text: 'Dxx: start the note xx ticks late' },
  { key: 'K', name: 'Cut', text: 'Kxx: release the note after xx ticks' },
  { key: 'R', name: 'Retrigger', text: 'Rxx: retrigger the note every xx ticks' },
  { key: 'F', name: 'Tempo', text: 'Fxx: set tempo to xx BPM (hex, 20..FF)' },
];

export const EFFECT_KEYS = new Set(EFFECTS.map((e) => e.key));
