// The tracks and instrument numbers the four pieces share, and how a piece is put together.

import { findPreset } from '../../presets/factory';
import { instrumentFromPreset } from '../../presets/preset';
import { defaultFx, type Instrument, type Pattern, type Song } from '../../song/types';

export function instrument(name: string, volume: number, changes: Partial<Instrument> = {}, patch: Record<string, number> = {}): Instrument {
  const inst = instrumentFromPreset(findPreset(name));
  return { ...inst, volume, ...changes, patch: { ...inst.patch, ...patch } };
}

export function suiteSong(title: string, names: string[], instruments: Instrument[], patterns: Pattern[], order: number[], fx: Partial<Song['fx']>): Song {
  return {
    version: 1,
    title,
    bpm: 80,
    lpb: 4,
    tpr: 6,
    tracks: names.map((name) => ({ name, mute: false, solo: false })),
    instruments,
    patterns,
    order,
    // One long, dark hall for everything that is not bass or kick.
    fx: { ...defaultFx(), delayTime: 0.75, delayFeedback: 0.4, delayTone: 0.32, reverbSize: 0.85, reverbDecay: 5.6, reverbDamp: 0.6, tape: 0.38, age: 0.4, ...fx },
  };
}

// The pieces share these tracks; "First Light" and "Leave a Light On" add an organ.
export const T_PAD = 0; // 0..2
export const T_BASS = 3;
export const T_PIANO = 4;
export const T_LEFT = 5;
export const T_REED = 6;
export const T_METAL = 7;
export const T_ARP = 8;
export const T_KIT = 9;
export const T_HITS = 10;
export const T_AIR = 11;
export const T_HUM = 12;
export const T_ORGAN = 13; // 13..14
export const TRACKS = ['Pad 1', 'Pad 2', 'Pad 3', 'Bass', 'Piano', 'Left hand', 'Reed', 'Metal', 'Clockwork', 'Drums', 'Hits', 'Air', 'Hum'];

export const PAD = 0;
export const BASS = 1;
export const PIANO = 2;
export const REED = 3;
export const METAL = 4;
export const ARP = 5;
export const KIT = 6;
export const SCRAP = 7;
export const HUM = 8;
export const AIR = 9;
export const ORGAN = 10;
