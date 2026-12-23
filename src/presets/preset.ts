import type { InstrumentKind, Patch } from '../song/params';
import type { Instrument } from '../song/types';

export interface Preset {
  name: string;
  category: string;
  kind: InstrumentKind;
  patch: Patch;
  /** Suggested mix for new instruments made from this preset. */
  mix?: { volume?: number; delaySend?: number; reverbSend?: number };
}

/** A new instrument with a preset's sound and suggested mix. */
export function instrumentFromPreset(preset: Preset, name = preset.name): Instrument {
  return {
    name,
    kind: preset.kind,
    patch: { ...preset.patch },
    volume: preset.mix?.volume ?? 0.6,
    pan: 0,
    delaySend: preset.mix?.delaySend ?? 0,
    reverbSend: preset.mix?.reverbSend ?? 0.2,
  };
}
