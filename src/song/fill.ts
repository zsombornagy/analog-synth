// Fills the rows between values that are in a pattern already, so that a slow change needs only its two ends.

import { orderRegion, type Region } from './edit';
import { EMPTY, KNOB_COMMANDS, NOTE_OFF, type Cell, type Pattern, type Song } from './types';

/** Effects with a value that stays until the next one. The others belong to a note, and mean nothing in between. */
const LASTING = new Set<string>(['C', 'Q', 'M', 'P', 'F', ...KNOB_COMMANDS]);

const TEMPO = 'F';

export type Filled = 'effects' | 'volumes';

export interface Fill {
  /** What the rows between the values should hold, and where. Some may hold it already. */
  cells: { row: number; track: number; cell: Partial<Cell> }[];
  /** There are two values to fill between. */
  hasEnds: boolean;
}

/**
 * Remembers what fills have written, so that filling again replaces only that. From the values alone, the steps of a
 * fill cannot be told from a shape that someone typed.
 */
export class FilledSteps {
  private readonly values = new Map<string, string>();

  add(pattern: number, what: Filled, row: number, track: number, cell: Cell) {
    this.values.set(this.key(pattern, what, row, track), this.valueOf(what, cell));
  }

  /** Whether a fill wrote this, and nobody has changed it since. */
  has(pattern: number, what: Filled, row: number, track: number, cell: Cell): boolean {
    return this.values.get(this.key(pattern, what, row, track)) === this.valueOf(what, cell);
  }

  private key = (...place: (string | number)[]) => place.join(' ');
  private valueOf = (what: Filled, { fx, param, vol }: Cell) => (what === 'effects' ? `${fx}${param}` : String(vol));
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
}

/** Whether a row holds a step of an earlier fill, which counts as free. */
type IsStep = (row: number) => boolean;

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

function effectLines(cells: Cell[], from: number, to: number, isStep: IsStep): Line[] {
  const before = walk(cells);
  const first = cells.find((c) => c.note >= 0 && c.inst !== EMPTY)?.inst ?? -1;
  const lines = new Map<string, Line>();
  for (let row = from; row <= to; row++) {
    const { fx, param, inst, note } = cells[row];
    if (!LASTING.has(fx) || isStep(row)) continue;
    const target = fx === TEMPO ? -1 : inst !== EMPTY ? inst : before[row].inst >= 0 ? before[row].inst : first;
    const key = `${fx} ${target}`;
    const isNumbered = inst !== EMPTY && note === EMPTY;
    if (!lines.has(key)) {
      lines.set(key, {
        points: [],
        write(at, value) {
          const cell = cells[at];
          if (cell.fx && !isStep(at)) return null;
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

function volumeLine(cells: Cell[], from: number, to: number, isStep: IsStep, isDrums: (inst: number) => boolean): Line {
  const before = walk(cells);
  const points = [];
  for (let row = from; row <= to; row++) if (cells[row].vol !== EMPTY && !isStep(row)) points.push({ row, value: cells[row].vol });
  return {
    points,
    write(at, value) {
      const { note, vol } = cells[at];
      if (vol !== EMPTY && !isStep(at)) return null;
      // Between notes, a volume changes the one that is held. A drum is only struck, and rings by itself.
      const isHeard = note >= 0 || (note === EMPTY && before[at].isHeld && !isDrums(before[at].inst));
      return isHeard ? { vol: value } : null;
    },
  };
}

type Point = Line['points'][number];

const between = (a: Point, b: Point, row: number) => Math.round(a.value + ((b.value - a.value) * (row - a.row)) / (b.row - a.row));

/**
 * Even steps between the values of a selection, for its effects or its volumes. Notes, other effects and every value that
 * was typed stay. Those that an earlier fill has written, as `isStep` says, are replaced.
 */
export function fillBetween(song: Song, pattern: Pattern, region: Region, what: Filled, isStep: (row: number, track: number) => boolean = () => false): Fill {
  const { r0, r1, t0, t1 } = orderRegion(region);
  const isDrums = (inst: number) => song.instruments[inst]?.kind === 'drums';
  const filled: Fill = { cells: [], hasEnds: false };
  for (let track = t0; track <= t1; track++) {
    const cells = pattern.cells.map((row) => row[track]);
    // The selection may begin or end in the middle of an earlier fill. What is there is then an end of this one.
    const isInner = (row: number) => row > r0 && row < r1 && isStep(row, track);
    const lines = what === 'effects' ? effectLines(cells, r0, r1, isInner) : [volumeLine(cells, r0, r1, isInner, isDrums)];
    const taken = new Set<number>();
    for (const { points, write } of lines) {
      points.slice(1).forEach((b, i) => {
        const a = points[i];
        filled.hasEnds = true;
        for (let row = a.row + 1; row < b.row; row++) {
          const cell = taken.has(row) ? null : write(row, between(a, b, row));
          if (!cell) continue;
          taken.add(row);
          filled.cells.push({ row, track, cell });
        }
      });
    }
  }
  return filled;
}
