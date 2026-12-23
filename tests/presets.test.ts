import { afterEach, describe, expect, it, vi } from 'vitest';
import { saveUserPreset, userPresets } from '../src/presets/user';
import { defaultPatch } from '../src/song/params';

describe('presets people save', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('replace one of the same kind and name, and leave the other kind alone', () => {
    const kept = new Map<string, string>();
    vi.stubGlobal('localStorage', { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => kept.set(key, value) });
    saveUserPreset({ name: 'Mine', kind: 'synth', patch: defaultPatch('synth') });
    saveUserPreset({ name: 'Mine', kind: 'drums', patch: defaultPatch('drums') });
    saveUserPreset({ name: 'Mine', kind: 'synth', patch: { ...defaultPatch('synth'), cutoff: 500 } });
    expect(userPresets().map((p) => [p.kind, p.patch.cutoff])).toEqual([['drums', undefined], ['synth', 500]]);
  });
});
