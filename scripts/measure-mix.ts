// Prints how loud each instrument of a built-in song is on its own, section by section,
// before the effects and master bus. This is how the songs were mixed: see docs/sound.md.
// Usage: npm run measure-mix -- "Something Moves"
import { Engine } from '../src/engine/engine';
import { renderSeconds } from '../src/engine/offline';
import { SONGS } from '../src/songs';
import type { Song } from '../src/song/types';

const SAMPLE_RATE = 48000;
const WINDOW = SAMPLE_RATE * 0.4;

const title = process.argv[2] ?? SONGS[0].title;
const found = SONGS.find((s) => s.title.toLowerCase() === title.toLowerCase());
if (!found) throw new Error(`No song called "${title}"`);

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

const song = found.make();
console.log(`${song.title}, dB per section: ${song.order.map((p) => song.patterns[p].name).join(' | ')}`);
song.instruments.forEach((inst, i) => {
  const engine = new Engine(SAMPLE_RATE, solo(song, i));
  engine.bypassMaster = true;
  engine.play('song', 0, 0);
  const levels = song.order.map((p) => {
    const [L, R] = renderSeconds(engine, (song.patterns[p].rows * 60) / (song.bpm * song.lpb));
    const db = level(L.map((v, k) => (v + R[k]) / 2));
    return (db < -70 ? '.' : db.toFixed(1)).padStart(6);
  });
  console.log(inst.name.padEnd(16), ...levels);
});
