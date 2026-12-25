import { describe, expect, it } from 'vitest';
import { parseNote } from '../src/song/notes';
import { NOTE_OFF, emptyPattern, type Song } from '../src/song/types';
import { canonInD, moonlight } from '../src/songs/classics';
import { cut, play, read } from '../src/songs/classics/score';

/** The notes that a track strikes, with the row in the whole song. */
function struck(song: Song, track: string): [row: number, note: number][] {
  const t = song.tracks.findIndex((x) => x.name === track);
  const notes: [number, number][] = [];
  let start = 0;
  for (const p of song.order.map((i) => song.patterns[i])) {
    p.cells.forEach((cells, row) => {
      if (cells[t].note >= 0 && cells[t].fx !== 'G') notes.push([start + row, cells[t].note]);
    });
    start += p.rows;
  }
  return notes;
}

describe('the classical pieces', () => {
  it('read a line of notes', () => {
    expect(read('G-4/4 A-4 ./2 B-4/8 | ~C-5/1', 10)).toEqual([[10, 'G-4', 4], [14, 'A-4', 4], [20, 'B-4', 8], [28, 'C-5', 1, 'D', 2]]);
  });

  it('do not strike a long note again where one pattern ends and the next begins', () => {
    const sheet = emptyPattern(1, 12);
    play(sheet, 0, 3, 'C-4/10', { vol: 80 });
    const [first, second] = cut(sheet, [['One', 8], ['Two', 4]]);
    expect(first.cells[0][0]).toMatchObject({ note: 60, fx: '' });
    expect(second.cells[0][0]).toEqual({ note: 60, inst: 3, vol: 80, fx: 'G', param: 1 });
    expect(second.cells[2][0].note).toBe(NOTE_OFF);
  });

  it('let the second and third voice of the canon play what the first one did, two and four bars later', () => {
    const song = canonInD();
    const first = struck(song, 'First');
    const end = 56 * 32;
    for (const [track, later] of [['Second', 64], ['Third', 128]] as const) {
      const copy = first.map(([row, note]) => [row + later, note]).filter(([row]) => row < end);
      expect(copy.length).toBeGreaterThan(500);
      expect(struck(song, track).filter(([row]) => row < end)).toEqual(copy);
    }
  });

  it('start the tune of the Moonlight Sonata where the score does', () => {
    // Bar 5, then the first notes of bars 10 and 16: a missing rest would move everything after it.
    const tune = new Map(struck(moonlight(), 'Tune'));
    const at = (bar: number, row: number) => tune.get((bar - 1) * 12 + row);
    expect([at(5, 9), at(10, 9), at(16, 0), at(42, 9), at(52, 0)]).toEqual(['G#4', 'G-4', 'C-5', 'G#4', 'D-5'].map(parseNote));
  });
});
