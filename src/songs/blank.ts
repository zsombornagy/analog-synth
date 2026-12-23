import { findPreset } from '../presets/factory';
import { instrumentFromPreset } from '../presets/preset';
import { defaultFx, emptyPattern, type Song } from '../song/types';

/** What the New button gives: empty, with a pad, a bass, an arpeggio and drums to hand. */
export function blankSong(): Song {
  const tracks = 8;
  return {
    version: 1,
    title: 'Untitled',
    bpm: 100,
    lpb: 4,
    tpr: 6,
    tracks: Array.from({ length: tracks }, (_, i) => ({ name: `Track ${i + 1}`, mute: false, solo: false })),
    instruments: [
      instrumentFromPreset(findPreset('Haven Pad')),
      instrumentFromPreset(findPreset('Bedrock Bass')),
      instrumentFromPreset(findPreset('Horizon Arp')),
      instrumentFromPreset(findPreset('Rhythm 78')),
    ],
    patterns: [emptyPattern(tracks, 64)],
    order: [0],
    fx: defaultFx(),
  };
}
