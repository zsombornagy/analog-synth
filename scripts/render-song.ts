// Renders a built-in song to a WAV file, with the same engine the app uses.
// Usage: npm run render-song -- "Something Moves" out.wav
import { writeFileSync } from 'node:fs';
import { renderSong } from '../src/engine/offline';
import { encodeWav } from '../src/engine/wav';
import { SONGS } from '../src/songs';

const SAMPLE_RATE = 48000;

const [title = SONGS[0].title, file = 'song.wav'] = process.argv.slice(2);
const song = SONGS.find((s) => s.title.toLowerCase() === title.toLowerCase());
if (!song) {
  console.error(`No song called "${title}". There are: ${SONGS.map((s) => s.title).join(', ')}`);
  process.exit(1);
}

const started = performance.now();
const channels = renderSong(song.make(), SAMPLE_RATE);
const took = (performance.now() - started) / 1000;
const length = channels[0].length / SAMPLE_RATE;
writeFileSync(file, encodeWav(channels, SAMPLE_RATE));
console.log(`${file}: ${length.toFixed(1)} s of "${song.title}", rendered in ${took.toFixed(1)} s (${(length / took).toFixed(0)}x real time)`);
