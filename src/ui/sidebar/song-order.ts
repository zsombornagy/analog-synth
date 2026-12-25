import { hex2 } from '../../song/notes';
import { MAX_SLOTS } from '../../song/types';
import { store } from '../../state/store';
import { openDialog } from '../dialogs/dialog';
import { button, h, keepInView } from '../dom';

const HELP = [
  'The song plays this list from top to bottom. Each slot names the pattern it plays, and a pattern can be used more than once.',
  'A click on a slot opens its pattern. If the song is playing it continues, and Follow is switched off until the next start, so that the pattern stays open.',
  '▶ on a slot plays the song from there, also while it is playing, and switches Follow on again. The Play button starts from the selected slot.',
  'Dragging a slot up or down with the mouse moves it to another place. A playing song goes on in the part it is in.',
  '− and + appear when the mouse is over a slot, and change which pattern it plays. × removes the slot from the song, but not the pattern.',
  '+ Add slot repeats the selected pattern. New and Clone above the grid create another pattern with its own slot.',
];

/** How far the mouse moves, in pixels, before a click becomes a drag. */
const DRAG_START = 5;

/** Letting go of what was dragged is also a click on the slot under it, which would open that. */
function ignoreClick() {
  const ignore = (click: Event) => click.stopPropagation();
  window.addEventListener('click', ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', ignore, { capture: true }));
}

const explain = () => openDialog('hint', 'Song order', HELP.map((text) => h('p', null, text)));

/** The same for a button that is still down. If it comes up outside the window, the next press is a new click. */
function ignoreNextClick() {
  const over = new AbortController();
  window.addEventListener('pointerup', () => {
    over.abort();
    ignoreClick();
  }, { signal: over.signal });
  window.addEventListener('pointerdown', () => over.abort(), { signal: over.signal, capture: true });
}

/** The order the song plays its patterns in. */
export class SongOrder {
  private readonly list = h('div', { class: 'order-list' });
  readonly el = h('section', { class: 'song-order' },
    h('div', { class: 'side-head' },
      h('h2', null, 'Song order'),
      button('?', 'About the song order', explain, 'side-hint'),
    ),
    this.list,
  );
  private slots: HTMLElement[] = [];
  private shown = -1;
  /** The slot being dragged, and before which one it would go. */
  private drag: { from: number; gap: number } | null = null;

  constructor() {
    store.on('song', (scope) => scope === 'all' && this.render());
    store.on('transport', () => this.markPlaying());
    this.render();
  }

  private render() {
    this.slots = store.song.order.map((pattern, pos) => this.slot(pattern, pos));
    this.list.replaceChildren(...this.slots, button('+ Add slot', 'Repeat the selected pattern after this slot', () => this.insert(), 'btn add-slot wide-only'));
    this.markPlaying();
    this.markDrag();
  }

  private slot(pattern: number, pos: number) {
    const tool = (icon: string, title: string, run: () => void, className = 'icon-btn') => button(icon, title, (e) => {
      e.stopPropagation();
      run();
    }, className);
    const turn = (by: number) => this.setPattern(pos, pattern + by);
    return h('div', {
      class: `order-slot${pos === store.orderPos ? ' on' : ''}`,
      dataset: { pos: String(pos) },
      title: 'Click to open. Drag to move it.',
      on: { click: () => store.openSlot(pos), pointerdown: (e) => this.pickUp(e, pos) },
    },
      tool('▶\uFE0E', 'Play from here', () => void store.playSlot(pos), 'order-play'),
      h('span', { class: 'order-pos' }, hex2(pos)),
      h('span', { class: 'order-pat' }, hex2(pattern)),
      h('span', { class: 'order-name' }, store.song.patterns[pattern].name),
      h('span', { class: 'order-tools wide-only' },
        tool('−', 'Previous pattern', () => turn(-1)),
        tool('+', 'Next pattern', () => turn(1)),
        tool('×', 'Remove this slot', () => this.remove(pos)),
      ),
    );
  }

  private markPlaying() {
    const { playing, order } = store.transport;
    this.slots.forEach((el, pos) => {
      el.classList.toggle('playing', playing && pos === order);
      el.classList.toggle('on', pos === store.orderPos);
    });
    if (playing && order !== this.shown) keepInView(this.list, this.slots[order]);
    this.shown = playing ? order : -1;
  }

  private setPattern(pos: number, pattern: number) {
    const count = store.song.patterns.length;
    store.change((s) => (s.order[pos] = (pattern + count) % count), { merge: `order${pos}` });
    if (pos === store.orderPos) store.selectOrder(pos);
  }

  private insert() {
    if (store.song.order.length >= MAX_SLOTS) return store.status('That is the most slots a song can have');
    store.change((s) => s.order.splice(store.orderPos + 1, 0, store.patternIndex));
    store.selectOrder(store.orderPos + 1);
  }

  private remove(pos: number) {
    if (store.song.order.length <= 1) return store.status('The song needs at least one slot');
    store.removeSlot(pos);
  }

  /** The mouse picks up a slot when it moves with the button down. A finger scrolls the list instead. */
  private pickUp(e: PointerEvent, from: number) {
    if (e.button !== 0 || e.ctrlKey || e.pointerType === 'touch' || (e.target as Element).closest('button')) return;
    const done = new AbortController();
    const { signal } = done;
    const order = String(store.song.order);
    const move = ({ clientX, clientY, buttons }: PointerEvent) => {
      // The button came up where nobody noticed, or undo has changed the list under the pointer.
      if (!(buttons & 1) || order !== String(store.song.order)) return drop(false)();
      if (!this.drag && Math.hypot(clientX - e.clientX, clientY - e.clientY) < DRAG_START) return;
      // Between which two slots the pointer is.
      const below = this.slots.findIndex((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return this.isRow ? clientX < left + width / 2 : clientY < top + height / 2;
      });
      this.drag = { from, gap: below < 0 ? this.slots.length : below };
      this.markDrag();
      this.slots[Math.min(this.drag.gap, this.slots.length - 1)].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    const drop = (keep: boolean, released = true) => () => {
      done.abort();
      const { drag } = this;
      this.drag = null;
      this.markDrag();
      if (!drag) return;
      if (released) ignoreClick();
      else ignoreNextClick();
      const to = drag.gap > from ? drag.gap - 1 : drag.gap;
      if (keep && to !== from && order === String(store.song.order)) store.moveSlot(from, to);
    };
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', drop(true), { signal });
    window.addEventListener('pointercancel', drop(false), { signal });
    window.addEventListener('blur', drop(false, false), { signal });
    window.addEventListener('keydown', (key) => {
      if (key.key !== 'Escape' || !this.drag) return;
      key.stopPropagation();
      drop(false, false)();
    }, { signal, capture: true });
  }

  /** In a narrow window, the slots are next to each other. */
  private get isRow() {
    return this.slots.length > 1 && this.slots[0].offsetTop === this.slots[1].offsetTop;
  }

  /** Shows which slot is picked up, and a line where it would go. The list may have been drawn again meanwhile. */
  private markDrag() {
    const { drag, slots } = this;
    this.list.classList.toggle('dragging', drag !== null);
    this.list.classList.toggle('is-row', drag !== null && this.isRow);
    slots.forEach((el, pos) => {
      el.classList.toggle('picked', pos === drag?.from);
      el.classList.toggle('drop-before', pos === drag?.gap);
      el.classList.toggle('drop-after', drag?.gap === slots.length && pos === slots.length - 1);
    });
  }
}
