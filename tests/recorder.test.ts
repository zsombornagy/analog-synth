import { beforeEach, describe, expect, it } from 'vitest';
import { Recorder } from '../src/state/recorder';
import { NOTE_OFF, emptyPattern, type Song } from '../src/song/types';
import { blankSong } from '../src/songs/blank';

/** Seconds from one row to the next. */
const ROW = 0.1;

let song: Song;
let full: number;
let recorder: Recorder;
let row: number;
beforeEach(() => {
  song = blankSong();
  song.patterns = [emptyPattern(song.tracks.length, 16)];
  song.instruments = ['Lead', 'Pad', 'Kit'].map((name) => ({ ...structuredClone(song.instruments[0]), name }));
  for (const inst of song.instruments) inst.patch.voiceMode = 0;
  song.instruments[2].kind = 'drums';
  full = row = 0;
  recorder = new Recorder({
    get song() {
      return song;
    },
    cursorTrack: 1,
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
    expect(track(1)).toBe('2:60 5:64 9:X');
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
    recorder.finish();
    expect(track(1)).toBe('3:60 4:X');
  });

  it('ends what is still held when it is over', () => {
    press(60, 2);
    release(60, 5.6);
    press(64, 7);
    recorder.finish();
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

  it('puts a note-off in the nearest row too', () => {
    press(60, 2);
    playTo(6);
    recorder.cut(4.7 * ROW);
    release(60, 8);
    playTo(10);
    expect(track(1)).toBe('2:60 5:X');
  });
});
