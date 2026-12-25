import { EFFECTS } from '../../song/types';
import { store } from '../../state/store';
import { h, textField } from '../dom';
import { Grid } from './grid';
import { PatternBar } from './pattern-bar';
import { followPlaying } from './recording';

/** The tracker page: the song's title, the pattern bar, the grid, and a pull-out list of effect commands. */
export class TrackerView {
  private readonly title = textField('', (text) => store.change((s) => (s.title = text || 'Untitled')), {
    class: 'song-headline',
    maxLength: 60,
    title: 'The song’s title. Click to change it.',
    attrs: { 'aria-label': 'Song title' },
  });
  private readonly bar = new PatternBar(() => this.el.classList.toggle('show-fx'));
  private readonly grid = new Grid();
  readonly el = h('div', { class: 'tracker-view' }, this.title, this.bar.el, this.grid.el, effectList());

  constructor() {
    store.on('view', () => this.build());
    // A copy of a built-in song may get a new title.
    store.on('library', () => this.showTitle());
    store.on('song', (scope) => {
      if (scope === 'all') this.build();
      else if (this.visible) this.grid.refresh();
    });
    const showEditing = () => this.el.classList.toggle('editing', store.editing);
    store.on('editing', showEditing);
    store.on('cursor', () => {
      showEditing();
      if (!this.visible) return;
      this.bar.showSelection();
      this.grid.drawCursor();
      this.grid.revealCursor();
    });
    store.on('transport', () => this.onTransport());
    followPlaying();
    this.build();
  }

  private get visible() {
    return store.view === 'tracker';
  }

  /** Typing in a box that turning the page would replace, such as a pattern's or a track's name. */
  private get isNaming() {
    const at = document.activeElement;
    return at !== this.title && at instanceof HTMLInputElement && this.el.contains(at);
  }

  private build() {
    if (!this.visible) return;
    this.showTitle();
    this.bar.render();
    this.grid.build();
  }

  private showTitle() {
    // A playing song changes pattern by itself, which must not wipe a title being typed.
    if (document.activeElement !== this.title) this.title.value = store.song.title;
  }

  private onTransport() {
    if (!this.visible) return;
    const { playing, pattern, order } = store.transport;
    if (playing && store.follow && !this.isNaming) {
      store.orderPos = order;
      if (pattern !== store.patternIndex) store.selectPattern(pattern);
    }
    this.grid.drawPlayhead();
  }
}

function effectList() {
  return h('div', { class: 'fx-help' },
    h('h4', null, 'Effect commands'),
    ...EFFECTS.map((e) => h('div', { class: 'fx-row' }, h('b', null, e.usage), h('span', null, `${e.name}. ${e.text}`))),
  );
}
