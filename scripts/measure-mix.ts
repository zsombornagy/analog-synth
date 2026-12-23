// Prints how loud each instrument of a song is on its own, section by section,
// before the effects and master bus. This is how the songs were mixed: see docs/sound.md.
// Usage: npm run measure-mix -- "Something Moves"
//    or: npm run measure-mix -- 7                  for generated song number 7
import { findSong } from './find-song';
import { levels } from './levels';

const song = findSong(process.argv[2]);
console.log(`${song.title}, dB per section: ${song.order.map((p) => song.patterns[p].name).join(' | ')}`);
song.instruments.forEach((inst, i) => {
  console.log(inst.name.padEnd(18), ...levels(song, i).map((db) => (db < -70 ? '.' : db.toFixed(1)).padStart(6)));
});
