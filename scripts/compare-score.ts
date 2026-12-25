// Looks for every note of a score in a song: at the same moment, and at the same pitch or some octaves away.
// The classical pieces were checked with MIDI files from the Mutopia Project (mutopiaproject.org).
// Usage: npm run compare-score -- "Prelude in C" score.mid
//    or: npm run compare-score -- "Gymnopédie No. 1" score.mid 3 1-39,1-31,40-47
// The third one has 3 beats to a bar, and the bars in the order they are played, for a score with repeats.
import { readFileSync } from 'node:fs';
import { noteName } from '../src/song/notes';
import type { Song } from '../src/song/types';
import { findSong } from './find-song';

interface Note {
  /** In beats from the start. */
  at: number;
  note: number;
  track: string;
}

/** The notes of a MIDI file. */
function readMidi(file: string): Note[] {
  const bytes = readFileSync(file);
  if (bytes.toString('latin1', 0, 4) !== 'MThd') throw new Error(`${file} is not a MIDI file`);
  const ticksPerBeat = bytes.readUInt16BE(12);
  const notes: Note[] = [];
  let next = 8 + bytes.readUInt32BE(4);
  while (next + 8 <= bytes.length) {
    let i = next + 8;
    next = i + bytes.readUInt32BE(i - 4);
    let tick = 0;
    let status = 0;
    const number = () => {
      let value = 0;
      for (;;) {
        const byte = bytes[i++];
        value = value * 128 + (byte & 127);
        if (byte < 128) return value;
      }
    };
    while (i < next) {
      tick += number();
      // An event without a status has the one of the event before.
      if (bytes[i] >= 128) status = bytes[i++];
      if (status === 0xff) i++;
      if (status >= 0xf0) {
        const length = number();
        i += length;
        continue;
      }
      const kind = status >> 4;
      if (kind === 9 && bytes[i + 1] > 0) notes.push({ at: tick / ticksPerBeat, note: bytes[i], track: '' });
      i += kind === 12 || kind === 13 ? 1 : 2;
    }
  }
  return notes;
}

/** The notes that the synths of a song strike. */
function readSong(song: Song): Note[] {
  const notes: Note[] = [];
  let start = 0;
  for (const p of song.order.map((i) => song.patterns[i])) {
    p.cells.forEach((cells, row) => cells.forEach(({ note, inst, fx, param }, t) => {
      if (note < 0 || song.instruments[inst]?.kind !== 'synth' || fx === 'G') return;
      const late = fx === 'D' ? param / song.tpr : 0;
      notes.push({ at: (start + row + late) / song.lpb, note, track: song.tracks[t].name });
    }));
    start += p.rows;
  }
  return notes;
}

/** Puts the bars of a score in the order they are played: "1-39,1-31,40-47". */
function unfold(notes: Note[], bars: string, beats: number): Note[] {
  let bar = 0;
  return bars.split(',').flatMap((range) => {
    const [first, last = first] = range.split('-').map(Number);
    const moved = (bar - (first - 1)) * beats;
    bar += last - first + 1;
    return notes.filter(({ at }) => at >= (first - 1) * beats && at < last * beats).map((n) => ({ ...n, at: n.at + moved }));
  });
}

const [title, file, beatsPerBar = '4', bars] = process.argv.slice(2);
if (!file) {
  console.error('Usage: npm run compare-score -- "Prelude in C" score.mid [beats per bar] [bars]');
  process.exit(1);
}
const beats = Number(beatsPerBar);
const score = bars ? unfold(readMidi(file), bars, beats) : readMidi(file);
const song = findSong(title);
const played = readSong(song);

/** Up to one tick apart is the same moment, because such small delays are used to make a song less exact. In beats. */
const NEAR = 1 / (song.lpb * song.tpr) + 0.01;
const at = (notes: Note[], moment: number) => notes.filter((n) => Math.abs(n.at - moment) < NEAR);
const place = ({ at, note }: Note) => `bar ${Math.floor(at / beats + 1e-6) + 1} beat ${+((at % beats) + 1).toFixed(2)} ${noteName(note)}`;
const some = (list: string[]) => `${list.slice(0, 12).join(', ')}${list.length > 12 ? ', …' : ''}`;

let same = 0;
let moved = 0;
const missing: string[] = [];
for (const n of score) {
  const now = at(played, n.at);
  if (now.some(({ note }) => note === n.note)) same++;
  else if (now.some(({ note }) => (note - n.note) % 12 === 0)) moved++;
  else missing.push(place(n));
}
console.log(`${score.length} notes in the score: ${same} are the same, ${moved} are in another octave, ${missing.length} are missing`);
if (missing.length) console.log(`Missing: ${some(missing)}`);

const added = played.filter((n) => !at(score, n.at).some(({ note }) => (note - n.note) % 12 === 0));
for (const track of new Set(added.map((n) => n.track))) {
  const own = added.filter((n) => n.track === track);
  console.log(`Only in the song, ${track}: ${own.length}, ${some(own.map(place))}`);
}
