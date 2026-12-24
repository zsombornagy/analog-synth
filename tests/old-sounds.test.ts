import { describe, expect, it } from 'vitest';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { normalisePatch, type Patch } from '../src/song/params';
import old from './old-sounds.json';
import { SR, octaves, pitchOf, renderInstrument } from './helpers';

// Sounds as songs of version 0.16.1 saved them, before each synth got a character of its own, and what they sounded
// like there: the pitch of a C-4, and how loud each octave is. Vintage is at 0, because it rolls dice for every voice.
describe('sounds from old songs', () => {
  it.each(old)('$name plays as it did', ({ patch, pitch, loud }) => {
    const synth = new PolySynth(SR, normalisePatch('synth', patch as Partial<Patch>));
    synth.noteOn(0, 60, 0.9);
    const sound = renderInstrument(synth, 1.5);
    expect(Math.abs(12 * Math.log2(pitchOf(sound.subarray(SR / 2)) / pitch))).toBeLessThan(0.3);
    const now = octaves(sound);
    const loudest = Math.max(...loud);
    // What is far below the rest can not be heard, and may differ.
    loud.forEach((db, i) => db > loudest - 35 && expect(Math.abs(now[i] - db), `octave ${i + 1}: ${now[i].toFixed(1)} dB, was ${db}`).toBeLessThan(0.5));
  });
});
