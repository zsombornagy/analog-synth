import { describe, expect, it } from 'vitest';
import { DrumMachine } from '../src/engine/instruments/drums/drum-machine';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { PRESETS } from '../src/presets/factory';
import { DRUM_NAMES, SNARE } from '../src/song/drum-map';
import { DRUM_SOUNDS } from '../src/song/drum-sounds';
import { RECIPES } from '../src/engine/instruments/drums/recipes';
import { FILTERS, MODELS, defaultPatch, normalisePatch } from '../src/song/params';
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

/** How strong one frequency is in a sound. */
function strength(x: Float32Array, hz: number) {
  let [a, b] = [0, 0];
  x.forEach((v, i) => {
    a += v * Math.cos((2 * Math.PI * hz * i) / SR);
    b += v * Math.sin((2 * Math.PI * hz * i) / SR);
  });
  return Math.hypot(a, b) / x.length;
}

describe('synth', () => {
  it.each(MODELS.map((m, i) => [m.name, i] as const))('%s plays in tune', (_name, model) => {
    const s = new PolySynth(SR, plain(model));
    s.noteOn(0, 57, 1); // A3 = 220 Hz
    const x = renderInstrument(s, 0.6);
    expect(pitchOf(x.subarray(SR * 0.2))).toBeCloseTo(220, -0.5);
  });

  it('plays two waves from one oscillator, which never drift apart', () => {
    // How much the loudness of the held sound moves, from one fifth of a second to the next.
    const swing = (values: Record<string, number>) => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(3), vintage: 1, aS: 1, ...values }));
      s.noteOn(0, 57, 1);
      const x = renderInstrument(s, 3);
      const levels = Array.from({ length: 12 }, (_, i) => rms(x, SR / 2 + i * 9600, SR / 2 + (i + 1) * 9600));
      return Math.max(...levels) / Math.min(...levels);
    };
    expect(swing({ osc1Pulse: 0.8 })).toBeLessThan(1.02);
    expect(swing({ osc2Level: 0.8, osc2Wave: 1 })).toBeGreaterThan(1.1);
  });

  describe('Heirloom bends oscillator A', () => {
    const play = (values: Record<string, number>, seconds = 1) => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), aS: 1, fS: 1, fD: 0.05, ...values }));
      s.noteOn(0, 57, 1);
      return renderInstrument(s, seconds);
    };
    const settled = (values: Record<string, number>) => play(values).subarray(SR / 2);

    it('from B, which it follows when they are in sync', () => {
      const values = { osc2Sync: 1, osc2Detune: 0, envPitch: 0.5 };
      // Nine semitones up from the envelope, and back at the pitch of B with sync on.
      expect(pitchOf(settled({ ...values, osc2Sync: 0 }))).toBeCloseTo(220 * 2 ** (9 / 12), -1);
      expect(pitchOf(settled(values))).toBeCloseTo(220, -0.5);
      // Elsewhere 2 follows 1, so 1 is free to go.
      expect(pitchOf(settled({ ...values, model: 4 }))).toBeCloseTo(220 * 2 ** (9 / 12), -1);
    });

    it('from the envelope, in both directions', () => {
      expect(pitchOf(settled({ envPitch: -0.5 }))).toBeCloseTo(220 * 2 ** (-9 / 12), -1);
      const thin = (envPW: number) => settled({ osc1Wave: 1, envPW }).reduce((n, v) => n + (v > 0 ? 1 : 0), 0) / (SR / 2);
      expect(thin(0.8)).toBeGreaterThan(thin(0) + 0.1);
      expect(thin(-0.8)).toBeLessThan(thin(0) - 0.1);
    });

    it('from its own pitch on every note, wherever the last sweep stopped', () => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), voiceMode: 2, aS: 1, aR: 0.02, envPitch: 1, fA: 0.5, fS: 1, fR: 10 }));
      const start = () => {
        s.noteOn(0, 57, 1);
        const x = renderInstrument(s, 0.05).subarray(SR / 100);
        renderInstrument(s, 1);
        s.noteOff(0);
        renderInstrument(s, 1);
        return pitchOf(x);
      };
      const first = start();
      expect(start()).toBeCloseTo(first, -1.5);
    });

    it('without leaving its wave on the highest notes', () => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), aS: 1, fS: 1, osc1Oct: 2, envPitch: 1, xmod: 1, osc2Wave: 1, osc2PW: 0.05 }));
      s.noteOn(0, 84, 1);
      const { osc1 } = (s as unknown as { voices: { active: boolean; osc1: { phase: number } }[] }).voices.find((v) => v.active)!;
      const phases = Array.from({ length: 2000 }, () => (renderInstrument(s, 1 / SR), osc1.phase));
      expect(Math.min(...phases)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...phases)).toBeLessThan(1);
    });

    it('and its filter and width from B, even when B is not heard itself', () => {
      const plainTone = settled({ osc1Wave: 1, cutoff: 1500, osc2Semi: 7 });
      const differs = (values: Record<string, number>) => {
        const x = settled({ osc1Wave: 1, cutoff: 1500, osc2Semi: 7, ...values });
        return rms(x.map((v, i) => v - plainTone[i])) / rms(plainTone);
      };
      expect(differs({})).toBe(0);
      expect(differs({ xmodCut: 0.5 })).toBeGreaterThan(0.1);
      expect(differs({ xmodPW: 0.5 })).toBeGreaterThan(0.1);
    });
  });

  describe('Cinema has two layers', () => {
    const synth = (values: Record<string, number>) => new PolySynth(SR, normalisePatch('synth', { ...plain(0), layers: 1, osc2Level: 0.8, aS: 1, a2S: 1, a2A: 0.001, ...values }));
    const play = (values: Record<string, number>, seconds = 1) => {
      const s = synth(values);
      s.noteOn(0, 57, 1);
      return renderInstrument(s, seconds);
    };

    it('the second with an amplifier of its own', () => {
      const x = play({ osc1Level: 0, a2A: 1.5 }, 2);
      expect(rms(x.subarray(0, SR / 10))).toBeLessThan(rms(x.subarray(SR * 1.8)) * 0.1);
      expect(rms(play({ osc1Level: 0, a2A: 1.5, layers: 0 }).subarray(0, SR / 10))).toBeGreaterThan(0.05);
    });

    it('the second with filters of its own', () => {
      const low = { osc1Level: 0, cutoff: 100, keyTrack: 0 };
      const open = rms(play({ ...low, cutoff2: 8000 }));
      expect(rms(play({ ...low, cutoff2: 100 }))).toBeLessThan(open * 0.5);
      expect(rms(play({ ...low, cutoff2: 8000, hpf2: 2000 }))).toBeLessThan(open * 0.5);
    });

    it('and a note lasts until both have faded', () => {
      const s = synth({ aR: 0.02, a2R: 1 });
      s.noteOn(0, 57, 1);
      renderInstrument(s, 0.2);
      s.noteOff(0);
      renderInstrument(s, 0.2);
      expect(s.activeVoices).toBe(1);
      renderInstrument(s, 3);
      expect(s.activeVoices).toBe(0);
    });

    it('and no old notes come back when the second is switched on', () => {
      const values = { layers: 0, aR: 0.02, a2R: 5 };
      const s = synth(values);
      s.noteOn(0, 57, 1);
      renderInstrument(s, 0.2);
      s.noteOff(0);
      renderInstrument(s, 0.5);
      s.setPatch(normalisePatch('synth', { ...plain(0), ...values, layers: 1 }));
      expect(s.activeVoices).toBe(0);
      expect(peak(renderInstrument(s, 0.2))).toBe(0);
    });

    it('and a note that rings on keeps them when the filters are shared again', () => {
      const values = { aR: 0.02, a2R: 2, osc1Level: 0 };
      const s = synth(values);
      s.noteOn(0, 57, 1);
      renderInstrument(s, 0.3);
      s.noteOff(0);
      renderInstrument(s, 0.5);
      s.setPatch(normalisePatch('synth', { ...plain(0), ...values, osc2Level: 0.8, layers: 0 }));
      expect(rms(renderInstrument(s, 0.1))).toBeGreaterThan(0.005);
      renderInstrument(s, 8);
      expect(s.activeVoices).toBe(0);
      // The next note is played with what is set now.
      s.noteOn(0, 57, 1);
      renderInstrument(s, 0.1);
      s.noteOff(0);
      renderInstrument(s, 0.3);
      expect(s.activeVoices).toBe(0);
    });

    it('and a sine that adds to the lowest tone of every wave', () => {
      for (const wave of [0, 1]) {
        const [without, half] = [0, 0.5].map((sine1) => strength(play({ osc1Wave: wave, osc2Level: 0, cutoff: 18000, vintage: 0, sine1 }, 2).subarray(SR), 220));
        expect(half).toBeGreaterThan(without * 1.2);
      }
    });

    it('and a sine that stays pure in sync', () => {
      // Heirloom's A follows B, elsewhere 2 follows 1.
      for (const [model, sine] of [[1, 'sine1'], [0, 'sine2']] as const) {
        const x = play({ model, vintage: 0, osc1Level: 0, osc2Level: 0, osc2Sync: 1, osc2Semi: model ? 0 : 7, osc2Detune: 0, envPitch: model ? 0.5 : 0, fS: 1, [sine]: 1 }, 2).subarray(SR);
        const pure = strength(x, 220);
        expect(pure).toBeGreaterThan(0.05);
        for (const k of [2, 3, 5]) expect(strength(x, 220 * k)).toBeLessThan(pure * 0.01);
      }
    });

    it('and a sine that goes around a closed filter', () => {
      const shut = { cutoff: 30, keyTrack: 0, hpf: 2000, osc2Level: 0 };
      expect(rms(play(shut))).toBeLessThan(0.01);
      const x = play({ ...shut, sine1: 1 });
      expect(rms(x)).toBeGreaterThan(0.05);
      expect(pitchOf(x.subarray(SR / 2))).toBeCloseTo(220, -0.5);
    });
  });

  it('has a ring modulator that splits a tone in two, and leaves it alone when it is down', () => {
    const at = (x: Float32Array, hz: number) => {
      let [a, b] = [0, 0];
      x.forEach((v, i) => {
        a += v * Math.cos((2 * Math.PI * hz * i) / SR);
        b += v * Math.sin((2 * Math.PI * hz * i) / SR);
      });
      return Math.hypot(a, b) / x.length;
    };
    const play = (values: Record<string, number>) => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(0), layers: 0, osc1Wave: 3, cutoff: 18000, vintage: 0, aS: 1, ...values }));
      s.noteOn(0, 57, 1);
      return renderInstrument(s, 2).subarray(SR);
    };
    const [dry, wet] = [play({}), play({ ringMix: 1, ringSpeed: 100 })];
    expect(at(wet, 220)).toBeLessThan(at(dry, 220) * 0.02);
    for (const hz of [120, 320]) expect(at(wet, hz)).toBeGreaterThan(at(dry, 220) * 0.5);
    expect([...play({ ringSpeed: 1000 })]).toEqual([...dry]);
  });

  it('sweeps the ring modulator on every note of a melody, but not on the notes of a chord', () => {
    const values = { ...plain(0), layers: 0, osc1Wave: 3, cutoff: 18000, vintage: 0, aS: 1, ringMix: 1, ringSpeed: 100, ringEnv: 1, ringA: 0.001, ringD: 0.3 };
    // How much of the settled ring tone is there right after a second note.
    const second = (ch: number) => {
      const s = new PolySynth(SR, normalisePatch('synth', values));
      s.noteOn(0, 57, 1);
      renderInstrument(s, 1);
      s.noteOn(ch, 57, 1);
      return strength(renderInstrument(s, 0.1), 320);
    };
    expect(second(0)).toBeLessThan(second(1) * 0.3);
  });

  it('has a third oscillator, with a pitch of its own', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { ...plain(5), osc1Level: 0, osc3Level: 1, osc3Wave: 3, osc3Oct: 1, osc3Semi: 7, osc3Detune: 0, aS: 1 }));
    s.noteOn(0, 45, 1);
    expect(pitchOf(renderInstrument(s, 1).subarray(SR / 2))).toBeCloseTo(110 * 2 ** (19 / 12), -0.5);
  });

  it('stays below the highest pitch there is, on every oscillator', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { ...plain(5), osc2Level: 1, osc2Oct: 2, osc2Semi: 12, osc3Level: 1, osc3Oct: 2, osc3Semi: 12, aS: 1 }));
    s.noteOn(0, 119, 1);
    renderInstrument(s, 0.5);
    const { osc2, osc3 } = (s as unknown as { voices: Record<'osc2' | 'osc3', { phase: number }>[] }).voices[0];
    expect(osc2.phase).toBeLessThan(1);
    expect(osc3.phase).toBeLessThan(1);
  });

  it.each([36, 48, 60])('plays nothing below note %i with feedback', (note) => {
    const f = 440 * 2 ** ((note - 69) / 12);
    for (const cutoff of [150, 600]) {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(5), osc3Level: 0, vintage: 0, aS: 1, cutoff, feedback: 1 }));
      s.noteOn(0, note, 1);
      const x = renderInstrument(s, 1.5).subarray(SR / 2).map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SR)));
      const below = Math.max(...Array.from({ length: Math.floor(f * 0.9) - 15 }, (_, i) => strength(x, 15 + i)));
      expect(below).toBeLessThan(strength(x, f) * 0.1);
    }
  });

  it.each(FILTERS.map((name, filterType) => ({ name, filterType })))('plays no note of its own with feedback through $name', ({ filterType }) => {
    for (const slope of [0, 1]) {
      for (const resonance of [0, 0.4, 0.8]) {
        const s = new PolySynth(SR, normalisePatch('synth', { ...plain(5), osc1Level: 0, osc3Level: 0, noiseLevel: 0.001, aS: 1, cutoff: 600, filterType, slope, resonance, feedback: 1 }));
        s.noteOn(0, 45, 1);
        expect(rms(renderInstrument(s, 0.8).subarray(SR / 2))).toBeLessThan(0.002);
      }
    }
  });

  it('is thicker with feedback, but never runs away or rings on', () => {
    const play = (feedback: number, resonance: number, cutoff: number) => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(5), osc2Level: 1, osc3Level: 1, noiseLevel: 0.2, drive: 1, aS: 1, aR: 0.05, feedback, resonance, cutoff }));
      s.noteOn(0, 33, 1);
      const held = renderInstrument(s, 1);
      s.noteOff(0);
      renderInstrument(s, 0.5);
      return { held, voices: s.activeVoices };
    };
    for (const resonance of [0, 1]) {
      for (const cutoff of [60, 600, 12000]) {
        const { held, voices } = play(1, resonance, cutoff);
        expect(allFinite(held)).toBe(true);
        expect(peak(held)).toBeLessThan(2);
        expect(voices).toBe(0);
      }
    }
    expect(rms(play(0.5, 0.2, 600).held)).toBeGreaterThan(rms(play(0, 0.2, 600).held));
  });

  it('has voices that are each off in their own way, and stay that way', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), vintage: 1, aS: 0, aD: 0.1, aR: 0.02 }));
    const brightness = Array.from({ length: 32 }, (_, i) => {
      s.noteOn(0, 57, 1);
      const x = renderInstrument(s, 0.05);
      s.noteOff(0);
      renderInstrument(s, 0.15);
      const edges = x.map((v, k) => (k ? v - x[k - 1] : 0));
      return [i % 16, rms(edges) / rms(x)] as const;
    });
    const of = (voice: number) => brightness.filter(([v]) => v === voice).map(([, b]) => b);
    const all = brightness.map(([, b]) => b);
    const between = Math.max(...all) - Math.min(...all);
    const within = Array.from({ length: 16 }, (_, v) => Math.abs(of(v)[0] - of(v)[1])).reduce((a, b) => a + b) / 16;
    expect(within).toBeLessThan(between * 0.35);
    expect(within).toBeGreaterThan(0);
  });

  it('varies repeated notes of a single voice as much as those of many', () => {
    const spread = (voiceMode: number) => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), voiceMode, vintage: 1, aS: 0, aD: 0.1, aR: 0.02 }));
      const all = Array.from({ length: 48 }, () => {
        s.noteOn(0, 57, 1);
        const x = renderInstrument(s, 0.05);
        s.noteOff(0);
        renderInstrument(s, 0.15);
        return Math.log(rms(x.map((v, k) => (k ? v - x[k - 1] : 0))) / rms(x));
      });
      const mean = all.reduce((a, b) => a + b) / all.length;
      return Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length);
    };
    expect(spread(2)).toBeGreaterThan(spread(0) * 0.6);
  });

  it('has a sub without false tones', () => {
    const s = new PolySynth(SR, { ...plain(3), osc1Level: 0, subLevel: 1, cutoff: 18000 });
    s.noteOn(0, 93, 1); // The sub is at 880 Hz.
    const x = renderInstrument(s, 1.5).subarray(SR * 0.5);
    // Its own tones are at 880 Hz times 1, 3, 5... Anything at 2 or between is folded back.
    const at = (hz: number) => {
      let [a, b] = [0, 0];
      x.forEach((v, i) => {
        const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / x.length);
        a += v * hann * Math.cos((2 * Math.PI * hz * i) / SR);
        b += v * hann * Math.sin((2 * Math.PI * hz * i) / SR);
      });
      return Math.hypot(a, b);
    };
    // The 29th would be at 25,520 Hz, which folds down to 22,480; the 53rd to 1,360.
    expect(at(1360)).toBeLessThan(at(880) * 0.003);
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

  it('keeps the gentle filter of songs from before the slope switch, and shows it as gentle', () => {
    const old = normalisePatch('synth', { model: 2, filterType: 2 });
    expect([FILTERS[old.filterType], old.slope]).toEqual(['SVF 24', 1]);
    // Someone who picks the SVF 12 today keeps it.
    expect(FILTERS[normalisePatch('synth', { filterType: 2, slope: 0 }).filterType]).toBe('SVF 12');
  });

  describe('Horizon in unison', () => {
    const synth = (more: Record<string, number> = {}) => new PolySynth(SR, normalisePatch('synth', { ...plain(4), voiceMode: 1, unison: 4, aS: 1, aR: 0.05, ...more }));
    const voicesOn = (s: PolySynth) => {
      const all = (s as unknown as { voices: { gated: boolean; target: number }[] }).voices.filter((v) => v.gated);
      return Object.fromEntries([...new Set(all.map((v) => v.target))].map((n) => [n, all.filter((v) => v.target === n).length]));
    };

    it('shares its voices out as keys are added', () => {
      const s = synth();
      s.noteOn(0, 48, 1);
      expect(voicesOn(s)).toEqual({ 48: 8 });
      s.noteOn(1, 55, 1);
      expect(voicesOn(s)).toEqual({ 48: 4, 55: 4 });
      s.noteOn(2, 60, 1);
      s.noteOn(3, 64, 1);
      expect(voicesOn(s)).toEqual({ 48: 2, 55: 2, 60: 2, 64: 2 });
      expect(s.held.map((h) => h.note).sort()).toEqual([48, 55, 60, 64]);
      for (let i = 4; i < 14; i++) s.noteOn(i, 70 + i, 1);
      expect(Object.values(voicesOn(s)).every((n) => n === 1)).toBe(true);
    });

    type Inside = { gated: boolean; target: number; pitch: number; offset: number; pan: number };
    const inside = (s: PolySynth) => (s as unknown as { voices: Inside[] }).voices.filter((v) => v.gated);

    it('keeps every note of a chord in tune and in balance', () => {
      for (const unison of [1, 2, 4]) {
        const s = synth({ unison, spread: 1 });
        for (let i = 0; i < 10; i++) {
          s.noteOn(i, 48 + i, 1);
          renderInstrument(s, 0.15);
          for (const note of new Set(inside(s).map((v) => v.target))) {
            const crowd = inside(s).filter((v) => v.target === note);
            for (const side of ['offset', 'pan'] as const) expect(crowd.reduce((sum, v) => sum + v[side], 0)).toBeCloseTo(0, 4);
          }
        }
      }
    });

    it('gives a melody its voices back after a chord, and as many as the stack says', () => {
      const s = synth();
      [48, 55, 60, 64].forEach((note, ch) => s.noteOn(ch, note, 1));
      for (const ch of [1, 2, 3]) s.noteOff(ch);
      s.noteOn(0, 50, 1);
      expect(voicesOn(s)).toEqual({ 50: 8 });
      const small = { ...plain(4), voiceMode: 1, aS: 1, aR: 0.05 };
      s.setPatch(normalisePatch('synth', { ...small, unison: 1 }));
      expect(voicesOn(s)).toEqual({ 50: 4 });
      s.setPatch(normalisePatch('synth', { ...small, unison: 4 }));
      s.noteOn(0, 52, 1);
      expect(voicesOn(s)).toEqual({ 52: 8 });
    });

    it('slides from key to key, but not between the notes of a chord', () => {
      const s = synth({ glide: 1 });
      s.noteOn(0, 48, 1);
      s.noteOn(1, 60, 1);
      for (const v of inside(s)) expect(v.pitch).toBe(v.target);
      renderInstrument(s, 0.1);
      s.noteOn(2, 72, 1);
      const last = inside(s).filter((v) => v.target === 72);
      expect(last.length).toBe(2);
      for (const v of last) expect(v.pitch).toBe(60);
      renderInstrument(s, 3);
      for (const v of last) expect(v.pitch).toBeCloseTo(72, 1);
    });

    it('leaves nothing hanging, in any order', () => {
      const s = synth();
      for (let i = 0; i < 400; i++) {
        const ch = (i * 7) % 5;
        if (i % 3) s.noteOn(ch, 40 + ((i * 11) % 30), 1);
        else s.noteOff(ch);
        renderInstrument(s, 0.004);
        expect(s.activeVoices).toBeLessThanOrEqual(16);
      }
      for (let ch = 0; ch < 5; ch++) s.noteOff(ch);
      renderInstrument(s, 0.5);
      expect(s.activeVoices).toBe(0);
    });

    it('slides a melody on one track, with all its voices', () => {
      const s = synth({ glide: 0.05 });
      s.noteOn(0, 48, 1);
      renderInstrument(s, 0.2);
      s.noteOn(0, 60, 1);
      expect(voicesOn(s)).toEqual({ 60: 8 });
    });

    it('lets go of voices when the stack gets smaller, or when the mode changes', () => {
      const s = synth();
      s.noteOn(0, 48, 1);
      s.noteOn(1, 55, 1);
      s.setPatch(normalisePatch('synth', { ...plain(4), voiceMode: 1, unison: 2, aS: 1, aR: 0.05 }));
      expect(voicesOn(s)).toEqual({ 48: 2, 55: 2 });
      s.setPatch(normalisePatch('synth', { ...plain(4), voiceMode: 2, aS: 1 }));
      expect(s.activeVoices).toBe(0);
    });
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
