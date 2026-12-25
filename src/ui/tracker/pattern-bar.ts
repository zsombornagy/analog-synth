import { deletePattern, insertPattern, resizePattern, setTrackCount } from '../../song/edit';
import { hex2 } from '../../song/notes';
import { MAX_PATTERNS, MAX_ROWS, MAX_SLOTS, emptyPattern, type Pattern } from '../../song/types';
import { store } from '../../state/store';
import { button, h, numberField, textField } from '../dom';
import { fill } from './pattern-keys';

/** Which pattern is being edited, and its name, length and tracks. */
export class PatternBar {
  readonly el = h('div', { class: 'pattern-bar wide-only' });
  private readonly fill = button('Fill', 'Fill the free rows between the values of the selection (⌘/Ctrl I). With Shift, replace those between the first and the last', (e) => fill(e.shiftKey), 'btn fill');

  constructor(private readonly toggleEffects: () => void) {}

  render() {
    const { song, pattern, patternIndex } = store;
    const label = (text: string) => h('span', { class: 'bar-label' }, text);
    const gap = () => h('span', { class: 'bar-gap' });

    const picker = h('select', { class: 'pat-select', title: 'Pattern to edit', on: { change: () => store.selectPattern(Number(picker.value)) } },
      ...song.patterns.map((p, i) => h('option', { value: String(i), selected: i === patternIndex }, `${hex2(i)} ${p.name}`)),
    );
    const follow = button('Follow', 'Follow the playhead', () => store.setFollow(!store.follow), `btn toggle${store.follow ? ' on' : ''}`);
    const tracks = song.tracks.length;

    this.el.replaceChildren(
      label('Pattern'),
      picker,
      textField(pattern.name, (name) => store.change((s) => (s.patterns[patternIndex].name = name)), { class: 'pat-name', placeholder: 'Name', title: 'Pattern name' }),
      label('Rows'),
      numberField(pattern.rows, 1, MAX_ROWS, (rows) => store.change((s) => resizePattern(s.patterns[patternIndex], rows)), { class: 'pat-rows', title: 'Rows in this pattern' }),
      button('New', 'New empty pattern', () => this.add(emptyPattern(tracks, pattern.rows))),
      button('Clone', 'Copy this pattern into a new one', () => this.add({ ...structuredClone(pattern), name: `${pattern.name || 'Pattern'} copy`.slice(0, 24) })),
      button('Delete', 'Delete this pattern (and its slots in the song order)', () => this.remove()),
      gap(),
      label('Tracks'),
      button('−', 'Remove the last track', () => store.change((s) => setTrackCount(s, tracks - 1)), 'btn sm'),
      h('span', { class: 'bar-val' }, tracks),
      button('+', 'Add a track', () => store.change((s) => setTrackCount(s, tracks + 1)), 'btn sm'),
      gap(),
      follow,
      button('Effects', 'Effect commands', this.toggleEffects),
      this.fill,
    );
    this.showSelection();
  }

  /** Offers to fill a selection that has rows between its ends. */
  showSelection() {
    const { selection } = store;
    this.fill.classList.toggle('offered', selection !== null && Math.abs(selection.r1 - selection.r0) > 1);
  }

  private add(pattern: Pattern) {
    if (store.song.patterns.length >= MAX_PATTERNS) return store.status('That is the most patterns a song can have');
    if (store.song.order.length >= MAX_SLOTS) return store.status('That is the most slots a song can have');
    store.change((s) => insertPattern(s, pattern, store.orderPos));
    store.selectOrder(store.orderPos + 1);
  }

  private remove() {
    if (store.song.patterns.length <= 1) return store.status('A song needs at least one pattern');
    const { patternIndex, pattern, orderPos } = store;
    const gone = store.song.order.slice(0, orderPos).filter((p) => p === patternIndex).length;
    store.change((s) => deletePattern(s, patternIndex));
    store.selectOrder(orderPos - gone);
    store.status(`Deleted pattern ${pattern.name || hex2(patternIndex)}. Undo brings it back.`);
  }
}
