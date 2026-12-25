import { describe, expect, it } from 'vitest';
import { PLAIN_MIDI, renumber, sideOf } from '../src/state/midi-setup';

describe('the MIDI keyboard', () => {
  it('is one piece until it is split', () => {
    expect([0, 59, 60, 127].map((key) => sideOf(PLAIN_MIDI, key))).toEqual(['right', 'right', 'right', 'right']);
    const split = { ...PLAIN_MIDI, split: true };
    expect([0, 59, 60, 127].map((key) => sideOf(split, key))).toEqual(['left', 'left', 'right', 'right']);
  });

  it('stays on its instruments when those get other numbers', () => {
    const setup = { ...PLAIN_MIDI, left: { instrument: 1, octaves: -1 }, right: { instrument: 3, octaves: 0 } };
    const without1 = (i: number) => (i === 1 ? null : i > 1 ? i - 1 : i);
    expect(renumber(setup, without1)).toEqual({ ...setup, left: { instrument: null, octaves: -1 }, right: { instrument: 2, octaves: 0 } });
    expect(renumber(PLAIN_MIDI, without1)).toEqual(PLAIN_MIDI);
  });
});
