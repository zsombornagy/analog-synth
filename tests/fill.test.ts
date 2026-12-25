import { beforeEach, describe, expect, it } from 'vitest';
import { FilledSteps, fillBetween, type Filled } from '../src/song/fill';
import { EMPTY, NOTE_OFF, emptyPattern, type Cell, type Pattern, type Song } from '../src/song/types';
import { firstLight } from '../src/songs/first-light';

let song: Song;
let p: Pattern;
let bass: number;
let drums: number;
let steps: FilledSteps;
beforeEach(() => {
  steps = new FilledSteps();
  song = firstLight();
  p = emptyPattern(4, 16);
  bass = song.instruments.findIndex((i) => i.kind === 'synth');
  drums = song.instruments.findIndex((i) => i.kind === 'drums');
});

const set = (row: number, track: number, cell: Partial<Cell>) => Object.assign(p.cells[row][track], cell);
const TRACK = { r0: 0, t0: 0, r1: 15, t1: 0 };

/** Fills, writes the result into the pattern, and says how it went. */
function fill(what: Filled = 'effects', region = TRACK) {
  const result = fillBetween(song, p, region, what, (row, track) => steps.has(0, what, row, track, p.cells[row][track]));
  for (const { row, track, cell } of result.cells) steps.add(0, what, row, track, Object.assign(p.cells[row][track], cell));
  return result;
}
const params = (track = 0) => p.cells.map((row) => (row[track].fx ? row[track].param : null));
const volumes = (track = 0) => p.cells.map((row) => (row[track].vol === EMPTY ? null : row[track].vol));

describe('filling between effects', () => {
  it('writes even steps, whichever way the block was dragged', () => {
    set(0, 0, { note: 48, inst: bass, fx: 'C', param: 0x40 });
    set(8, 0, { fx: 'C', param: 0x80 });
    fill('effects', { r0: 8, t0: 0, r1: 0, t1: 0 });
    expect(params().slice(0, 10)).toEqual([0x40, 0x48, 0x50, 0x58, 0x60, 0x68, 0x70, 0x78, 0x80, null]);
    expect(p.cells[4][0]).toEqual({ note: EMPTY, inst: EMPTY, vol: EMPTY, fx: 'C', param: 0x60 });
  });

  it('goes through every value on the way, and leaves notes and other effects alone', () => {
    set(0, 0, { note: 48, inst: bass, fx: 'C', param: 0 });
    set(2, 0, { note: 50, inst: bass, vol: 70 });
    set(3, 0, { note: 52, inst: bass, fx: 'D', param: 1 });
    set(4, 0, { fx: 'C', param: 40 });
    set(6, 0, { fx: 'C', param: 20 });
    fill();
    expect(params().slice(0, 7)).toEqual([0, 10, 20, 1, 40, 30, 20]);
    expect(p.cells[2][0]).toEqual({ note: 50, inst: bass, vol: 70, fx: 'C', param: 20 });
    expect(p.cells[3][0].fx).toBe('D');
  });

  it('needs the same effect twice, and one that stays', () => {
    set(0, 0, { fx: 'C', param: 0 });
    set(4, 0, { fx: 'Q', param: 40 });
    set(0, 1, { fx: 'R', param: 1 });
    set(4, 1, { fx: 'R', param: 6 });
    expect(fill('effects', { ...TRACK, t1: 1 })).toEqual({ cells: [], hasEnds: false });
  });

  it('fills each track by itself', () => {
    for (const track of [0, 1, 2]) set(0, track, { fx: 'P', param: 0 });
    for (const track of [0, 1, 2]) set(4, track, { fx: 'P', param: 40 * (track + 1) });
    fill('effects', { ...TRACK, t1: 1 });
    expect([0, 1, 2].map((track) => params(track)[2])).toEqual([20, 40, null]);
  });

  it('repeats the number of an instrument that does not play on the track', () => {
    set(0, 0, { inst: bass, fx: 'E', param: 0 });
    set(4, 0, { inst: bass, fx: 'E', param: 40 });
    fill();
    expect(p.cells.slice(0, 5).map((row) => row[0].inst)).toEqual(Array(5).fill(bass));
  });

  it('never turns a knob of another instrument', () => {
    set(0, 0, { note: 48, inst: bass, fx: 'E', param: 0 });
    set(2, 0, { note: 60, inst: drums });
    set(4, 0, { inst: bass, fx: 'E', param: 40 });
    fill();
    expect(p.cells.slice(0, 5).map((row) => [row[0].inst, row[0].fx])).toEqual([[bass, 'E'], [EMPTY, 'E'], [drums, ''], [bass, 'E'], [bass, 'E']]);
  });
});

describe('filling again', () => {
  /** Types the values of an effect, one in each row, with null for an empty one. */
  const type = (...values: (number | null)[]) => values.forEach((param, row) => param !== null && set(row, 0, { fx: 'C', param }));
  const filledTo = (...values: number[]) => expect(params().slice(0, values.length)).toEqual(values);

  it('writes other steps after an end was changed, however few', () => {
    type(0, null, null, 30);
    fill();
    filledTo(0, 10, 20, 30);
    type(0, 10, 20, 60);
    fill();
    filledTo(0, 20, 40, 60);
    type(0, 20, 0);
    p.cells[3][0] = { note: EMPTY, inst: EMPTY, vol: EMPTY, fx: '', param: 0 };
    fill();
    filledTo(0, 0, 0);
  });

  it.each([
    ['goes up and down', [0, null, null, null, 200, null, null, null, 0], [0, 50, 100, 150, 200, 150, 100, 50, 0]],
    ['drops at the end', [0, null, null, null, 200, 0], [0, 50, 100, 150, 200, 0]],
  ])('keeps a shape that %s', (_, typed, shape) => {
    type(...typed);
    fill();
    filledTo(...shape);
    fill();
    filledTo(...shape);
  });

  it('keeps a value that was typed over a step', () => {
    type(0, null, null, null, 80);
    fill();
    type(0, 20, 0, 60, 80);
    fill();
    filledTo(0, 0, 0, 40, 80);
  });

  it('keeps the steps at both ends of a selection inside an earlier fill', () => {
    type(0, null, null, null, null, null, 60);
    fill();
    fill('effects', { ...TRACK, r0: 1, r1: 4 });
    filledTo(0, 10, 20, 30, 40, 50, 60);
  });

  it.each([[[100, 60, 60, 60, 100]], [[100, 60, 80, 60, 60]], [[0, 10, 20, 30, 80]]])('never changes values that were typed: %s', (typed) => {
    typed.forEach((vol, row) => set(row, 0, { note: 60, inst: drums, vol, fx: 'P', param: vol }));
    for (const what of ['volumes', 'effects'] as const) expect(fill(what)).toEqual({ cells: [], hasEnds: true });
  });
});

describe('filling between volumes', () => {
  it('fades a note that is held, up to where it ends', () => {
    set(0, 0, { note: 48, inst: bass, vol: 80 });
    set(3, 0, { note: NOTE_OFF });
    set(5, 0, { note: 48, inst: bass });
    set(8, 0, { vol: 0 });
    fill('volumes');
    expect(volumes().slice(0, 9)).toEqual([80, 70, 60, null, null, 30, 20, 10, 0]);
  });

  it('writes only on the strokes of a drum', () => {
    for (const row of [0, 2, 4]) set(row, 0, { note: 60, inst: drums });
    p.cells[0][0].vol = 20;
    p.cells[4][0].vol = 100;
    fill('volumes');
    expect(volumes().slice(0, 5)).toEqual([20, null, 60, null, 100]);
  });

  it('does not touch volumes while filling effects, and the other way round', () => {
    set(0, 0, { note: 48, inst: bass, vol: 80, fx: 'C', param: 0 });
    set(4, 0, { vol: 40, fx: 'C', param: 40 });
    fill();
    expect(volumes().slice(0, 5)).toEqual([80, null, null, null, 40]);
    fill('volumes');
    expect(volumes().slice(0, 5)).toEqual([80, 70, 60, 50, 40]);
  });
});
