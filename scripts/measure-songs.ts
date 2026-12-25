// Prints how loud songs are, how much of that is bass, their highest peak, and how the loudness changes from start to end.
// Usage: npm run measure-songs -- 1 12          for songs 1 to 12, a few seconds each
//    or: npm run measure-songs -- "Canon in D"  for built-in songs, by their titles
import { renderSong } from '../src/engine/offline';
import { generateSong } from '../src/songs/generate';
import { styleFor } from '../src/songs/generate/plan';
import { findSong } from './find-song';

/** Enough for loudness, and twice as fast as the full rate. */
const SAMPLE_RATE = 24000;
/** Everything below this counts as bass, in hertz. */
const BASS = 100;

/** Into how many parts a song is divided, to see how it builds up. */
const PARTS = 10;

const words = process.argv.slice(2);
const titles = words.filter((word) => Number.isNaN(Number(word)));
const from = Number(words[0]) || 1;
const to = Number(words[1]) || from;
const songs = titles.length
  ? titles.map((title) => ({ name: '', style: '', song: findSong(title) }))
  : Array.from({ length: to - from + 1 }, (_, i) => ({ name: String(from + i), style: styleFor(from + i).id, song: generateSong(from + i) }));
const decibels = (power: number) => 10 * Math.log10(power + 1e-12);
const smooth = 1 - Math.exp((-2 * Math.PI * BASS) / SAMPLE_RATE);

for (const { name, style, song } of songs) {
  const [left] = renderSong(song, SAMPLE_RATE);
  let first = 0, second = 0, all = 0, bass = 0, peak = 0;
  for (const v of left) {
    first += smooth * (v - first);
    second += smooth * (first - second);
    all += v * v;
    bass += second * second;
    peak = Math.max(peak, Math.abs(v));
  }
  const part = Math.ceil(left.length / PARTS);
  const course = Array.from({ length: PARTS }, (_, i) => {
    const slice = left.subarray(i * part, (i + 1) * part);
    return decibels(slice.reduce((sum, v) => sum + v * v, 0) / slice.length).toFixed(0);
  });
  console.log(name.padStart(4), style.padEnd(10), `${decibels(all / left.length).toFixed(1)} dB`, `bass ${((bass / all) * 100).toFixed(0)}%`.padStart(9), `peak ${peak.toFixed(2)}`, ` ${course.join(' ')}`, ` ${song.title}`);
}
