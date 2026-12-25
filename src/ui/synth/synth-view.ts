import { DRUM_NAMES } from '../../song/drum-map';
import { DRUM_SOUNDS } from '../../song/drum-sounds';
import { STRIP_PARAMS, type StripParam } from '../../song/mix-params';
import { noteName, parseNote } from '../../song/notes';
import { machineOf } from '../../song/machines';
import { PANELS, SPECS, addedBy, moreSections, specIn, type Section } from '../../song/panels';
import type { Patch } from '../../song/params';
import { KNOB_COMMANDS, type Instrument } from '../../song/types';
import { store } from '../../state/store';
import { control, knob } from '../controls';
import { button, h, keepInView } from '../dom';
import { instrumentLook } from '../instrument-look';
import { currentTheme, onColours } from '../themes';
import { envelopeGraph } from './envelope-graph';
import { panelHeader } from './panel-header';
import { rack } from './rack';
import { songKnobs } from './song-knobs';

const PAD_NOTE_MS = 50;
const PAD_FLASH_MS = 120;

/** The current instrument's front panel. */
export class SynthView {
  readonly el = h('div', { class: 'synth-view' });
  /** What to draw again when a knob turns. */
  private graphs: ((patch: Patch) => void)[] = [];
  /** Whether "More knobs" is open. It stays so from one instrument to the next. */
  private showMore = false;
  /** The one it was drawn for. */
  private theme = '';

  constructor() {
    store.on('instrument', () => this.render());
    store.on('song', () => this.render());
    store.on('view', () => this.render());
    // Each theme has pictures of its own. Going from light to dark changes nothing here, and may come while a knob is turned.
    onColours(() => this.theme !== currentTheme().id && this.render());
    this.render();
  }

  private render() {
    if (store.view !== 'synth') return;
    const inst = store.instrument;
    const machine = machineOf(inst);
    const machines = rack(inst);
    this.theme = currentTheme().id;
    this.graphs = [];
    this.el.replaceChildren(
      h('div', { class: `panel ${inst.kind} machine-${machine.id}`, vars: { '--model': instrumentLook(inst).color } },
        panelHeader(inst),
        h('div', { class: 'panel-body' },
          machines,
          ...(inst.kind === 'drums' ? [drumPads(), drumSounds(inst)] : []),
          ...PANELS[machine.id].map((section) => this.section(section)),
          outputSection(inst),
          songKnobs(inst),
          inst.kind === 'synth' && this.more(machine.id),
        ),
      ),
    );
    keepInView(machines, machines.querySelector('.on') ?? undefined);
  }

  /** What the machine can also do, but is not known for. */
  private more(machine: string) {
    const sections = moreSections(machine);
    const note = h('span', { class: 'more-note' });
    const describe = (patch: Patch) => {
      const added = addedBy(sections, patch);
      note.textContent = added.length ? `In this sound: ${added.join(', ')}` : '';
    };
    describe(store.instrument.patch);
    this.graphs.push(describe);
    const el = h('details', { class: 'more', open: this.showMore, on: { toggle: () => (this.showMore = el.open) } },
      h('summary', null, h('span', { class: 'more-title' }, 'More knobs'), note),
      h('div', { class: 'more-body' }, ...sections.map((section) => this.section(section))),
    );
    return el;
  }

  private section(section: Section) {
    const { title, ids, wide, sliders, envelope } = section;
    const { patch } = store.instrument;
    const make = (id: string) => control(specIn(section, id), patch[id], (value, gesture) => {
      store.setParam(id, value, gesture);
      this.graphs.forEach((draw) => draw(store.instrument.patch));
    }, sliders);
    // Switches and knobs each stay together, next to each other if there is room.
    const all = ids.map((id) => {
      const el = make(id);
      markCommands(el, store.instrument, id);
      return el;
    });
    const groups = [all.filter((c) => c.matches('.switch')), all.filter((c) => !c.matches('.switch'))].filter((g) => g.length > 0);
    const el = h('section', { class: `psec${wide ? ' wide' : ''}` }, h('h3', null, title), h('div', { class: 'pgrid' }, ...groups.map((g) => h('div', { class: 'pgroup' }, ...g))));
    if (envelope) {
      const graph = envelopeGraph(ids);
      graph.draw(patch);
      this.graphs.push(graph.draw);
      el.append(graph.el);
    }
    return el;
  }
}

/** Puts the letters of the effects that turn a knob beside it. */
function markCommands(el: HTMLElement, { knobs }: Instrument, id: string) {
  const letters = KNOB_COMMANDS.filter((command) => knobs?.[command] === id).join('');
  if (letters) el.dataset.commands = letters;
}

function outputSection(inst: Instrument) {
  const index = store.instrumentIndex;
  const knobs = (Object.keys(STRIP_PARAMS) as StripParam[]).map((id) => {
    const el = knob(STRIP_PARAMS[id], inst[id], (value, gesture) => store.tweak((s) => (s.instruments[index][id] = value), gesture));
    markCommands(el, inst, id);
    return el;
  });
  return h('section', { class: 'psec mix' }, h('h3', null, 'Output'), h('div', { class: 'pgrid' }, ...knobs));
}

/** Plays a drum of the current kit once. */
function strike(drum: number) {
  const note = parseNote('C-4') + drum;
  void store.live.noteOn(note, 0.9);
  setTimeout(() => store.live.noteOff(note), PAD_NOTE_MS);
}

/** A row of sounds for each drum. Clicking one picks it and plays it, and clicking it again plays it again. */
function drumSounds(inst: Instrument) {
  const rows = DRUM_SOUNDS.map(({ id, drums }) => control(SPECS[id], inst.patch[id], (value, gesture) => {
    store.setParam(id, value, gesture);
    strike(drums[0]);
  }));
  return h('section', { class: 'psec sounds-sec' }, h('h3', null, 'Sounds'), h('div', { class: 'drum-sounds' }, ...rows));
}

function drumPads() {
  const pads = DRUM_NAMES.map((name, i) => {
    const note = parseNote('C-4') + i;
    const pad = button(name, `${name}: plays note ${noteName(note)}`, () => {}, 'drum-pad');
    pad.addEventListener('pointerdown', () => {
      strike(i);
      pad.classList.add('hit');
      setTimeout(() => pad.classList.remove('hit'), PAD_FLASH_MS);
    });
    return pad;
  });
  return h('section', { class: 'psec wide pads-sec' }, h('h3', null, 'Pads'), h('div', { class: 'drum-pads' }, ...pads));
}
