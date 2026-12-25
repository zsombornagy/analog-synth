// What the window with the songs says about them.

import { songSeconds } from '../../song/song';
import type { Song } from '../../song/types';

function minutes(seconds: number): string {
  // Rounded first: 119.6 seconds are 2:00, and not 1:00.
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** The length of a song, its tempo and how many instruments it has. */
export const facts = (song: Song) => `${minutes(songSeconds(song))} · ${song.bpm} BPM · ${song.instruments.length} instruments`;

export const count = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;

/** "today 14:05", "yesterday 9:30" or "3 Dec 2026". */
export function when(at: number): string {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const time = new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (at >= midnight) return `today ${time}`;
  if (at >= midnight - 24 * 3600 * 1000) return `yesterday ${time}`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}
