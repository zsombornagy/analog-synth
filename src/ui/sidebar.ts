import { hex2 } from '../song/notes';
import { MODELS } from '../song/params';
import { PRESETS, PRESET_CATEGORIES } from '../song/presets';
import { instrumentFromPreset } from '../song/song';
import { MAX_INSTRUMENTS } from '../song/types';
import { clear, h } from './dom';
import { store } from './store';

export class Sidebar {
  readonly el = h('aside', { class: 'sidebar' });
  private instList = h('div', { class: 'inst-list' });
  private orderList = h('div', { class: 'order-list' });
  private leds: HTMLElement[] = [];
  private picker: HTMLElement | null = null;

  constructor() {
    this.el.append(
      h('div', { class: 'side-head' },
        h('h2', null, 'Instruments'),
        h('button', { class: 'btn sm', title: 'Add an instrument from a preset', on: { click: (e: MouseEvent) => this.togglePicker(e.currentTarget as HTMLElement) } }, '+'),
      ),
      this.instList,
      h('div', { class: 'side-head' },
        h('h2', null, 'Song order'),
        h('span', { class: 'side-hint', title: 'Click a slot to edit its pattern. Scroll or use the buttons to change which pattern it plays.' }, '?'),
      ),
      this.orderList,
    );
    store.on('song', () => this.render());
    store.on('inst', () => this.render());
    store.on('play', () => this.markOrder());
    store.on('meters', (m) => {
      m.peaks.forEach((p, i) => {
        const led = this.leds[i];
        if (led) led.style.opacity = String(Math.min(1, 0.15 + p * 3));
      });
    });
    this.render();
  }

  render() {
    this.renderInstruments();
    this.renderOrder();
  }

  private renderInstruments() {
    clear(this.instList);
    this.leds = [];
    store.song.instruments.forEach((inst, i) => {
      const color = inst.kind === 'drums' ? '#d9534f' : MODELS[inst.patch.model].color;
      const led = h('span', { class: 'led' });
      led.style.background = color;
      this.leds.push(led);
      const row = h(
        'div',
        {
          class: `inst-row${i === store.inst ? ' on' : ''}`,
          title: 'Click to select. Double-click to open its panel.',
          on: {
            click: () => store.selectInst(i),
            dblclick: () => {
              store.selectInst(i);
              store.setView('synth');
            },
          },
        },
        h('span', { class: `inst-idx ic${i % 8}` }, hex2(i)),
        led,
        h('span', { class: 'inst-label' }, inst.name),
        h('span', { class: 'inst-kind' }, inst.kind === 'drums' ? 'Drums' : MODELS[inst.patch.model].name),
        h('span', { class: 'inst-tools' },
          h('button', { class: 'icon-btn', title: 'Duplicate', on: { click: (e: MouseEvent) => (e.stopPropagation(), this.duplicate(i)) } }, '⧉'),
          h('button', { class: 'icon-btn', title: 'Delete (only if no notes use it)', on: { click: (e: MouseEvent) => (e.stopPropagation(), this.remove(i)) } }, '×'),
        ),
      );
      this.instList.append(row);
    });
  }

  private togglePicker(anchor: HTMLElement) {
    if (this.picker) {
      this.picker.remove();
      this.picker = null;
      return;
    }
    const menu = h('div', { class: 'picker' });
    for (const cat of PRESET_CATEGORIES) {
      menu.append(h('div', { class: 'picker-cat' }, cat));
      for (const p of PRESETS.filter((x) => x.category === cat)) {
        menu.append(h('button', { class: 'picker-item', on: { click: () => this.add(p.name) } }, p.name));
      }
    }
    const rect = anchor.getBoundingClientRect();
    menu.style.left = `${rect.left}px`;
    menu.style.top = `${rect.bottom + 4}px`;
    document.body.append(menu);
    this.picker = menu;
    const close = (e: PointerEvent) => {
      if (!menu.contains(e.target as Node) && e.target !== anchor) {
        menu.remove();
        this.picker = null;
        window.removeEventListener('pointerdown', close);
      }
    };
    setTimeout(() => window.addEventListener('pointerdown', close));
  }

  private add(name: string) {
    this.picker?.remove();
    this.picker = null;
    if (store.song.instruments.length >= MAX_INSTRUMENTS) return store.status('That is the most instruments a song can have');
    const preset = PRESETS.find((p) => p.name === name)!;
    store.mutate((s) => s.instruments.push(instrumentFromPreset(preset)), '', true);
    store.selectInst(store.song.instruments.length - 1);
    store.status(`Added ${name} as instrument ${hex2(store.inst)}`);
  }

  private duplicate(i: number) {
    if (store.song.instruments.length >= MAX_INSTRUMENTS) return;
    store.mutate((s) => {
      const copy = structuredClone(s.instruments[i]);
      copy.name = `${copy.name} 2`.slice(0, 40);
      s.instruments.push(copy);
    }, '', true);
    store.selectInst(store.song.instruments.length - 1);
  }

  private remove(i: number) {
    const s = store.song;
    if (s.instruments.length <= 1) return store.status('A song needs at least one instrument');
    const used = s.patterns.some((p) => p.cells.some((row) => row.some((c) => c.inst === i)));
    if (used) return store.status(`Instrument ${hex2(i)} is used in the song; clear its notes first`);
    store.mutate((song) => {
      song.instruments.splice(i, 1);
      // Renumber the instruments after it.
      for (const p of song.patterns) for (const row of p.cells) for (const c of row) if (c.inst > i) c.inst--;
    }, '', true);
    store.selectInst(Math.min(store.inst, store.song.instruments.length - 1));
  }

  private renderOrder() {
    clear(this.orderList);
    const s = store.song;
    s.order.forEach((p, pos) => {
      const slot = h(
        'div',
        {
          class: `order-slot${pos === store.orderPos ? ' on' : ''}`,
          dataset: { pos: String(pos) },
          on: {
            click: () => store.selectOrder(pos),
            wheel: (e: WheelEvent) => {
              e.preventDefault();
              this.setSlot(pos, p + (e.deltaY < 0 ? 1 : -1));
            },
          },
        },
        h('span', { class: 'order-pos' }, hex2(pos)),
        h('span', { class: 'order-pat' }, hex2(p)),
        h('span', { class: 'order-name' }, s.patterns[p]?.name ?? ''),
        h('span', { class: 'order-tools' },
          h('button', { class: 'icon-btn', title: 'Previous pattern', on: { click: (e: MouseEvent) => (e.stopPropagation(), this.setSlot(pos, p - 1)) } }, '−'),
          h('button', { class: 'icon-btn', title: 'Next pattern', on: { click: (e: MouseEvent) => (e.stopPropagation(), this.setSlot(pos, p + 1)) } }, '+'),
          h('button', { class: 'icon-btn', title: 'Remove this slot', on: { click: (e: MouseEvent) => (e.stopPropagation(), this.removeSlot(pos)) } }, '×'),
        ),
      );
      this.orderList.append(slot);
    });
    this.orderList.append(
      h('button', { class: 'btn add-slot', title: 'Repeat the selected pattern after this slot', on: { click: () => this.insertSlot() } }, '+ Add slot'),
    );
    this.markOrder();
  }

  private markOrder() {
    const p = store.play;
    this.orderList.querySelectorAll('.order-slot').forEach((el) => {
      const pos = Number((el as HTMLElement).dataset.pos);
      el.classList.toggle('playing', p.playing && pos === p.order);
    });
  }

  private setSlot(pos: number, pattern: number) {
    const n = store.song.patterns.length;
    const v = (pattern + n) % n;
    store.mutate((s) => (s.order[pos] = v), `order${pos}`, true);
    if (pos === store.orderPos) store.selectPattern(v);
  }

  private insertSlot() {
    store.mutate((s) => s.order.splice(store.orderPos + 1, 0, store.pattern), '', true);
    store.selectOrder(store.orderPos + 1);
  }

  private removeSlot(pos: number) {
    if (store.song.order.length <= 1) return;
    store.mutate((s) => s.order.splice(pos, 1), '', true);
    store.selectOrder(Math.min(store.orderPos, store.song.order.length - 1));
  }
}
