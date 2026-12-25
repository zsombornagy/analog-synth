import { beforeEach, describe, expect, it } from 'vitest';
import { Recorder } from '../src/state/recorder';
import { NOTE_OFF, emptyPattern, type Song } from '../src/song/types';
import { blankSong } from '../src/songs/blank';
import { Dice } from '../src/songs/generate/dice';

/** Seconds from one row to the next. */
const ROW = 0.1;

let song: Song;
let full: number;
let cursor: number;
let recorder: Recorder;
let row: number;
beforeEach(() => {
  song = blankSong();
  song.patterns = [emptyPattern(song.tracks.length, 16)];
  song.instruments = ['Lead', 'Pad', 'Kit'].map((name) => ({ ...structuredClone(song.instruments[0]), name }));
  for (const inst of song.instruments) inst.patch.voiceMode = 0;
  song.instruments[2].kind = 'drums';
  full = row = 0;
  cursor = 1;
  recorder = new Recorder({
    get song() {
      return song;
    },
    get cursorTrack() {
      return cursor;
    },
    instrumentIndex: 0,
    change: (fn) => fn(song),
    noRoom: () => full++,
  });
});

/** Plays on until so many rows have begun, around the pattern. */
const playTo = (rows: number) => {
  for (; row < rows; row++) recorder.rowStarted(0, row % 16, row * ROW, ROW);
};
const press = (key: number, at: number, instrument = 0) => {
  playTo(Math.floor(at) + 1);
  recorder.press(key, key, instrument, undefined, at * ROW);
};
const release = (key: number, at: number) => {
  playTo(Math.floor(at) + 1);
  recorder.release(key, at * ROW);
};
/** What is on a track, as row: note, with X for a note-off. */
const track = (t: number) => song.patterns[0].cells.flatMap((cells, r) => (cells[t].note === NOTE_OFF ? [`${r}:X`] : cells[t].note >= 0 ? [`${r}:${cells[t].note}`] : [])).join(' ');

describe('recording', () => {
  it('puts a note in the nearest row, and its end where the key was let go', () => {
    press(60, 2.3);
    release(60, 5.7);
    press(62, 7.8);
    release(62, 7.9);
    playTo(12);
    // However short, a note has a row to itself.
    expect(track(1)).toBe('2:60 6:X 8:62 9:X');
  });

  it('does not write a row that the song has yet to play', () => {
    press(60, 2.8);
    expect(track(1)).toBe('');
    playTo(4);
    expect(track(1)).toBe('3:60');
  });

  it('allows for speakers that are behind', () => {
    playTo(9);
    recorder.press(60, 60, 0, 0.5, 6.2 * ROW);
    expect(track(1)).toBe('6:60');
    expect(song.patterns[0].cells[6][1]).toMatchObject({ inst: 0, vol: 64 });
  });

  it('keeps a melody on one track although its notes overlap a little', () => {
    press(60, 2);
    press(62, 4);
    release(60, 4.3);
    press(64, 6);
    release(62, 6.6);
    release(64, 8);
    playTo(12);
    expect(track(1)).toBe('2:60 4:62 6:64 8:X');
  });

  it('gives the notes of a chord, and one that is held on, tracks of their own', () => {
    press(60, 2);
    press(64, 2.1);
    press(67, 2.2);
    press(72, 6);
    playTo(9);
    for (const key of [60, 64, 67, 72]) release(key, 10);
    playTo(12);
    expect([1, 2, 3, 4].map(track)).toEqual(['2:60 10:X', '2:64 10:X', '2:67 10:X', '6:72 10:X']);
  });

  it('plays a synth with one voice on one track', () => {
    song.instruments[0].patch.voiceMode = 2;
    press(60, 2);
    press(64, 5);
    playTo(9);
    release(64, 9);
    release(60, 10);
    playTo(12);
    // When the upper key is let go, the synth goes back to the lower one.
    expect(track(1)).toBe('2:60 5:64 9:60 10:X');
  });

  it('keeps another instrument apart, on a track that it has already', () => {
    Object.assign(song.patterns[0].cells[0][3], { note: 50, inst: 1 });
    Object.assign(song.patterns[0].cells[0][2], { note: 50, inst: 0 });
    press(40, 4, 1);
    press(60, 4);
    release(40, 6);
    release(60, 6);
    playTo(8);
    expect(track(1)).toBe('4:60 6:X');
    expect(track(3)).toBe('0:50 4:40 6:X');
  });

  it('builds up a beat in several rounds, without note-offs', () => {
    press(36, 0, 2);
    release(36, 1);
    press(36, 4, 2);
    release(36, 5);
    press(42, 16, 2);
    press(42, 18, 2);
    playTo(20);
    const kit = song.tracks.map((_, t) => track(t)).filter(Boolean);
    expect(kit).toEqual(['0:36 2:42 4:36', '0:42']);
  });

  it('ends a note in the next round, but not one that lasts longer than a round', () => {
    press(60, 14);
    release(60, 18);
    playTo(20);
    expect(track(1)).toBe('2:X 14:60');
    press(62, 21);
    release(62, 40);
    playTo(44);
    expect(track(1)).toBe('2:X 5:62 14:60');
  });

  it('says so when there is no free track', () => {
    song.patterns[0].cells[0].forEach((cell, t) => t !== 1 && Object.assign(cell, { note: 50, inst: 2 }));
    press(60, 3);
    press(64, 3);
    playTo(6);
    expect([track(1), full]).toEqual(['3:60', 1]);
  });

  it('writes what still waits when it is over', () => {
    press(60, 3.9);
    recorder.finish(3.95 * ROW);
    expect(track(1)).toBe('3:60 4:X');
  });

  it('ends what is still held when it is over', () => {
    press(60, 2);
    release(60, 5.6);
    press(64, 7);
    recorder.finish(7.1 * ROW);
    expect(track(1)).toBe('2:60 6:X 7:64 8:X');
  });

  it('replaces a chord or a beat that is played again in the next round', () => {
    for (const round of [0, 16, 32]) {
      for (const key of round === 16 ? [67, 60, 64] : [60, 64, 67]) press(key, round);
      for (const key of [60, 64, 67]) release(key, round + 4);
      press(36, round + 8, 2);
      press(42, round + 8, 2);
    }
    playTo(48);
    expect(song.tracks.map((_, t) => track(t)).filter(Boolean).sort()).toEqual(['0:60 4:X', '0:64 4:X', '0:67 4:X', '8:36', '8:42']);
  });

  it('leaves a note alone that still sounds on another track', () => {
    for (const key of [60, 64]) press(key, 0);
    for (const key of [60, 64]) release(key, 12);
    playTo(16);
    press(70, 20);
    press(72, 20);
    for (const key of [70, 72]) release(key, 22);
    playTo(32);
    expect([1, 2, 3].map(track)).toEqual(['0:60 4:70 6:X 12:X', '0:64 12:X', '4:72 6:X']);
  });

  it('takes out the ends of an earlier round, also when another note follows', () => {
    press(60, 2);
    release(60, 5);
    press(62, 18);
    press(64, 24);
    release(62, 24.4);
    release(64, 26);
    playTo(32);
    expect(track(1)).toBe('2:62 8:64 10:X');
  });

  it('leaves the end of an older note that starts under a longer one', () => {
    Object.assign(song.patterns[0].cells[4][1], { note: 50, inst: 0 });
    song.patterns[0].cells[12][1].note = NOTE_OFF;
    press(60, 0);
    release(60, 8);
    playTo(16);
    expect(track(1)).toBe('0:60 4:50 12:X');
  });

  it('looks for another track when the one it used is taken in the next pattern', () => {
    song.patterns.push(emptyPattern(song.tracks.length, 16));
    recorder.rowStarted(0, 0, 0, ROW);
    recorder.press(40, 40, 1, undefined, 0);
    recorder.release(40, 0.01);
    expect(track(2)).toBe('0:40');
    Object.assign(song.patterns[1].cells[0][2], { note: 50, inst: 0 });
    recorder.rowStarted(1, 0, ROW, ROW);
    recorder.press(41, 41, 1, undefined, ROW);
    expect(song.patterns[1].cells[0].map((c) => c.note).slice(1, 4)).toEqual([-1, 50, 41]);
  });

  it('leaves the effects of other instruments alone', () => {
    Object.assign(song.patterns[0].cells[2][2], { inst: 1, fx: 'C', param: 64 });
    for (const key of [60, 64]) press(key, 2);
    expect(song.patterns[0].cells[2][2]).toMatchObject({ note: -1, inst: 1 });
    expect(track(3)).toBe('2:64');
  });

  it('goes on after the pattern became shorter', () => {
    playTo(12);
    song.patterns[0].cells.length = 8;
    recorder.press(60, 60, 0, undefined, 11 * ROW);
    playTo(18);
    press(62, 18);
    expect(track(1)).toBe('2:62');
  });

  it('keeps fast notes of a synth with one voice together', () => {
    song.instruments[0].patch.voiceMode = 2;
    press(60, 2);
    press(62, 2.3);
    release(60, 2.4);
    release(62, 4);
    playTo(6);
    expect([track(1), track(2)]).toEqual(['2:62 4:X', '']);
  });

  it('keeps a melody together on speakers that are behind', () => {
    let heard = 0;
    const until = (rows: number) => {
      for (; heard < rows; heard += 0.1) if (heard + 2 >= row) recorder.rowStarted(0, row % 16, row++ * ROW, ROW, heard * ROW);
    };
    recorder.rowStarted(0, 0, 0, ROW, -2 * ROW);
    recorder.rowStarted(0, 1, ROW, ROW, -ROW);
    row = 2;
    [60, 62, 64, 65].forEach((key, i) => {
      until(2 + i * 2);
      recorder.press(key, key, 0, undefined, heard * ROW);
      until(2.3 + i * 2);
      if (i) recorder.release([60, 62, 64][i - 1], heard * ROW);
    });
    recorder.finish(heard * ROW);
    expect([track(1), track(2)]).toEqual(['2:60 4:62 6:64 8:65 9:X', '']);
  });

  it('puts notes where the cursor was when they were played', () => {
    press(60, 2.7);
    cursor = 4;
    playTo(5);
    expect([track(1), track(4)]).toEqual(['3:60', '']);
  });

  it('forgets the volume of a note with the note', () => {
    playTo(9);
    recorder.press(60, 60, 0, 0.3, 8 * ROW);
    recorder.release(60, 8.4 * ROW);
    playTo(25);
    recorder.cut(24 * ROW);
    press(62, 36);
    release(62, 44);
    playTo(48);
    expect(track(1)).toBe('4:62 12:X');
    expect(song.patterns[0].cells[8][1].vol).toBe(-1);
  });

  it('keeps a note that a note-off follows at once, in every order', () => {
    press(60, 2.6);
    recorder.cut(2.9 * ROW);
    playTo(6);
    expect(track(1)).toBe('3:60 4:X');
    press(62, 8);
    recorder.cut(8.3 * ROW);
    recorder.finish(8.4 * ROW);
    expect(track(1)).toBe('3:60 4:X 8:62 9:X');
  });

  it('goes on after undo, with the keys that are held and what it knows of the song', () => {
    Object.assign(song.patterns[0].cells[12][2], { note: 50, inst: 0 });
    playTo(16);
    press(60, 18);
    song = structuredClone(song);
    recorder.restored();
    release(60, 20);
    press(62, 22);
    press(64, 22);
    expect([1, 2, 3].map(track)).toEqual(['2:60 4:X 6:62', '12:50', '6:64']);
  });

  it('stays in place when the clock starts again', () => {
    playTo(60);
    recorder.press(60, 60, 0, undefined, 0);
    recorder.rowStarted(0, 12, 0.01, ROW);
    expect(track(1)).toBe('11:60 12:X');
  });

  it('puts a note-off in the nearest row too', () => {
    press(60, 2);
    playTo(6);
    recorder.cut(4.7 * ROW);
    release(60, 8);
    playTo(10);
    expect(track(1)).toBe('2:60 5:X');
  });

  it.each([0, 0.2, 1.3, 2.5])('writes what plays back as it was played, on speakers %s rows behind', (delay) => {
    for (let seed = 0; seed < 100; seed++) {
      const dice = new Dice(seed, 'performance');
      const mono = dice.chance(0.3);
      song = blankSong();
      song.tracks = Array.from({ length: 12 }, () => ({ ...song.tracks[0] }));
      song.patterns = [emptyPattern(12, 80)];
      song.instruments[0].patch.voiceMode = mono ? 2 : 0;
      const played: { key: number; from: number; to: number }[] = [];
      for (let i = 0; i < 25; i++) {
        const [key, from] = [dice.whole(60, 65), dice.whole(1, 60)];
        const note = { key, from, to: from + dice.whole(2, 9) };
        // A key can only be pressed again after it was let go. With one voice, what happens in the same row has no one right answer.
        const clashes = played.some((p) => (p.key === key ? from <= p.to && note.to >= p.from : mono && [p.from, p.to].some((row) => row === from || row === note.to)));
        if (!clashes) played.push(note);
      }
      let next = 0;
      const until = (heard: number) => {
        for (; next <= heard + delay; next++) recorder.rowStarted(0, next, next * ROW, ROW, (next - delay) * ROW);
      };
      recorder.reset();
      for (const { row, key, on } of played.flatMap(({ key, from, to }) => [{ row: from, key, on: true }, { row: to, key, on: false }]).sort((a, b) => a.row - b.row)) {
        until(row + 0.1);
        if (on) recorder.press(key, key, 0, undefined, (row + 0.1) * ROW);
        else recorder.release(key, (row + 0.1) * ROW);
      }
      until(72);
      recorder.finish(72 * ROW);

      const sounding = song.tracks.map(() => -1);
      song.patterns[0].cells.slice(0, 72).forEach((cells, row) => {
        cells.forEach(({ note }, t) => note !== -1 && (sounding[t] = note));
        const heard = sounding.filter((note) => note >= 0);
        const held = played.filter(({ from, to }) => from <= row && row < to).sort((a, b) => b.from - a.from);
        if (mono) return expect(heard, `performance ${seed}, row ${row}`).toEqual(held.slice(0, 1).map((p) => p.key));
        // The last row of a note can be missing: fingers overlap a little in a melody.
        for (const { key, to } of held) if (row < to - 1) expect(heard, `performance ${seed}, row ${row}`).toContain(key);
        for (const key of heard) expect(held.map((p) => p.key), `performance ${seed}, row ${row}`).toContain(key);
      });
    }
  });
});
