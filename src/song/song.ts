// Questions about a song.

import { MIN_BPM, type Cell, type Song } from './types';

export const cloneSong = (s: Song): Song => structuredClone(s);

/** Not muted, and soloed if any of them is. */
function isHeard(all: { mute?: boolean; solo?: boolean }[], index: number): boolean {
  const one = all[index];
  return !!one && !one.mute && (!!one.solo || !all.some((x) => x.solo));
}

/** Whether a track's notes are played. */
export const isAudible = (song: Song, track: number) => isHeard(song.tracks, track);

/** Whether the mixer lets an instrument through. */
export const isInstrumentAudible = (song: Song, instrument: number) => isHeard(song.instruments, instrument);

/** Whether a cell changes the tempo. Its parameter is the new one. */
export const setsTempo = (c: Cell) => c.fx === 'F' && c.param >= MIN_BPM;

/** Length of the song in seconds, playing the order list once and following its tempo changes. Or up to a place in it. */
export function songSeconds(song: Song, until?: { order: number; row: number }): number {
  const heard = song.tracks.map((_, t) => isAudible(song, t));
  let { bpm } = song;
  let seconds = 0;
  for (const [slot, p] of song.order.entries()) for (const [at, row] of (song.patterns[p]?.cells ?? []).entries()) {
    if (until && slot === until.order && at === until.row) return seconds;
    row.forEach((c, t) => {
      if (heard[t] && setsTempo(c)) bpm = c.param;
    });
    seconds += 60 / (bpm * song.lpb);
  }
  return seconds;
}
