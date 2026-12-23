import { DRUM_NAMES } from '../../song/drum-map';
import { STRIP_PARAMS, type StripParam } from '../../song/mix-params';
import { noteName, parseNote } from '../../song/notes';
import { MODELS, MODEL_FILTER, type Patch } from '../../song/params';
import type { Instrument } from '../../song/types';
import { store } from '../../state/store';
import { control, knob } from '../controls';
import { button, h } from '../dom';
import { instrumentLook } from '../instrument-look';
import { envelopeGraph } from './envelope-graph';
import { SECTIONS, SPECS } from './layout';
import { panelHeader } from './panel-header';

const PAD_NOTE_MS = 50;
const PAD_FLASH_MS = 120;

/** The current instrument's front panel. */
export class SynthView {
  readonly el = h('div', { class: 'synth-view' });
  private graphs: ((patch: Patch) => void)[] = [];

  constructor() {
    store.on('instrument', () => this.render());
    store.on('song', () => this.render());
    store.on('view', () => this.render());
    this.render();
  }

  private render() {
    if (store.view !== 'synth') return;
    const inst = store.instrument;
    this.graphs = [];
    this.el.replaceChildren(
      h('div', { class: 'cheek left' }),
      h('div', { class: `panel ${inst.kind}`, vars: { '--model': instrumentLook(inst).color } },
        panelHeader(inst),
        h('div', { class: 'panel-body' },
          inst.kind === 'drums' ? drumPads() : modelButtons(inst),
          ...SECTIONS[inst.kind].map((section) => this.section(section)),
          outputSection(inst),
        ),
      ),
      h('div', { class: 'cheek right' }),
    );
  }

  private section({ title, ids, wide, envelope }: (typeof SECTIONS)['synth'][number]) {
    const { patch } = store.instrument;
    const knobs = ids.map((id) => control(SPECS[id], patch[id], (value, gesture) => {
      store.setParam(id, value, gesture);
      this.graphs.forEach((draw) => draw(store.instrument.patch));
    }));
    const el = h('section', { class: `psec${wide ? ' wide' : ''}` }, h('h3', null, title), h('div', { class: 'pgrid' }, ...knobs));
    if (envelope) {
      const graph = envelopeGraph(ids);
      graph.draw(patch);
      this.graphs.push(graph.draw);
      el.append(graph.el);
    }
    return el;
  }
}

function modelButtons(inst: Instrument) {
  const choose = (model: number) => store.change((s) => {
    Object.assign(s.instruments[store.instrumentIndex].patch, { model, filterType: MODEL_FILTER[model] });
  });
  return h('div', { class: 'models' },
    ...MODELS.map((m, i) => h('button', {
      class: `model-btn${inst.patch.model === i ? ' on' : ''}`,
      type: 'button',
      title: `${m.name}: ${m.mood}. After the ${m.after}.`,
      vars: { '--c': m.color },
      on: { click: () => choose(i) },
    }, h('span', { class: 'model-name' }, m.name), h('span', { class: 'model-after' }, m.after))),
  );
}

function outputSection(inst: Instrument) {
  const index = store.instrumentIndex;
  const knobs = (Object.keys(STRIP_PARAMS) as StripParam[]).map((id) =>
    knob(STRIP_PARAMS[id], inst[id], (value, gesture) => store.tweak((s) => (s.instruments[index][id] = value), gesture)),
  );
  return h('section', { class: 'psec mix' }, h('h3', null, 'Output'), h('div', { class: 'pgrid' }, ...knobs));
}

function drumPads() {
  const pads = DRUM_NAMES.map((name, i) => {
    const note = parseNote('C-4') + i;
    const pad = button(name, `${name}: plays note ${noteName(note)}`, () => {}, 'drum-pad');
    pad.addEventListener('pointerdown', () => {
      void store.noteOn(note, 0.9);
      pad.classList.add('hit');
      setTimeout(() => store.noteOff(note), PAD_NOTE_MS);
      setTimeout(() => pad.classList.remove('hit'), PAD_FLASH_MS);
    });
    return pad;
  });
  return h('section', { class: 'psec wide pads-sec' }, h('h3', null, 'Pads'), h('div', { class: 'drum-pads' }, ...pads));
}
