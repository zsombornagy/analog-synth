import { describe, expect, it } from 'vitest';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { PRESETS } from '../src/presets/factory';
import { FILTERS, MODELS, normalisePatch } from '../src/song/params';
import { SR, allFinite, peak, pitchOf, plain, renderInstrument, rms, strength } from './helpers';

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
      const { osc1 } = (s as unknown as { voices: { all: { active: boolean; osc1: { phase: number } }[] } }).voices.all.find((v) => v.active)!;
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
    const { osc2, osc3 } = (s as unknown as { voices: { all: Record<'osc2' | 'osc3', { phase: number }>[] } }).voices.all[0];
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

  it('shows the gentle filter of older songs as gentle', () => {
    for (const patch of [{ model: 2, filterType: 2 }, { model: 2, filterType: 2, slope: 0 }]) {
      const now = normalisePatch('synth', patch);
      expect([FILTERS[now.filterType], now.slope]).toEqual(['SVF 24', 1]);
    }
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
