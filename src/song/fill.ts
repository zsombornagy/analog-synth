// Fills the rows between values that are in a pattern already, so that a slow change needs only its two ends.

import { orderRegion, type Region } from './edit';
import { EMPTY, KNOB_COMMANDS, NOTE_OFF, type Cell, type Pattern, type Song } from './types';

/** Effects with a value that stays until the next one. The others belong to a note, and mean nothing in between. */
const LASTING = new Set<string>(['C', 'Q', 'M', 'P', 'F', ...KNOB_COMMANDS]);

const TEMPO = 'F';

export interface Fill {
  /** What to write, and where. */
  cells: { row: number; track: number; cell: Partial<Cell> }[];
  /** No row was free, so the steps of an earlier fill are written again. */
  again: boolean;
  /** There are two values to fill between, also if nothing is left to write. */
  hasEnds: boolean;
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
  /** What to write into a row for a value, or null if it cannot go there. */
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

/** Whether values look like the steps of one fill. A curve or accents do not, and too few of them may have been typed. */
const isEven = (points: Point[]) =>
  points.length > 2 && points.every((p) => Math.abs(p.value - between(points[0], points[points.length - 1], p.row)) <= 1);

/**
 * Even steps between the values of a selection, for its effects or its volumes. Notes and other effects stay.
 * If no row is free, the steps of an earlier fill are replaced, for when one of its ends has changed.
 */
export function fillBetween(song: Song, pattern: Pattern, region: Region, what: 'effects' | 'volumes'): Fill {
  const { r0, r1, t0, t1 } = orderRegion(region);
  const isDrums = (inst: number) => song.instruments[inst]?.kind === 'drums';
  const free: Fill['cells'] = [];
  const again: Fill['cells'] = [];
  let hasEnds = false;
  for (let track = t0; track <= t1; track++) {
    const cells = pattern.cells.map((row) => row[track]);
    const taken = new Set<number>();
    for (const { points, isFree, write } of what === 'effects' ? effectLines(cells, r0, r1) : [volumeLine(cells, r0, r1, isDrums)]) {
      if (points.length < 2) continue;
      hasEnds = true;
      const last = points[points.length - 1];
      points.slice(1).forEach((b, i) => {
        const a = points[i];
        for (let row = a.row + 1; row < b.row; row++) {
          if (taken.has(row) || !isFree(cells[row])) continue;
          const cell = write(row, between(a, b, row));
          if (!cell) continue;
          taken.add(row);
          free.push({ row, track, cell });
        }
      });
      const steps = points.slice(1, -1);
      if (!isEven(steps)) continue;
      for (const { row, value } of steps) {
        const even = between(points[0], last, row);
        if (even !== value) again.push({ row, track, cell: what === 'effects' ? { param: even } : { vol: even } });
      }
    }
  }
  return free.length ? { cells: free, again: false, hasEnds } : { cells: again, again: again.length > 0, hasEnds };
}
