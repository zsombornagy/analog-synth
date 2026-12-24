import { describe, expect, it } from 'vitest';
import { DrumMachine } from '../src/engine/instruments/drums/drum-machine';
import { RECIPES } from '../src/engine/instruments/drums/recipes';
import { DRUM_NAMES, SNARE } from '../src/song/drum-map';
import { DRUM_SOUNDS } from '../src/song/drum-sounds';
import { defaultPatch, normalisePatch } from '../src/song/params';
import { SR, allFinite, peak, renderInstrument, rms } from './helpers';

describe('drums', () => {
  it.each(DRUM_NAMES.map((name, i) => [name, i] as const))('%s sounds and dies away', (_name, k) => {
    const d = new DrumMachine(SR, defaultPatch('drums'));
    d.noteOn(0, 60 + k, 1);
    const x = renderInstrument(d, 0.3);
    expect(allFinite(x)).toBe(true);
    expect(rms(x)).toBeGreaterThan(0.002);
    renderInstrument(d, 5);
    expect(d.activeVoices).toBe(0);
  });

  it.each(DRUM_SOUNDS)('has a recipe for every $label sound', ({ id, names }) => {
    expect(RECIPES[id].length).toBe(names.length - 1);
  });

  const choices = DRUM_SOUNDS.flatMap(({ id, label, names, drums }) => names.slice(1).map((name, i) => [`${label}: ${name}`, id, i + 1, drums] as const));
  it.each(choices)('%s sounds, stays in range, and dies away with every knob up', (_name, id, value, drums) => {
    const loud = { [id]: value, kickDecay: 1.5, snareDecay: 0.8, hatDecay: 0.6, openDecay: 2, tomDecay: 1.2, percLevel: 1, kickLevel: 1, snareLevel: 1, hatLevel: 1 };
    for (const drum of drums) {
      for (const patch of [{ [id]: value }, loud]) {
        const d = new DrumMachine(SR, normalisePatch('drums', patch));
        d.noteOn(0, 60 + drum, 1);
        const x = renderInstrument(d, 1);
        expect(allFinite(x)).toBe(true);
        expect(peak(x)).toBeGreaterThan(0.02);
        expect(peak(x)).toBeLessThan(2.5);
        renderInstrument(d, 8);
        expect(d.activeVoices).toBe(0);
      }
    }
  });

  it('strikes a little differently each time', () => {
    const twice = (snareSound: number) => {
      const d = new DrumMachine(SR, normalisePatch('drums', { snareSound, snareSnappy: 0, drumRoom: 0 }));
      return [0, 1].map(() => {
        d.noteOn(0, 60 + SNARE, 1);
        return peak(renderInstrument(d, 1));
      });
    };
    const [a, b] = twice(DRUM_SOUNDS.find((s) => s.id === 'snareSound')!.names.indexOf('Scrap'));
    expect(a).not.toBe(b);
    expect(Math.abs(a / b - 1)).toBeLessThan(0.4);
  });

  it.each([0, 1, 2, 3, 4, 5])('a closed hat chokes a ringing open hat (hats %i)', (hatSound) => {
    const d = new DrumMachine(SR, normalisePatch('drums', { hatSound, openDecay: 2, drumRoom: 0 }));
    d.noteOn(0, 66, 1);
    renderInstrument(d, 0.05);
    d.noteOn(0, 64, 1);
    renderInstrument(d, 1);
    expect(d.activeVoices).toBe(0);
  });
});
