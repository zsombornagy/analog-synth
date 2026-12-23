// How loud one instrument of a song is on its own, before the effects and master bus.
import { Engine } from '../src/engine/engine';
import { renderSeconds } from '../src/engine/offline';
import type { Song } from '../src/song/types';

const SAMPLE_RATE = 48000;
const WINDOW = SAMPLE_RATE * 0.4;

/** The song with every other instrument's notes taken out, and no sends. */
function solo(song: Song, index: number): Song {
  const s = structuredClone(song);
  for (const inst of s.instruments) inst.delaySend = inst.reverbSend = 0;
  for (const cell of s.patterns.flatMap((p) => p.cells.flat())) {
    if (cell.note >= 0 && cell.inst >= 0 && cell.inst !== index) cell.note = -2;
  }
  return s;
}

/** Level in dB while the part is sounding: the mean of the louder half of short windows. */
function level(x: Float32Array): number {
  const powers: number[] = [];
  for (let i = 0; i + WINDOW <= x.length; i += WINDOW) {
    powers.push(x.subarray(i, i + WINDOW).reduce((sum, v) => sum + v * v, 0) / WINDOW);
  }
  const loud = powers.sort((a, b) => b - a).slice(0, Math.ceil(powers.length / 2));
  return 10 * Math.log10(loud.reduce((a, b) => a + b, 0) / loud.length + 1e-12);
}

/** An instrument's level in some slots of the song order, played one after another. */
export function levels(song: Song, instrument: number, from = 0, to = song.order.length): number[] {
  const engine = new Engine(SAMPLE_RATE, solo(song, instrument));
  engine.bypassMaster = true;
  engine.play('song', from, 0);
  return song.order.slice(from, to).map((p) => {
    const [L, R] = renderSeconds(engine, (song.patterns[p].rows * 60) / (song.bpm * song.lpb));
    return level(L.map((v, k) => (v + R[k]) / 2));
  });
}
