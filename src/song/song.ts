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

/** A row of the song order. */
export interface Place {
  order: number;
  row: number;
}

/** Every row of the song, playing the order list once: when it begins, and the tempo until then. */
function* timeline(song: Song): Generator<Place & { seconds: number; bpm: number }> {
  const heard = song.tracks.map((_, t) => isAudible(song, t));
  let { bpm } = song;
  let seconds = 0;
  for (const [order, p] of song.order.entries()) for (const [row, cells] of (song.patterns[p]?.cells ?? []).entries()) {
    yield { order, row, seconds, bpm };
    cells.forEach((c, t) => {
      if (heard[t] && setsTempo(c)) bpm = c.param;
    });
    seconds += 60 / (bpm * song.lpb);
  }
  yield { order: song.order.length, row: 0, seconds, bpm };
}

/** Length of the song in seconds, following its tempo changes. Or up to a place in it. */
export function songSeconds(song: Song, until?: Place): number {
  let seconds = 0;
  for (const at of timeline(song)) {
    seconds = at.seconds;
    if (at.order === until?.order && at.row === until.row) break;
  }
  return seconds;
}

/** The row that plays at a moment of the song. After its end, that is the last one. */
export function placeAt(song: Song, seconds: number): Place {
  let place: Place = { order: 0, row: 0 };
  for (const { order, row, seconds: begins } of timeline(song)) {
    if (order === song.order.length || begins > seconds) break;
    place = { order, row };
  }
  return place;
}

/** The tempo that the song has got to when it reaches a place. */
export function tempoAt(song: Song, place: Place): number {
  for (const { order, row, bpm } of timeline(song)) if (order === place.order && row === place.row) return bpm;
  return song.bpm;
}
