// A song with its empty cells squeezed out: about a tenth of the size. Used by share links and the saved songs.

import { validateSong } from './validate';
import { emptyCell, isEmptyCell, type Cell, type Song } from './types';

/** 0 for an empty cell, else [note, instrument, volume, effect, parameter]. */
type PackedCell = 0 | [number, number, number, string, number];
interface PackedPattern {
  n: string;
  r: number;
  c: PackedCell[][];
  /** The section, in a generated song. */
  s?: number;
}
export type PackedSong = Omit<Song, 'patterns'> & { patterns: PackedPattern[] };

const packCell = (c: Cell): PackedCell => (isEmptyCell(c) ? 0 : [c.note, c.inst, c.vol, c.fx, c.param]);

function unpackCell(c: PackedCell): Cell {
  if (c === 0) return emptyCell();
  const [note, inst, vol, fx, param] = c;
  return { note, inst, vol, fx, param };
}

export const packSong = (song: Song): PackedSong => ({
  ...song,
  patterns: song.patterns.map((p) => ({
    n: p.name,
    r: p.rows,
    c: p.cells.map((row) => row.map(packCell)),
    ...(p.section !== undefined && { s: p.section }),
  })),
});

/** Reads a song back, checking it on the way. Throws if it is not one. */
export function unpackSong(data: PackedSong): Song {
  const patterns = data.patterns.map((p) => ({ name: p.n, rows: p.r, cells: p.c.map((row) => row.map(unpackCell)), section: p.s }));
  return validateSong({ ...data, patterns });
}
