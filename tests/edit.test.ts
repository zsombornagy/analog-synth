import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearCells,
  copyCells,
  deleteInstrument,
  deletePattern,
  insertCell,
  insertPattern,
  isInstrumentUsed,
  pasteCells,
  resizePattern,
  setTrackCount,
  transposeCells,
} from '../src/song/edit';
import { validateSong } from '../src/song/validate';
import { EMPTY, NOTE_OFF, emptyPattern, type Pattern, type Song } from '../src/song/types';
import { blankSong } from '../src/songs/blank';

/** The notes of one track, top to bottom, with empty cells as null. */
const notes = (p: Pattern, track: number, rows = 4) => p.cells.slice(0, rows).map((r) => (r[track].note === EMPTY ? null : r[track].note));

let song: Song;
let p: Pattern;
beforeEach(() => {
  song = blankSong();
  p = song.patterns[0];
  p.cells[0][0].note = 60;
  p.cells[1][0].note = NOTE_OFF;
  p.cells[2][1].note = 64;
});

describe('blocks of cells', () => {
  it('copies a block dragged in any direction, and the copy stands alone', () => {
    const block = copyCells(p, { r0: 2, t0: 1, r1: 0, t1: 0 });
    expect(block.length).toBe(3);
    expect(block[0].length).toBe(2);
    p.cells[0][0].note = 72;
    expect(block[0][0].note).toBe(60);
  });

  it('pastes, dropping what falls outside the pattern', () => {
    const block = copyCells(p, { r0: 0, t0: 0, r1: 2, t1: 1 });
    pasteCells(p, 62, 7, block);
    expect(p.cells[62][7].note).toBe(60);
    expect(p.cells[63][7].note).toBe(NOTE_OFF);
    expect(p.cells.length).toBe(64);
    expect(p.cells[62].length).toBe(8);
  });

  it('transposes notes within the keyboard and leaves note-offs alone', () => {
    transposeCells(p, { r0: 0, t0: 0, r1: 3, t1: 1 }, 12);
    expect(notes(p, 0)).toEqual([72, NOTE_OFF, null, null]);
    transposeCells(p, { r0: 0, t0: 0, r1: 0, t1: 0 }, 100);
    expect(p.cells[0][0].note).toBe(119);
  });

  it('clears a block and pushes a track down', () => {
    insertCell(p, 0, 0);
    expect(notes(p, 0)).toEqual([null, 60, NOTE_OFF, null]);
    expect(notes(p, 1)).toEqual([null, null, 64, null]);
    clearCells(p, { r0: 0, t0: 0, r1: 3, t1: 0 });
    expect(notes(p, 0)).toEqual([null, null, null, null]);
  });
});

describe('patterns, tracks and instruments', () => {
  it('resizes a pattern, keeping its notes', () => {
    resizePattern(p, 100);
    expect(p.cells.length).toBe(100);
    resizePattern(p, 2);
    expect([p.rows, p.cells.length]).toEqual([2, 2]);
    expect(p.cells[0][0].note).toBe(60);
  });

  it('adds a pattern after a slot, and renumbers the order when one is deleted', () => {
    expect(insertPattern(song, emptyPattern(8, 64, 'B'), 0)).toBe(1);
    insertPattern(song, emptyPattern(8, 64, 'C'), 1);
    expect(song.order).toEqual([0, 1, 2]);
    deletePattern(song, 1);
    expect(song.order).toEqual([0, 1]);
    expect(song.patterns.map((x) => x.name)).toEqual(['', 'C']);
  });

  it('keeps an order even when the only pattern played is deleted', () => {
    song.patterns.push(emptyPattern(8));
    deletePattern(song, 0);
    expect(song.order).toEqual([0]);
  });

  it('adds and removes tracks in every pattern', () => {
    setTrackCount(song, 12);
    expect(song.tracks.length).toBe(12);
    expect(p.cells[5].length).toBe(12);
    setTrackCount(song, 99);
    expect(song.tracks.length).toBe(16);
    setTrackCount(song, 0);
    expect(p.cells[0].length).toBe(1);
  });

  it('renumbers cells when an instrument goes', () => {
    p.cells[0][0].inst = 2;
    p.cells[2][1].inst = 1;
    expect(isInstrumentUsed(song, 1)).toBe(true);
    expect(isInstrumentUsed(song, 0)).toBe(false);
    deleteInstrument(song, 1);
    expect(p.cells[0][0].inst).toBe(1);
    expect(p.cells[2][1].inst).toBe(EMPTY);
  });

  it('leaves a song that still loads unchanged', () => {
    insertPattern(song, emptyPattern(8, 32), 0);
    setTrackCount(song, 5);
    resizePattern(song.patterns[1], 48);
    deleteInstrument(song, 3);
    expect(validateSong(structuredClone(song))).toEqual(song);
  });
});
