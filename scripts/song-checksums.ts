// Prints a checksum of the sound of every built-in song. If it is the same before and after a change to the engine,
// the songs sound exactly as they did.
// Usage: npm run -s song-checksums [-- words in the titles of the songs]
import { createHash } from 'node:crypto';
import { renderSong } from '../src/engine/offline';
import { ALL_SONGS } from '../src/songs';

/** Low, to be quick. A change that can be heard is in here too. */
const SAMPLE_RATE = 12000;

const only = process.argv.slice(2).filter((arg) => arg !== '--').join(' ').toLowerCase();
for (const { title, make } of ALL_SONGS) {
  if (!title.toLowerCase().includes(only)) continue;
  const hash = createHash('sha256');
  for (const side of renderSong(make(), SAMPLE_RATE)) hash.update(side);
  console.log(hash.digest('hex').slice(0, 16), title);
}
