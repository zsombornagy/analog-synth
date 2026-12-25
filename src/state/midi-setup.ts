/** What the MIDI keyboard, or one half of it, plays. */
export interface MidiHalf {
  /** The number of an instrument in the song, or null for the one that is selected at the moment. */
  instrument: number | null;
  /** How far its notes are moved up or down. */
  octaves: number;
}

export type MidiSide = 'left' | 'right';

/** How the MIDI keyboard is set up. It is about who is playing, not about the music, so it is not part of a song. */
export interface MidiSetup extends Readonly<Record<MidiSide, MidiHalf>> {
  readonly split: boolean;
  /** The lowest key of the right half. */
  readonly splitAt: number;
}

export const MAX_OCTAVES = 3;

const FOLLOWS: MidiHalf = { instrument: null, octaves: 0 };

/** It plays the selected instrument, as the computer keyboard does. */
export const PLAIN_MIDI: MidiSetup = { split: false, splitAt: 60, left: FOLLOWS, right: FOLLOWS };

/** Which half a key is on. Without a split, the whole keyboard is the right one. */
export const sideOf = (setup: MidiSetup, key: number): MidiSide => (setup.split && key < setup.splitAt ? 'left' : 'right');

/** The same setup after the instruments of the song got other numbers. */
export function renumber(setup: MidiSetup, newNumber: (instrument: number) => number | null): MidiSetup {
  const half = ({ instrument, octaves }: MidiHalf): MidiHalf => ({ instrument: instrument === null ? null : newNumber(instrument), octaves });
  return { ...setup, left: half(setup.left), right: half(setup.right) };
}
