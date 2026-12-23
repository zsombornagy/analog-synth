// Edits to a song: plain functions that change the song they are given. The store wraps
// them with undo; tests call them directly.

import { MAX_NOTE, MIN_NOTE } from './notes';
import { EMPTY, MAX_ROWS, MAX_TRACKS, emptyCell, type Cell, type Pattern, type Song } from './types';

/** A block of cells, both corners included. */
export interface Region {
  r0: number;
  t0: number;
  r1: number;
  t1: number;
}

/** The same block with its corners in order, whichever way it was dragged. */
export const orderRegion = (r: Region): Region => ({
  r0: Math.min(r.r0, r.r1),
  r1: Math.max(r.r0, r.r1),
  t0: Math.min(r.t0, r.t1),
  t1: Math.max(r.t0, r.t1),
});

function forEachCell(p: Pattern, region: Region, fn: (c: Cell) => void) {
  const { r0, r1, t0, t1 } = orderRegion(region);
  for (const row of p.cells.slice(r0, r1 + 1)) for (const c of row.slice(t0, t1 + 1)) fn(c);
}

// ── Blocks of cells ──────────────────────────────────────────────────────

export function copyCells(p: Pattern, region: Region): Cell[][] {
  const { r0, r1, t0, t1 } = orderRegion(region);
  return p.cells.slice(r0, r1 + 1).map((row) => row.slice(t0, t1 + 1).map((c) => ({ ...c })));
}

/** Pastes with its top left corner at the given cell. Whatever falls outside the pattern is dropped. */
export function pasteCells(p: Pattern, row: number, track: number, block: Cell[][]) {
  block.forEach((cells, dr) => {
    const target = p.cells[row + dr];
    cells.forEach((c, dt) => {
      if (target?.[track + dt]) target[track + dt] = { ...c };
    });
  });
}

export function clearCells(p: Pattern, region: Region) {
  forEachCell(p, region, (c) => Object.assign(c, emptyCell()));
}

export function transposeCells(p: Pattern, region: Region, semitones: number) {
  forEachCell(p, region, (c) => {
    if (c.note >= 0) c.note = Math.max(MIN_NOTE, Math.min(MAX_NOTE, c.note + semitones));
  });
}

/** Pushes one track down a row from the given row on. Its last cell falls off the end. */
export function insertCell(p: Pattern, row: number, track: number) {
  for (let r = p.rows - 1; r > row; r--) p.cells[r][track] = p.cells[r - 1][track];
  p.cells[row][track] = emptyCell();
}

// ── Patterns, tracks and instruments ─────────────────────────────────────

export function resizePattern(p: Pattern, rows: number) {
  const n = Math.max(1, Math.min(MAX_ROWS, Math.round(rows) || 64));
  const tracks = p.cells[0].length;
  while (p.cells.length < n) p.cells.push(Array.from({ length: tracks }, emptyCell));
  p.cells.length = n;
  p.rows = n;
}

/** Adds a pattern and plays it right after the given slot of the song order. Returns its number. */
export function insertPattern(song: Song, p: Pattern, afterSlot: number): number {
  song.patterns.push(p);
  song.order.splice(afterSlot + 1, 0, song.patterns.length - 1);
  return song.patterns.length - 1;
}

/** Removes a pattern and its slots, and renumbers the order around it. */
export function deletePattern(song: Song, index: number) {
  song.patterns.splice(index, 1);
  song.order = song.order.filter((p) => p !== index).map((p) => (p > index ? p - 1 : p));
  if (song.order.length === 0) song.order = [0];
}

export function setTrackCount(song: Song, tracks: number) {
  const n = Math.max(1, Math.min(MAX_TRACKS, tracks));
  while (song.tracks.length < n) song.tracks.push({ name: `Track ${song.tracks.length + 1}`, mute: false, solo: false });
  song.tracks.length = n;
  for (const p of song.patterns) {
    for (const row of p.cells) {
      while (row.length < n) row.push(emptyCell());
      row.length = n;
    }
  }
}

const allCells = (song: Song) => song.patterns.flatMap((p) => p.cells.flat());

export const isInstrumentUsed = (song: Song, index: number) => allCells(song).some((c) => c.inst === index);

/** Removes an instrument and renumbers the ones after it. Cells that used it lose their number. */
export function deleteInstrument(song: Song, index: number) {
  song.instruments.splice(index, 1);
  for (const c of allCells(song)) {
    if (c.inst === index) c.inst = EMPTY;
    else if (c.inst > index) c.inst--;
  }
}
