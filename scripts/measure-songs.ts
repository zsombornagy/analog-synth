// Prints how loud generated songs are, how much of that is bass, and their highest peak, to compare the styles.
// Usage: npm run measure-songs -- 1 12          for songs 1 to 12, a few seconds each
import { renderSong } from '../src/engine/offline';
import { generateSong } from '../src/songs/generate';
import { styleFor } from '../src/songs/generate/plan';

/** Enough for loudness, and twice as fast as the full rate. */
const SAMPLE_RATE = 24000;
/** Everything below this counts as bass, in hertz. */
const BASS = 100;

const from = Number(process.argv[2]) || 1;
const to = Number(process.argv[3]) || from;
const smooth = 1 - Math.exp((-2 * Math.PI * BASS) / SAMPLE_RATE);

for (let seed = from; seed <= to; seed++) {
  const song = generateSong(seed);
  const [left] = renderSong(song, SAMPLE_RATE);
  let first = 0, second = 0, all = 0, bass = 0, peak = 0;
  for (const v of left) {
    first += smooth * (v - first);
    second += smooth * (first - second);
    all += v * v;
    bass += second * second;
    peak = Math.max(peak, Math.abs(v));
  }
  const loudness = 10 * Math.log10(all / left.length);
  console.log(String(seed).padStart(4), styleFor(seed).id.padEnd(10), `${loudness.toFixed(1)} dB`, `bass ${((bass / all) * 100).toFixed(0)}%`.padStart(9), `peak ${peak.toFixed(2)}`, ` ${song.title}`);
}
