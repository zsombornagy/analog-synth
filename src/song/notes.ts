import { EMPTY, NOTE_OFF } from './types';

const NAMES = ['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'];

/** Lowest and highest notes the tracker shows: C-0 .. B-8 (MIDI 12..119, middle C = C-4 = 60). */
export const MIN_NOTE = 12;
export const MAX_NOTE = 119;

export function noteName(n: number): string {
  if (n === EMPTY) return '···';
  if (n === NOTE_OFF) return '===';
  return NAMES[n % 12] + (Math.floor(n / 12) - 1);
}

/** The name of a key without its octave, from 0 for C. */
export const keyName = (key: number) => NAMES[key].replace('-', '');

/** Parses "C-4", "C#4", "Db4", "c4" into a MIDI note number. */
export function parseNote(s: string): number {
  const m = /^([A-Ga-g])([-#b]?)(-?\d)$/.exec(s.trim());
  if (!m) throw new Error(`Not a note: ${s}`);
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1].toUpperCase() as 'C'];
  const acc = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
  return (Number(m[3]) + 1) * 12 + base + acc;
}

export const hex2 = (v: number) => (v < 0 ? '··' : v.toString(16).toUpperCase().padStart(2, '0'));

/**
 * Computer keyboard as a piano, the tracker way: Z..M is the lower octave
 * (S, D, G, H, J black keys), Q..U the upper one (2, 3, 5, 6, 7), then I, O, P on.
 */
export const KEY_TO_SEMI: Record<string, number> = {
  KeyZ: 0, KeyS: 1, KeyX: 2, KeyD: 3, KeyC: 4, KeyV: 5, KeyG: 6, KeyB: 7, KeyH: 8, KeyN: 9, KeyJ: 10, KeyM: 11,
  Comma: 12, KeyL: 13, Period: 14, Semicolon: 15, Slash: 16,
  KeyQ: 12, Digit2: 13, KeyW: 14, Digit3: 15, KeyE: 16, KeyR: 17, Digit5: 18, KeyT: 19, Digit6: 20, KeyY: 21,
  Digit7: 22, KeyU: 23, KeyI: 24, Digit9: 25, KeyO: 26, Digit0: 27, KeyP: 28,
};
