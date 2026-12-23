// Renders a song to a WAV file, with the same engine the app uses.
// Usage: npm run render-song -- "Something Moves" out.wav
//    or: npm run render-song -- 7 out.wav                  for generated song number 7
import { writeFileSync } from 'node:fs';
import { renderSong } from '../src/engine/offline';
import { encodeWav } from '../src/engine/wav';
import { findSong } from './find-song';

const SAMPLE_RATE = 48000;

const [name, file = 'song.wav'] = process.argv.slice(2);
const song = findSong(name);

const started = performance.now();
const channels = renderSong(song, SAMPLE_RATE);
const took = (performance.now() - started) / 1000;
const length = channels[0].length / SAMPLE_RATE;
writeFileSync(file, encodeWav(channels, SAMPLE_RATE));
console.log(`${file}: ${length.toFixed(1)} s of "${song.title}", rendered in ${took.toFixed(1)} s (${(length / took).toFixed(0)}x real time)`);
