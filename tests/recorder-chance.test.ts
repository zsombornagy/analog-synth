import { describe, expect, it } from 'vitest';
import { Recorder } from '../src/state/recorder';
import { EMPTY, NOTE_OFF, emptyPattern } from '../src/song/types';
import { blankSong } from '../src/songs/blank';
import { Dice } from '../src/songs/generate/dice';

/** Seconds from one row to the next. */
const ROW = 0.1;
const ROWS = 75;
const TRACKS = 12;

interface Held {
  key: number;
  from: number;
  to: number;
}

/** Notes of at least two rows that begin and end on a row, so that there is only one right way to write them down. */
function perform(dice: Dice, mono: boolean): Held[] {
  const notes: Held[] = [];
  for (let i = 0; i < 25; i++) {
    const key = 60 + dice.whole(0, 5);
    const from = dice.whole(1, 60);
    const to = from + dice.whole(2, 9);
    if (notes.some((n) => n.key === key && from <= n.to && to >= n.from)) continue;
    // With one voice, two keys in the same moment have no right order.
    if (mono && notes.some((n) => [n.from, n.to].some((t) => t === from || t === to))) continue;
    notes.push({ key, from, to });
  }
  return notes;
}

/** Records it with the sound a number of rows behind, as with wireless headphones, and returns the notes that sound in each row. */
function record(notes: Held[], mono: boolean, delay: number): number[][] {
  const song = blankSong();
  while (song.tracks.length < TRACKS) song.tracks.push({ ...song.tracks[0] });
  song.patterns = [emptyPattern(TRACKS, 200)];
  song.instruments[0].patch.voiceMode = mono ? 2 : 0;
  const recorder = new Recorder({ song, cursorTrack: 1, instrumentIndex: 0, change: (fn) => fn(song), noRoom: () => {} });
  let row = 0;
  const playTo = (heard: number) => {
    for (; row <= heard + delay; row++) recorder.rowStarted(0, row, row * ROW, ROW, (row - delay) * ROW);
  };
  const events = notes.flatMap(({ key, from, to }) => [{ at: from + 0.1, key, on: true }, { at: to + 0.1, key, on: false }]);
  for (const { at, key, on } of events.sort((a, b) => a.at - b.at)) {
    playTo(at);
    if (on) recorder.press(key, key, 0, undefined, at * ROW);
    else recorder.release(key, at * ROW);
  }
  playTo(ROWS);
  recorder.finish(ROWS * ROW);
  const sounding = Array<number>(TRACKS).fill(NOTE_OFF);
  return song.patterns[0].cells.slice(0, ROWS).map((cells) => {
    cells.forEach(({ note }, track) => {
      if (note !== EMPTY) sounding[track] = note;
    });
    return sounding.filter((note) => note >= 0).sort();
  });
}

describe('recording whatever is played', () => {
  it.each([['chords', false], ['one voice', true]] as const)('writes down 300 performances in %s', (_, mono) => {
    for (let seed = 0; seed < 300; seed++) {
      const dice = new Dice(seed, 'performance');
      const notes = perform(dice, mono);
      const written = record(notes, mono, dice.pick([0, 0.2, 1.3, 2.5]));
      written.forEach((got, row) => {
        const down = notes.filter((n) => n.from <= row && row < n.to);
        const where = `performance ${seed}, row ${row}`;
        if (mono) {
          const last = down.sort((a, b) => b.from - a.from)[0];
          expect(got, where).toEqual(last ? [last.key] : []);
          return;
        }
        expect(down.map((n) => n.key), where).toEqual(expect.arrayContaining(got));
        // In its last row a note may make room for another one.
        expect(got, where).toEqual(expect.arrayContaining(down.filter((n) => row < n.to - 1).map((n) => n.key)));
      });
    }
  });
});
