import type { Song } from '../src/song/types';
import { ALL_SONGS } from '../src/songs';
import { generateSong } from '../src/songs/generate';

/** A built-in song by its title, or a generated one by its number. */
export function findSong(name = ALL_SONGS[0].title): Song {
  if (/^\d+$/.test(name)) return generateSong(Number(name));
  const song = ALL_SONGS.find((s) => s.title.toLowerCase() === name.toLowerCase());
  if (song) return song.make();
  console.error(`No song called "${name}". There are: ${ALL_SONGS.map((s) => s.title).join(', ')}, or any number for a generated one`);
  process.exit(1);
}
