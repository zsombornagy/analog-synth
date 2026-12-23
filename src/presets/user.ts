// Presets people save themselves, kept in this browser.

import { normalisePatch } from '../song/params';
import type { Preset } from './preset';

const STORAGE_KEY = 'afterglow.presets.v1';
export const USER_CATEGORY = 'Yours';

export function userPresets(): Preset[] {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as Preset[];
    return list.map((p) => ({ ...p, category: USER_CATEGORY, patch: normalisePatch(p.kind, p.patch) }));
  } catch {
    return [];
  }
}

/** Saves a preset, replacing one with the same name. */
export function saveUserPreset(preset: Omit<Preset, 'category'>) {
  const others = userPresets().filter((p) => p.name !== preset.name);
  localStorage.setItem(STORAGE_KEY, JSON.stringify([...others, { ...preset, category: USER_CATEGORY }]));
}
