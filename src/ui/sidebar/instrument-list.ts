import { PRESETS, PRESET_CATEGORIES } from '../../presets/factory';
import { instrumentFromPreset, type Preset } from '../../presets/preset';
import { deleteInstrument, isInstrumentUsed } from '../../song/edit';
import { hex2 } from '../../song/notes';
import { isInstrumentAudible } from '../../song/song';
import { MAX_INSTRUMENTS, type Instrument } from '../../song/types';
import { store } from '../../state/store';
import { bandButton, partDie } from '../by-chance';
import { button, h, keepInView } from '../dom';
import { instrumentLook, tintClass } from '../instrument-look';

/** The song's instruments, each with a light that follows its level. */
export class InstrumentList {
  private readonly list = h('div', { class: 'inst-list' });
  private readonly band = h('span', { class: 'band wide-only' });
  readonly el = h('section', { class: 'instruments' },
    h('div', { class: 'side-head' },
      h('h2', null, 'Instruments'),
      this.band,
      button('+', 'Add an instrument from a preset', (e) => this.openPicker(e.currentTarget as HTMLElement), 'btn sm'),
    ),
    this.list,
  );
  private lights: HTMLElement[] = [];

  constructor() {
    store.on('song', (scope) => scope === 'all' && this.render());
    store.on('instrument', () => this.render());
    store.on('meters', ({ peaks }) => peaks.forEach((peak, i) => {
      if (this.lights[i]) this.lights[i].style.opacity = String(Math.min(1, 0.15 + peak * 3));
    }));
    this.render();
  }

  private render() {
    const { instruments } = store.song;
    this.lights = instruments.map((inst) => h('span', { class: 'led', vars: { '--c': instrumentLook(inst).color } }));
    this.list.replaceChildren(...instruments.map((inst, i) => this.row(inst, i)));
    this.band.replaceChildren(...[bandButton('btn sm')].filter((b) => b !== null));
    keepInView(this.list, this.list.children[store.instrumentIndex]);
  }

  private row(inst: Instrument, i: number) {
    const tool = (icon: string, title: string, run: () => void) => button(icon, title, (e) => {
      e.stopPropagation();
      run();
    }, 'icon-btn');
    return h('div', {
      class: `inst-row${i === store.instrumentIndex ? ' on' : ''}${isInstrumentAudible(store.song, i) ? '' : ' silent'}`,
      title: 'Click to select. Double-click to open its panel.',
      on: {
        click: () => store.selectInstrument(i),
        // Two quick rolls of a die, or presses of another button, are not a double-click on the row.
        dblclick: (e) => (e.target as Element).closest('button') || store.setView('synth'),
      },
    },
      h('span', { class: `inst-idx ${tintClass(i)}` }, hex2(i)),
      this.lights[i],
      h('span', { class: 'inst-label' }, inst.name),
      h('span', { class: 'inst-kind' }, instrumentLook(inst).label),
      h('span', { class: 'inst-tools wide-only' },
        tool('⧉', 'Duplicate', () => this.add({ ...structuredClone(inst), name: `${inst.name} 2`.slice(0, 40) })),
        tool('×', 'Delete (only if no notes use it)', () => this.remove(i)),
      ),
      partDie(i, 'inst-die wide-only'),
    );
  }

  private add(inst: Instrument) {
    if (store.song.instruments.length >= MAX_INSTRUMENTS) return store.status('That is the most instruments a song can have');
    store.change((s) => s.instruments.push(inst));
    store.selectInstrument(store.song.instruments.length - 1);
    store.status(`Added ${inst.name} as instrument ${hex2(store.instrumentIndex)}`);
  }

  private remove(index: number) {
    if (store.song.instruments.length <= 1) return store.status('A song needs at least one instrument');
    if (isInstrumentUsed(store.song, index)) return store.status(`Instrument ${hex2(index)} is used in the song; clear its notes first`);
    // The ones after it move up, and the selected one stays selected.
    const selected = store.instrumentIndex - (index < store.instrumentIndex ? 1 : 0);
    store.change((s) => deleteInstrument(s, index));
    store.selectInstrument(selected);
  }

  /** A menu of presets under the + button. The browser closes it on Esc or a click elsewhere. */
  private openPicker(anchor: HTMLElement) {
    const item = (p: Preset) => button(p.name, `Add ${p.name}`, () => {
      menu.hidePopover();
      this.add(instrumentFromPreset(p));
    }, 'picker-item');
    const menu = h('div', { class: 'picker', attrs: { popover: 'auto' } },
      ...PRESET_CATEGORIES.flatMap((category) => [
        h('div', { class: 'picker-cat' }, category),
        ...PRESETS.filter((p) => p.category === category).map(item),
      ]),
    );
    const { left, bottom } = anchor.getBoundingClientRect();
    menu.style.top = `${bottom + 4}px`;
    menu.addEventListener('toggle', (e) => (e as ToggleEvent).newState === 'closed' && menu.remove());
    document.body.append(menu);
    menu.showPopover();
    // Near the right edge, it opens to the left instead.
    menu.style.left = `${Math.max(8, Math.min(left, innerWidth - menu.offsetWidth - 8))}px`;
  }
}
