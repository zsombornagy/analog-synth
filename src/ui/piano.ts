import { store } from '../state/store';
import { ARROW_LEFT, ARROW_RIGHT, button, h } from './dom';

const OCTAVES = 5;
const LOWEST = 2;
const HIGHEST = LOWEST + OCTAVES - 1;
const WHITES_PER_OCTAVE = 7;
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);

const firstNote = (octave: number) => (octave + 1) * 12;

/**
 * The on-screen piano: click or drag across it, with as many fingers as you like. It lights up with whatever is being
 * played live. Where the whole of it does not fit, it shows the current octave, with a button on each side to move.
 */
export function createPiano(): HTMLElement {
  const keys = new Map<number, HTMLElement>();
  let whites = 0;
  for (let note = firstNote(LOWEST); note <= firstNote(HIGHEST + 1); note++) {
    const pitch = note % 12;
    const black = BLACK_KEYS.has(pitch);
    const key = h('div', { class: `pk ${black ? 'black' : 'white'}`, dataset: { note: String(note) } });
    if (black) key.style.left = `calc(${whites} * var(--wk) - var(--bk) / 2)`;
    else whites++;
    if (pitch === 0) key.append(h('span', { class: 'pk-label' }, `C${note / 12 - 1}`));
    keys.set(note, key);
  }
  const board = h('div', { class: 'piano-keys', vars: { '--whites': String(whites) } }, ...keys.values());
  playWithPointers(board);
  store.on('notes', () => keys.forEach((el, note) => el.classList.toggle('held', store.held.has(note))));

  const view = h('div', { class: 'piano-view' }, board);
  let shown = -1;
  const showOctave = () => {
    if (store.octave === shown) return;
    shown = store.octave;
    view.scrollLeft = ((shown - LOWEST) * WHITES_PER_OCTAVE * board.offsetWidth) / whites;
  };
  store.on('cursor', showOctave);
  // Also when the piano first gets its size, and when the window or phone turns.
  new ResizeObserver(() => {
    shown = -1;
    showOctave();
  }).observe(view);

  const turn = (by: number) => () => store.setOctave(Math.max(LOWEST, Math.min(HIGHEST, store.octave + by)));
  return h('div', { class: 'piano' },
    button(ARROW_LEFT, 'Octave down', turn(-1), 'oct-btn narrow-only'),
    view,
    button(ARROW_RIGHT, 'Octave up', turn(1), 'oct-btn narrow-only'),
  );
}

/** Each pointer, a mouse or a finger, plays one note at a time. */
function playWithPointers(board: HTMLElement) {
  const playing = new Map<number, number>();
  const stop = (e: PointerEvent) => {
    const note = playing.get(e.pointerId);
    playing.delete(e.pointerId);
    // Two fingers can share a key.
    if (note !== undefined && ![...playing.values()].includes(note)) store.noteOff(note);
  };
  const play = (e: PointerEvent) => {
    const key = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.pk');
    if (!key) return;
    const note = Number(key.dataset.note);
    if (note === playing.get(e.pointerId)) return;
    stop(e);
    // Lower on the key plays louder, like hitting it harder.
    const { top, height } = key.getBoundingClientRect();
    const depth = Math.min(1, Math.max(0, (e.clientY - top) / height));
    playing.set(e.pointerId, note);
    void store.noteOn(note, 0.45 + 0.55 * depth);
  };
  board.addEventListener('pointerdown', (e) => {
    board.setPointerCapture(e.pointerId);
    play(e);
  });
  board.addEventListener('pointermove', (e) => playing.has(e.pointerId) && play(e));
  board.addEventListener('pointerup', stop);
  board.addEventListener('pointercancel', stop);
}
