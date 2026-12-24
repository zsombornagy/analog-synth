import { afterEach, describe, expect, it, vi } from 'vitest';
import { surprisePatch } from '../src/presets/surprise';
import { saveUserPreset, userPresets } from '../src/presets/user';
import { defaultPatch } from '../src/song/params';

describe('Surprise', () => {
  it('leaves Reverie its one oscillator, with no second pulse on a pulse', () => {
    for (let i = 0; i < 200; i++) {
      const patch = surprisePatch(3);
      expect([patch.osc2Level, patch.xmod]).toEqual([0, 0]);
      expect(patch.chorus).toBeGreaterThan(0);
      if (patch.osc1Wave === 1) expect(patch.osc1Pulse).toBe(0);
    }
  });
});

describe('presets people save', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('replace one of the same name for the same machine, and leave other machines alone', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) });
    saveUserPreset({ name: 'Mine', kind: 'synth', patch: defaultPatch('synth') });
    saveUserPreset({ name: 'Mine', kind: 'drums', patch: defaultPatch('drums') });
    saveUserPreset({ name: 'Mine', kind: 'synth', patch: { ...defaultPatch('synth'), cutoff: 500 } });
    expect(userPresets().map((p) => [p.kind, p.patch.cutoff])).toEqual([['drums', undefined], ['synth', 500]]);
    saveUserPreset({ name: 'Mine', kind: 'synth', patch: { ...defaultPatch('synth'), model: 5 } });
    expect(userPresets().map((p) => p.patch.model)).toEqual([undefined, 1, 5]);
  });
});
