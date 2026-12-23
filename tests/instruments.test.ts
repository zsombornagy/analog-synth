import { describe, expect, it } from 'vitest';
import { DrumMachine } from '../src/engine/instruments/drums/drum-machine';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { PRESETS } from '../src/presets/factory';
import { DRUM_NAMES, SNARE } from '../src/song/drum-map';
import { DRUM_SOUNDS } from '../src/song/drum-sounds';
import { RECIPES } from '../src/engine/instruments/drums/recipes';
import { MODELS, defaultPatch, normalisePatch } from '../src/song/params';
import { SR, allFinite, peak, pitchOf, renderInstrument, rms } from './helpers';

const plain = (model: number) =>
  normalisePatch('synth', {
    model,
    osc2Level: 0,
    vintage: 0,
    lfoPitch: 0,
    cutoff: 8000,
    filterEnv: 0,
    resonance: 0,
    chorus: 0,
  });

describe('synth', () => {
  it.each(MODELS.map((m, i) => [m.name, i] as const))('%s plays in tune', (_name, model) => {
    const s = new PolySynth(SR, plain(model));
    s.noteOn(0, 57, 1); // A3 = 220 Hz
    const x = renderInstrument(s, 0.6);
    expect(pitchOf(x.subarray(SR * 0.2))).toBeCloseTo(220, -0.5);
  });

  it('releases to silence and frees its voices', () => {
    const s = new PolySynth(SR, defaultPatch('synth'));
    s.noteOn(0, 60, 1);
    s.noteOn(1, 64, 1);
    renderInstrument(s, 0.3);
    expect(s.activeVoices).toBe(2);
    s.noteOff(0);
    s.noteOff(1);
    renderInstrument(s, 3);
    expect(s.activeVoices).toBe(0);
  });

  it('a new note on the same channel releases the previous one', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { aR: 0.01 }));
    s.noteOn(0, 60, 1);
    renderInstrument(s, 0.1);
    s.noteOn(0, 67, 1);
    renderInstrument(s, 0.5);
    expect(s.activeVoices).toBe(1);
  });

  it('stacks voices in unison mode and glides in mono mode', () => {
    const uni = new PolySynth(SR, normalisePatch('synth', { voiceMode: 1, unison: 3 }));
    uni.noteOn(0, 48, 1);
    renderInstrument(uni, 0.05);
    expect(uni.activeVoices).toBe(6);

    const mono = new PolySynth(SR, { ...plain(5), voiceMode: 2, glide: 0.3 });
    mono.noteOn(0, 45, 1); // 110 Hz
    renderInstrument(mono, 0.3);
    mono.noteOn(1, 57, 1); // legato to 220 Hz: still one voice, and it slides
    const early = renderInstrument(mono, 0.05);
    const late = renderInstrument(mono, 1.5).subarray(SR);
    expect(mono.activeVoices).toBe(1);
    expect(pitchOf(early, 60, 400)).toBeLessThan(200);
    expect(pitchOf(late, 60, 400)).toBeCloseTo(220, -0.5);
  });

  it('lets go of every voice of a stack that shrank under a held note', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { voiceMode: 1, unison: 4, aR: 0.05 }));
    s.noteOn(0, 48, 1);
    renderInstrument(s, 0.1);
    expect(s.activeVoices).toBe(8);
    s.setPatch(normalisePatch('synth', { voiceMode: 1, unison: 1, aR: 0.05 }));
    s.noteOff(0);
    renderInstrument(s, 1);
    expect(s.activeVoices).toBe(0);
  });

  it('comes back to the pitch it glided to when a second note ends', () => {
    const s = new PolySynth(SR, { ...plain(5), voiceMode: 2, glide: 0.001 });
    s.noteOn(0, 45, 1);
    renderInstrument(s, 0.1);
    s.glideTo(0, 57, 0.01, 1); // up to 220 Hz
    renderInstrument(s, 0.1);
    s.noteOn(1, 64, 1);
    renderInstrument(s, 0.1);
    s.noteOff(1);
    expect(pitchOf(renderInstrument(s, 0.8).subarray(SR * 0.3), 60, 400)).toBeCloseTo(220, -0.5);
  });

  it('bends the note that is held, not the one fading before it', () => {
    const patch = { ...plain(0), aR: 4, aS: 1 };
    const fading = (bend: number) => {
      const s = new PolySynth(SR, patch);
      s.noteOn(0, 57, 1);
      renderInstrument(s, 0.2);
      s.noteOff(0);
      s.setBend(0, bend);
      s.setVelocity(0, 0.1);
      return renderInstrument(s, 0.2);
    };
    expect(fading(7)).toEqual(fading(0));
  });

  it('never runs out of voices: the oldest is stolen', () => {
    const s = new PolySynth(SR, defaultPatch('synth'));
    for (let i = 0; i < 40; i++) s.noteOn(i, 40 + i, 1);
    const x = renderInstrument(s, 0.2);
    expect(s.activeVoices).toBeLessThanOrEqual(16);
    expect(allFinite(x)).toBe(true);
  });

  it.each(PRESETS.filter((p) => p.kind === 'synth').map((p) => [p.name, p] as const))(
    'preset %s makes a clean sound',
    (_name, preset) => {
      const s = new PolySynth(SR, preset.patch);
      s.noteOn(0, 48, 0.8);
      s.noteOn(1, 55, 0.8);
      s.noteOn(2, 60, 0.8);
      const x = renderInstrument(s, 2.5, (t) => {
        if (t >= 1.5) [0, 1, 2].forEach((c) => s.noteOff(c));
      });
      expect(allFinite(x)).toBe(true);
      expect(rms(x)).toBeGreaterThan(0.003);
      expect(peak(x)).toBeLessThan(2.5);
    },
  );
});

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
