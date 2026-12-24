import { describe, expect, it } from 'vitest';
import { StereoBus } from '../src/engine/bus';
import type { InstrumentEngine } from '../src/engine/instruments/instrument';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { Strip } from '../src/engine/strip';
import { normalisePatch } from '../src/song/params';
import { blankSong } from '../src/songs/blank';
import { SR } from './helpers';

/** An instrument that does this to every sample of its block. */
const machine = (each: (v: number) => number) => ({
  mods: { cutoff: 0, reso: 0, mod: 0 },
  held: [],
  onStrike: null,
  render: (L: Float32Array, R: Float32Array, off: number, n: number) => {
    for (let i = off; i < off + n; i++) [L[i], R[i]] = [each(L[i]), each(R[i])];
  },
}) as unknown as InstrumentEngine;

describe('a strip', () => {
  it('takes over notes where a slide has got to', () => {
    const synth = () => new PolySynth(SR, normalisePatch('synth', { aS: 1 }));
    const old = new Strip(SR, 'old', synth(), 1);
    old.engine.noteOn(0, 60, 1);
    old.engine.noteOn(1, 64, 1);
    old.setBend(0, 10);
    const now = new Strip(SR, 'new', synth(), 1);
    now.takeOver(old, true);
    expect(now.engine.held.map(({ note, bend }) => [note, bend])).toEqual([[60, 10], [64, 0]]);
  });

  it('keeps the machine that fades out clear of the effects of the new one', () => {
    const old = new Strip(SR, 'old', machine((v) => v + 1), 1);
    // Like a ring modulator or a chorus, it works on all that is in the block.
    const now = new Strip(SR, 'new', machine((v) => v * 100), 1);
    now.takeOver(old, true);
    const inst = { ...blankSong().instruments[0], volume: Math.SQRT1_2, pan: 0, delaySend: 0, reverbSend: 0 };
    const n = Math.round(SR * 0.05);
    const out = { L: new Float32Array(n), R: new Float32Array(n), delay: new StereoBus(), reverb: new StereoBus() };
    now.render(inst, true, new StereoBus(), out, 0, n);
    expect(Math.max(...out.L)).toBeLessThanOrEqual(1);
    expect(out.L[10]).toBeGreaterThan(0.95);
    expect(out.L[n - 1]).toBe(0);
  });
});
