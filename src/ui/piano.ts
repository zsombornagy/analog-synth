import { store } from '../state/store';
import { h } from './dom';

const FIRST_NOTE = 36; // C-2
const OCTAVES = 5;
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);

/** The on-screen piano: click or drag across it. It lights up with whatever is being played live. */
export function createPiano(): HTMLElement {
  const keys = new Map<number, HTMLElement>();
  let whites = 0;
  for (let note = FIRST_NOTE; note <= FIRST_NOTE + OCTAVES * 12; note++) {
    const pitch = note % 12;
    const black = BLACK_KEYS.has(pitch);
    const key = h('div', { class: `pk ${black ? 'black' : 'white'}`, dataset: { note: String(note) } });
    if (black) key.style.left = `calc(${whites} * var(--wk) - var(--bk) / 2)`;
    else whites++;
    if (pitch === 0) key.append(h('span', { class: 'pk-label' }, `C${note / 12 - 1}`));
    keys.set(note, key);
  }
  const board = h('div', { class: 'piano-keys', vars: { '--whites': String(whites) } }, ...keys.values());

  let playing: number | null = null;
  const stop = () => {
    if (playing !== null) store.noteOff(playing);
    playing = null;
  };
  const playAt = (e: PointerEvent) => {
    const key = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.pk');
    if (!key) return;
    const note = Number(key.dataset.note);
    if (note === playing) return;
    stop();
    // Lower on the key plays louder, like hitting it harder.
    const { top, height } = key.getBoundingClientRect();
    const depth = Math.min(1, Math.max(0, (e.clientY - top) / height));
    playing = note;
    void store.noteOn(note, 0.45 + 0.55 * depth);
  };
  board.addEventListener('pointerdown', (e) => {
    board.setPointerCapture(e.pointerId);
    playAt(e);
  });
  board.addEventListener('pointermove', (e) => playing !== null && playAt(e));
  board.addEventListener('pointerup', stop);
  board.addEventListener('pointercancel', stop);

  store.on('notes', () => keys.forEach((el, note) => el.classList.toggle('held', store.held.has(note))));
  return h('div', { class: 'piano' }, board);
}
