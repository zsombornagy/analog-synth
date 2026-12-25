import { hex2 } from '../../song/notes';
import { MAX_SLOTS } from '../../song/types';
import { store } from '../../state/store';
import { openDialog } from '../dialogs/dialog';
import { button, h, keepInView } from '../dom';
import { DragList } from '../drag-list';

const HELP = [
  'The song plays this list from top to bottom. Each slot names the pattern it plays, and a pattern can be used more than once.',
  'A click on a slot opens its pattern. If the song is playing it continues, and Follow is switched off until the next start, so that the pattern stays open.',
  '▶ on a slot plays the song from there, also while it is playing, and switches Follow on again. The Play button starts from the selected slot.',
  'Dragging a slot up or down with the mouse moves it to another place. A playing song goes on in the part it is in.',
  '− and + appear when the mouse is over a slot, and change which pattern it plays. × removes the slot from the song, but not the pattern.',
  '+ Add slot repeats the selected pattern. New and Clone above the grid create another pattern with its own slot.',
];

const explain = () => openDialog('hint', 'Song order', HELP.map((text) => h('p', null, text)));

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
  private readonly drag = new DragList(this.list, { contents: () => String(store.song.order), move: (from, to) => store.moveSlot(from, to) });

  constructor() {
    store.on('song', (scope) => scope === 'all' && this.render());
    store.on('transport', () => this.markPlaying());
    this.render();
  }

  private render() {
    this.slots = store.song.order.map((pattern, pos) => this.slot(pattern, pos));
    this.list.replaceChildren(...this.slots, button('+ Add slot', 'Repeat the selected pattern after this slot', () => this.insert(), 'btn add-slot wide-only'));
    this.markPlaying();
    this.drag.setItems(this.slots);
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
      on: { click: () => store.openSlot(pos), pointerdown: (e) => !(e.target as Element).closest('button') && this.drag.pickUp(e, pos) },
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
}
