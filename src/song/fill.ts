// Fills the rows between values that are in a pattern already, so that a slow change needs only its two ends.

import { orderRegion, type Region } from './edit';
import { EMPTY, KNOB_COMMANDS, NOTE_OFF, type Cell, type Pattern, type Song } from './types';

/** Effects with a value that stays until the next one. The others belong to a note, and mean nothing in between. */
const LASTING = new Set<string>(['C', 'Q', 'M', 'P', 'F', ...KNOB_COMMANDS]);

const TEMPO = 'F';

export type Filled = 'effects' | 'volumes';

export interface Fill {
  /** What to write, and where. A cell may hold it already. */
  cells: { row: number; track: number; cell: Partial<Cell> }[];
  /** There are two values to fill between. */
  hasEnds: boolean;
  /** Two effects needed the same rows, and a cell has room for one. The one that begins first got them. */
  isCrowded: boolean;
}

/** What a track is doing when a row begins. */
interface Before {
  /** The instrument of the last note, which effects without a number go to. -1 if the pattern does not say. */
  inst: number;
  isHeld: boolean;
}

/** Values that belong together: one effect on one instrument, or the volumes of a track. */
interface Line {
  points: { row: number; value: number }[];
  /** What to write into a row for a value, or null if it cannot go there. The row is free, or one of the points. */
  write(row: number, value: number): Partial<Cell> | null;
  isFree(cell: Cell): boolean;
}

function walk(cells: Cell[]): Before[] {
  let inst = -1;
  // A note may go on from the pattern before.
  let isHeld = true;
  return cells.map((cell) => {
    const before = { inst, isHeld };
    if (cell.note >= 0) {
      if (cell.inst !== EMPTY) inst = cell.inst;
      isHeld = true;
    } else if (cell.note === NOTE_OFF) isHeld = false;
    return before;
  });
}

function effectLines(cells: Cell[], from: number, to: number): Line[] {
  const before = walk(cells);
  const first = cells.find((c) => c.note >= 0 && c.inst !== EMPTY)?.inst ?? -1;
  const lines = new Map<string, Line>();
  for (let row = from; row <= to; row++) {
    const { fx, param, inst, note } = cells[row];
    if (!LASTING.has(fx)) continue;
    const target = fx === TEMPO ? -1 : inst !== EMPTY ? inst : before[row].inst >= 0 ? before[row].inst : first;
    const key = `${fx} ${target}`;
    const isNumbered = inst !== EMPTY && note === EMPTY;
    if (!lines.has(key)) {
      lines.set(key, {
        points: [],
        isFree: (cell) => !cell.fx,
        write(at, value) {
          const cell = cells[at];
          const goesTo = cell.inst !== EMPTY ? cell.inst : before[at].inst;
          const effect = { fx, param: value };
          if (target < 0 || goesTo === target || (goesTo < 0 && !isNumbered)) return effect;
          // Without its number, the effect would go to another instrument.
          return cell.note === EMPTY && cell.inst === EMPTY ? { ...effect, inst: target } : null;
        },
      });
    }
    lines.get(key)!.points.push({ row, value: param });
  }
  return [...lines.values()];
}

function volumeLine(cells: Cell[], from: number, to: number, isDrums: (inst: number) => boolean): Line {
  const before = walk(cells);
  const points = [];
  for (let row = from; row <= to; row++) if (cells[row].vol !== EMPTY) points.push({ row, value: cells[row].vol });
  return {
    points,
    isFree: (cell) => cell.vol === EMPTY,
    write(at, value) {
      const { note } = cells[at];
      // Between notes, a volume changes the one that is held. A drum is only struck, and rings by itself.
      const isHeard = note >= 0 || (note === EMPTY && before[at].isHeld && !isDrums(before[at].inst));
      return isHeard ? { vol: value } : null;
    },
  };
}

type Point = Line['points'][number];

const between = (a: Point, b: Point, row: number) => Math.round(a.value + ((b.value - a.value) * (row - a.row)) / (b.row - a.row));

/**
 * Even steps between the values of a selection, for its effects or its volumes. Only free rows are written: notes, other
 * effects and the values that are there stay. With `straight`, the values between the first and the last are replaced.
 */
export function fillBetween(song: Song, pattern: Pattern, region: Region, what: Filled, straight = false): Fill {
  const { r0, r1, t0, t1 } = orderRegion(region);
  const isDrums = (inst: number) => song.instruments[inst]?.kind === 'drums';
  const filled: Fill = { cells: [], hasEnds: false, isCrowded: false };
  for (let track = t0; track <= t1; track++) {
    const cells = pattern.cells.map((row) => row[track]);
    const taken = new Set<number>();
    for (const { points, isFree, write } of what === 'effects' ? effectLines(cells, r0, r1) : [volumeLine(cells, r0, r1, isDrums)]) {
      if (points.length < 2) continue;
      filled.hasEnds = true;
      const ends = straight ? [points[0], points[points.length - 1]] : points;
      const own = new Set(points.map(({ row }) => row));
      ends.slice(1).forEach((b, i) => {
        const a = ends[i];
        for (let row = a.row + 1; row < b.row; row++) {
          if (!(isFree(cells[row]) || own.has(row))) continue;
          const cell = write(row, between(a, b, row));
          if (!cell) continue;
          if (taken.has(row)) {
            filled.isCrowded = true;
            continue;
          }
          taken.add(row);
          filled.cells.push({ row, track, cell });
        }
      });
    }
  }
  return filled;
}
