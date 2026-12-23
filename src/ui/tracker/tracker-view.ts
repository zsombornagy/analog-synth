import { EFFECTS } from '../../song/types';
import { store } from '../../state/store';
import { h } from '../dom';
import { Grid } from './grid';
import { PatternBar } from './pattern-bar';

/** The tracker page: the pattern bar, the grid, and a pull-out list of effect commands. */
export class TrackerView {
  private readonly bar = new PatternBar(() => this.el.classList.toggle('show-fx'));
  private readonly grid = new Grid();
  readonly el = h('div', { class: 'tracker-view' }, this.bar.el, this.grid.el, effectList());

  constructor() {
    store.on('view', () => this.build());
    store.on('song', (scope) => {
      if (scope === 'all') this.build();
      else if (this.visible) this.grid.refresh();
    });
    store.on('cursor', () => {
      this.el.classList.toggle('editing', store.editing);
      if (!this.visible) return;
      this.grid.drawCursor();
      this.grid.revealCursor();
    });
    store.on('transport', () => this.onTransport());
    this.build();
  }

  private get visible() {
    return store.view === 'tracker';
  }

  private build() {
    if (!this.visible) return;
    this.bar.render();
    this.grid.build();
  }

  private onTransport() {
    if (!this.visible) return;
    const { playing, pattern, order } = store.transport;
    if (playing && store.follow && pattern !== store.patternIndex) {
      store.orderPos = order;
      store.selectPattern(pattern);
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
