import { clearCells, copyCells, insertCell, pasteCells, transposeCells, type Region } from '../../song/edit';
import { FilledSteps, fillBetween } from '../../song/fill';
import { knobFor } from '../../song/knobs';
import { labelOf } from '../../song/param-spec';
import { EFFECT_KEYS, EMPTY, NOTE_OFF, emptyCell, isKnobCommand, type Cell, type KnobCommand, type Pattern } from '../../song/types';
import { store } from '../../state/store';
import { liveKeys } from '../live-keys';
import { popup } from '../popup';
import { recordNote, recordNoteOff } from './recording';
import { COLUMN, COLUMNS, hexFieldAt } from './columns';

const PAGE_ROWS = 16;
const MAX_VOLUME = 0x7f;

let clipboard: Cell[][] = [];

// ── Editing at the cursor ────────────────────────────────────────────────

const editPattern = (fn: (p: Pattern) => void, merge = '') => store.change((s) => fn(s.patterns[store.patternIndex]), { merge, scope: 'cells' });

const editCell = (fn: (c: Cell) => void) => editPattern((p) => fn(p.cells[store.cursor.row][store.cursor.track]));

/** The selection, or just the cell under the cursor. */
function region(): Region {
  const { row, track } = store.cursor;
  return store.selection ?? { r0: row, r1: row, t0: track, t1: track };
}

function copy() {
  clipboard = copyCells(store.pattern, region());
  store.status(`Copied ${clipboard.length} rows × ${clipboard[0].length} tracks`);
}

function cut() {
  copy();
  editPattern((p) => clearCells(p, region()));
}

function paste() {
  if (clipboard.length === 0) return store.status('Nothing copied yet');
  editPattern((p) => pasteCells(p, store.cursor.row, store.cursor.track, clipboard));
  store.status('Pasted');
}

/** Selects the track of the cursor, or the whole pattern if that track is selected already. */
function selectAll() {
  const { selection, cursor: { track }, pattern, song } = store;
  const r1 = pattern.rows - 1;
  const whole = selection
    && Math.min(selection.r0, selection.r1) === 0 && Math.max(selection.r0, selection.r1) === r1
    && Math.min(selection.t0, selection.t1) <= track && track <= Math.max(selection.t0, selection.t1);
  const [t0, t1] = whole ? [0, song.tracks.length - 1] : [track, track];
  store.moveCursor({}, { r0: 0, t0, r1, t1 });
  store.status(whole ? 'Selected the whole pattern' : `Selected the track ${song.tracks[track].name}. The same keys again select the whole pattern`);
}

const transpose = (semitones: number) => editPattern((p) => transposeCells(p, region(), semitones), 'transpose');

/** What fills have written into the open song. */
let filled = { song: store.songId, steps: new FilledSteps() };

/** Fills the rows between the values of the selection: volumes if the cursor is in their column, and effects otherwise. */
export function fill() {
  const { cursor: { col }, patternIndex, pattern } = store;
  const what = col >= COLUMN.vol && col < COLUMN.fx ? 'volumes' : 'effects';
  if (filled.song !== store.songId) filled = { song: store.songId, steps: new FilledSteps() };
  const { steps } = filled;
  const { cells, hasEnds } = fillBetween(store.song, pattern, region(), what, (row, track) => steps.has(patternIndex, what, row, track, pattern.cells[row][track]));
  const changed = cells.filter(({ row, track, cell }) => Object.entries(cell).some(([field, value]) => pattern.cells[row][track][field as keyof Cell] !== value));
  if (changed.length === 0) {
    popup('Fill', 'Nothing to fill');
    if (hasEnds) return store.status(cells.length ? 'These rows are filled already' : 'No row between the values is free. Values that were typed, and rows with another effect, are not changed');
    return store.status(what === 'volumes'
      ? 'Fill needs a selection with a volume in its first and last row'
      : 'Fill needs a selection with the same effect in its first and last row, such as C40 and CFF. For volumes, the cursor has to be in their column');
  }
  editPattern((p) => changed.forEach(({ row, track, cell }) => Object.assign(p.cells[row][track], cell)));
  // The first change of a song that comes with the app makes it another one.
  filled.song = store.songId;
  for (const { row, track } of cells) steps.add(patternIndex, what, row, track, store.pattern.cells[row][track]);
  const count = new Set(changed.map(({ row }) => row)).size;
  const rows = count === 1 ? '1 row' : `${count} rows`;
  popup('Filled', rows);
  store.status(`Filled the ${what} of ${rows}`);
}

function clearField() {
  const { col } = store.cursor;
  editCell((c) => {
    if (col < COLUMN.vol) Object.assign(c, { note: EMPTY, inst: EMPTY });
    else if (col < COLUMN.fx) c.vol = EMPTY;
    else Object.assign(c, { fx: '', param: 0 });
  });
}

function erase(e: KeyboardEvent): boolean {
  if (!store.editing) return false;
  if (store.selection) {
    editPattern((p) => clearCells(p, region()));
    return true;
  }
  if (e.shiftKey) editCell((c) => Object.assign(c, emptyCell()));
  else clearField();
  store.advance(e.code === 'Backspace' ? -1 : store.step);
  return true;
}

// ── Moving ───────────────────────────────────────────────────────────────

/** What moves: the corner of the selection that was placed last, if that is being extended, or the cursor. */
function moving(extend: boolean) {
  const { cursor, selection } = store;
  return extend && selection ? { row: selection.r1, track: selection.t1 } : cursor;
}

/** Moves by rows and tracks. Extending a selection stops at the edges; otherwise the cursor wraps. */
function move(rows: number, tracks: number, extend: boolean) {
  const { selection, pattern, song } = store;
  const cursor = moving(extend);
  const wrap = (v: number, n: number) => (extend ? Math.max(0, Math.min(n - 1, v)) : (v + n) % n);
  const row = wrap(cursor.row + rows, pattern.rows);
  const track = wrap(cursor.track + tracks, song.tracks.length);
  const from = selection ?? { r0: cursor.row, t0: cursor.track };
  store.moveCursor({ row, track }, extend ? { r0: from.r0, t0: from.t0, r1: row, t1: track } : null);
}

/** Moves through a cell's columns and on into the next track. */
function moveColumn(by: 1 | -1) {
  const col = store.cursor.col + by;
  if (col >= 0 && col < COLUMNS) return store.moveCursor({ col });
  move(0, by, false);
  store.moveCursor({ col: by > 0 ? 0 : COLUMNS - 1 });
}

/** Moves by up to a page, stopping at the ends. */
function movePage(direction: 1 | -1, extend: boolean) {
  const { row } = moving(extend);
  const to = Math.max(0, Math.min(store.pattern.rows - 1, row + direction * PAGE_ROWS));
  move(to - row, 0, extend);
}

// ── Typing ───────────────────────────────────────────────────────────────

function typeNote(e: KeyboardEvent): boolean {
  if (store.editing && (e.code === 'Digit1' || e.code === 'Backquote')) {
    if (store.recording) {
      if (!e.repeat) recordNoteOff();
    } else {
      editCell((c) => Object.assign(c, { note: NOTE_OFF, inst: EMPTY }));
      store.advance();
    }
    return true;
  }
  const note = liveKeys.press(e);
  if (note === null) return false;
  if (store.editing && !e.repeat) writeNote(note);
  return true;
}

interface Played {
  /** The key that plays it, as in `store.live.held`. */
  key?: number;
  /** Without one, the cell keeps its volume. */
  velocity?: number;
  instrument?: number;
}

/** Writes a note at the cursor and moves on, or records it where the song is. */
export function writeNote(note: number, { key = note, velocity, instrument = store.instrumentIndex }: Played = {}) {
  if (store.recording) return recordNote(key, note, instrument, velocity);
  editCell((c) => {
    c.note = note;
    c.inst = instrument;
    if (velocity !== undefined) c.vol = Math.round(velocity * MAX_VOLUME);
  });
  store.advance();
}

/** Says which knob an effect turns, on the instrument of this cell or the last one above it. */
function sayKnob(command: KnobCommand) {
  const { row, track } = store.cursor;
  const above = store.pattern.cells.slice(0, row + 1).map((cells) => cells[track].inst).filter((i) => i >= 0);
  const inst = store.song.instruments[above.at(-1) ?? -1];
  if (!inst) return store.status(`${command} turns a knob of the instrument that plays on this track`);
  const knob = knobFor(inst, command);
  store.status(knob ? `${command} turns ${labelOf(knob.spec)} of ${inst.name}` : `${command} does nothing on ${inst.name} yet. Its knob is chosen on the Synth page, under "Knobs for the song"`);
}

function typeEffect(key: string): boolean {
  if (!EFFECT_KEYS.has(key)) return false;
  if (store.editing) {
    editCell((c) => (c.fx = key));
    if (isKnobCommand(key)) sayKnob(key);
    moveColumn(1);
  }
  return true;
}

function typeDigit(key: string): boolean {
  const place = hexFieldAt(store.cursor.col);
  if (!place || !/^[0-9A-F]$/.test(key)) return false;
  if (!store.editing) return true;
  const { field, high } = place;
  const digit = parseInt(key, 16);
  const limit = { inst: store.song.instruments.length - 1, vol: MAX_VOLUME, param: 0xff }[field];
  editCell((c) => {
    const old = Math.max(0, c[field]);
    c[field] = Math.min(limit, high ? (digit << 4) | (old & 0x0f) : (old & 0xf0) | digit);
    // A parameter needs an effect; cutoff is the one most often wanted.
    if (field === 'param' && !c.fx) c.fx = 'C';
  });
  if (high) moveColumn(1);
  else {
    store.moveCursor({ col: store.cursor.col - 1 });
    store.advance();
  }
  return true;
}

// ── Key map ──────────────────────────────────────────────────────────────

const COMMANDS: Record<string, (e: KeyboardEvent) => void> = {
  KeyA: selectAll,
  KeyC: copy,
  KeyX: cut,
  KeyV: paste,
  KeyI: (e) => {
    if (!e.repeat) fill();
  },
  ArrowUp: (e) => transpose(e.shiftKey ? 12 : 1),
  ArrowDown: (e) => transpose(e.shiftKey ? -12 : -1),
};

const ACTIONS: Record<string, (e: KeyboardEvent) => boolean | void> = {
  ArrowUp: (e) => move(-1, 0, e.shiftKey),
  ArrowDown: (e) => move(1, 0, e.shiftKey),
  ArrowLeft: (e) => (e.shiftKey ? move(0, -1, true) : moveColumn(-1)),
  ArrowRight: (e) => (e.shiftKey ? move(0, 1, true) : moveColumn(1)),
  Tab: (e) => {
    move(0, e.shiftKey ? -1 : 1, false);
    store.moveCursor({ col: COLUMN.note });
  },
  PageUp: (e) => movePage(-1, e.shiftKey),
  PageDown: (e) => movePage(1, e.shiftKey),
  Home: (e) => move(-moving(e.shiftKey).row, 0, e.shiftKey),
  End: (e) => move(store.pattern.rows - 1 - moving(e.shiftKey).row, 0, e.shiftKey),
  Escape: () => (store.selection ? store.moveCursor({}) : store.setEditing(!store.editing)),
  Delete: erase,
  Backspace: erase,
  Insert: () => {
    if (store.editing) editPattern((p) => insertCell(p, store.cursor.row, store.cursor.track));
  },
};

/** Handles a key while the tracker is showing. Returns true when it used it. */
export function patternKeydown(e: KeyboardEvent): boolean {
  if (e.metaKey || e.ctrlKey) {
    // With Alt or Shift, this opens the developer tools of the browser.
    if (e.code === 'KeyI' && (e.altKey || e.shiftKey)) return false;
    const command = COMMANDS[e.code];
    command?.(e);
    return command !== undefined;
  }
  const action = ACTIONS[e.code];
  if (action) return action(e) !== false;
  if (store.cursor.col === COLUMN.note) return typeNote(e);
  const key = e.key.toUpperCase();
  return store.cursor.col === COLUMN.fx ? typeEffect(key) : typeDigit(key);
}
