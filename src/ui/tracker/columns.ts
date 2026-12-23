import { hex2, noteName } from '../../song/notes';
import { EMPTY, NOTE_OFF, type Cell } from '../../song/types';
import { tintClass } from '../instrument-look';

/** Cursor positions within a cell: `C-4 02 64 C80`. */
export const COLUMN = { note: 0, inst: 1, vol: 3, fx: 5, param: 6 } as const;
export const COLUMNS = 8;

/** The two-digit hex fields. A digit's place is its offset from the field's first column. */
export type HexField = 'inst' | 'vol' | 'param';

export function hexFieldAt(col: number): { field: HexField; high: boolean } | null {
  for (const field of ['inst', 'vol', 'param'] as const) {
    if (col === COLUMN[field]) return { field, high: true };
    if (col === COLUMN[field] + 1) return { field, high: false };
  }
  return null;
}

const span = (cls: string, col: number, text: string, empty: boolean) => `<span class="${cls}${empty ? ' e' : ''}" data-c="${col}">${text}</span>`;

const digits = (cls: string, col: number, text: string, empty: boolean) => span(cls, col, text[0], empty) + span(cls, col + 1, text[1], empty);

/** A cell as HTML. Built as text because a pattern can have thousands of them. */
export function cellHtml(c: Cell, track: number): string {
  const note = c.note === NOTE_OFF ? '<b class="off">===</b>' : noteName(c.note);
  const noFx = c.fx === '';
  return (
    `<span class="cell${c.inst >= 0 ? ` ${tintClass(c.inst)}` : ''}" data-t="${track}">` +
    span('n', COLUMN.note, note, c.note === EMPTY) +
    digits('i', COLUMN.inst, hex2(c.inst), c.inst < 0) +
    digits('v', COLUMN.vol, hex2(c.vol), c.vol < 0) +
    span('f', COLUMN.fx, c.fx || '·', noFx) +
    digits('p', COLUMN.param, noFx ? '··' : hex2(c.param), noFx) +
    '</span>'
  );
}
