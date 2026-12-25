import { store } from '../state/store';
import { ARROW_LEFT, ARROW_RIGHT, button, h } from './dom';

const OCTAVES = 6;
const LOWEST = 1;
const HIGHEST = LOWEST + OCTAVES - 1;
const WHITES_PER_OCTAVE = 7;
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);

/** A key that the song strikes stays lit for at least this long, in ms, or the eye would miss a drum. */
const SEEN_MS = 110;
/** A key that is struck again while it is lit goes up for this long, so that both can be seen. */
const UP_MS = 45;

const firstNote = (octave: number) => (octave + 1) * 12;

/**
 * The on-screen piano: click or drag across it, with as many fingers as you like. It lights up with whatever is being
 * played live, and in another colour with what the song plays on the selected instrument. Where the whole of it does not fit, it shows the current octave, with a button on each side to move.
 */
export function createPiano(): HTMLElement {
  const keys = new Map<number, HTMLElement>();
  /** How many white keys are to the left of the middle of each key. */
  const places = new Map<number, number>();
  let whites = 0;
  for (let note = firstNote(LOWEST); note <= firstNote(HIGHEST + 1); note++) {
    const pitch = note % 12;
    const black = BLACK_KEYS.has(pitch);
    const key = h('div', { class: `pk ${black ? 'black' : 'white'}`, dataset: { note: String(note) } });
    if (black) key.style.left = `calc(${whites} * var(--wk) - var(--bk) / 2)`;
    places.set(note, black ? whites : whites + 0.5);
    if (!black) whites++;
    if (pitch === 0) key.append(h('span', { class: 'pk-label' }, `C${note / 12 - 1}`));
    keys.set(note, key);
  }
  const board = h('div', { class: 'piano-keys', vars: { '--whites': String(whites) } }, ...keys.values());
  playWithPointers(board);
  store.on('notes', () => {
    const held = new Set([...store.live.held.values()].map(({ note }) => note));
    keys.forEach((el, note) => el.classList.toggle('held', held.has(note)));
  });
  store.on('midi', () => {
    const { midi, midiConnected, midiSplitting } = store.live;
    keys.forEach((el, note) => el.classList.toggle('split', midiConnected && midi.split && note === midi.splitAt));
    board.classList.toggle('splitting', midiSplitting);
  });

  const view = h('div', { class: 'piano-view' }, board);
  let shown = -1;
  /** The part that fits, in white keys. */
  let [from, to] = [0, whites];
  const showOctave = () => {
    if (store.octave === shown) return;
    shown = store.octave;
    const key = board.offsetWidth / whites;
    const fits = view.clientWidth / key;
    from = Math.max(0, Math.min((shown - LOWEST) * WHITES_PER_OCTAVE, whites - fits));
    to = from + fits;
    view.scrollLeft = from * key;
  };
  store.on('cursor', showOctave);
  // Also when the piano first gets its size, and when the window or phone turns.
  new ResizeObserver(() => {
    shown = -1;
    showOctave();
  }).observe(view);

  const turn = (by: number) => () => store.setOctave(Math.max(LOWEST, Math.min(HIGHEST, store.octave + by)));
  const down = button(ARROW_LEFT, 'Octave down', turn(-1), 'oct-btn narrow-only');
  const up = button(ARROW_RIGHT, 'Octave up', turn(1), 'oct-btn narrow-only');
  playAlong(keys, (lit) => {
    // What the song plays out of sight lights the button that leads there.
    const at = lit.map((note) => places.get(note) ?? (note < firstNote(LOWEST) ? -1 : whites + 1));
    down.classList.toggle('played', at.some((place) => place < from));
    up.classList.toggle('played', at.some((place) => place > to));
  });
  return h('div', { class: 'piano' }, down, view, up);
}

/** Lights the keys that the song plays on the selected instrument, and tells which ones are lit. */
function playAlong(keys: Map<number, HTMLElement>, onChange: (lit: number[]) => void) {
  let lit = new Set<number>();
  /** When each note was last struck or bent to, for as long as that keeps it lit. */
  const seenAt = new Map<number, number>();
  /** When each key last went up. In a fast roll it can not do so every time, or it would never be seen down. */
  const upAt = new Map<number, number>();
  const show = (now: Set<number>) => {
    for (const note of lit) if (!now.has(note)) keys.get(note)?.classList.remove('played');
    for (const note of now) if (!lit.has(note)) keys.get(note)?.classList.add('played');
    lit = now;
    onChange([...lit]);
  };
  store.on('instrument', () => {
    seenAt.clear();
    upAt.clear();
    show(new Set());
  });
  store.on('meters', (m) => {
    const { down, struck, bent } = m.keys[store.instrumentIndex] ?? { down: [], struck: [], bent: [] };
    const time = performance.now();
    for (const note of struck) {
      if (!lit.has(note) || time - (upAt.get(note) ?? -Infinity) < 2 * UP_MS) continue;
      keys.get(note)?.animate({ background: ['var(--up)', 'var(--up)'] }, UP_MS);
      upAt.set(note, time);
    }
    for (const note of [...struck, ...bent]) seenAt.set(note, time);
    for (const [note, at] of seenAt) if (time - at > SEEN_MS) seenAt.delete(note);
    show(new Set([...down, ...seenAt.keys()]));
  });
}

/** Each pointer, a mouse or a finger, plays one note at a time. */
function playWithPointers(board: HTMLElement) {
  const playing = new Map<number, number>();
  const stop = (e: PointerEvent) => {
    const note = playing.get(e.pointerId);
    playing.delete(e.pointerId);
    // Two fingers can share a key.
    if (note !== undefined && ![...playing.values()].includes(note)) store.live.noteOff(note);
  };
  const play = (e: PointerEvent) => {
    const key = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.pk');
    if (!key) return;
    const note = Number(key.dataset.note);
    if (store.live.midiSplitting) return store.live.splitMidiAt(note);
    if (note === playing.get(e.pointerId)) return;
    stop(e);
    // Lower on the key plays louder, like hitting it harder.
    const { top, height } = key.getBoundingClientRect();
    const depth = Math.min(1, Math.max(0, (e.clientY - top) / height));
    playing.set(e.pointerId, note);
    void store.live.noteOn(note, 0.45 + 0.55 * depth);
  };
  board.addEventListener('pointerdown', (e) => {
    board.setPointerCapture(e.pointerId);
    play(e);
  });
  board.addEventListener('pointermove', (e) => playing.has(e.pointerId) && play(e));
  board.addEventListener('pointerup', stop);
  board.addEventListener('pointercancel', stop);
}
