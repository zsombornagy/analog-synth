import { PRESETS } from '../../presets/factory';
import type { Preset } from '../../presets/preset';
import { surpriseKit, surprisePatch } from '../../presets/surprise';
import { saveUserPreset, userPresets } from '../../presets/user';
import { hex2 } from '../../song/notes';
import { machineOf } from '../../song/machines';
import { MODEL_FILTER, defaultPatch } from '../../song/params';
import type { Instrument } from '../../song/types';
import { store } from '../../state/store';
import { ARROW_LEFT, ARROW_RIGHT, button, h, textField } from '../dom';
import { photoOf } from './rack';

const NAME_LENGTH = 40;
const DRUM_HELP = 'Try a sound for each drum, while a song plays or alone. On the keys: C kick, D snare, D# clap, E hat, F# open hat, F/G/A toms, C# rim, G# shaker, A# cowbell, B cymbal.';

const changeInstrument = (changes: Partial<Instrument>) => store.change((s) => Object.assign(s.instruments[store.instrumentIndex], changes));

function load({ name, patch }: Pick<Preset, 'name' | 'patch'>) {
  changeInstrument({ name, patch: { ...patch } });
  store.status(`Loaded ${name}`);
}

function saveAsPreset(inst: Instrument) {
  const name = prompt('Name for this preset', inst.name)?.trim().slice(0, NAME_LENGTH);
  if (!name) return;
  try {
    saveUserPreset({ name, kind: inst.kind, patch: { ...inst.patch } });
  } catch {
    return store.status('Could not save the preset: browser storage is full or blocked');
  }
  changeInstrument({ name });
  store.status(`Saved preset ${name}`);
}

/** The top of an instrument's panel: the machine it is played on, its name, and presets. */
export function panelHeader(inst: Instrument): HTMLElement {
  const machine = machineOf(inst);
  return h('div', { class: 'panel-head' },
    h('img', { class: 'panel-photo', src: photoOf(machine), alt: '' }),
    h('div', { class: 'brand' },
      h('span', { class: 'brand-model' }, machine.name),
    ),
    h('span', { class: 'inst-num' }, hex2(store.instrumentIndex)),
    textField(inst.name, (name) => name && changeInstrument({ name }), { class: 'inst-name', maxLength: NAME_LENGTH, title: 'Instrument name' }),
    presetTools(inst),
    h('div', { class: 'model-blurb' }, inst.kind === 'drums' ? DRUM_HELP : `${machine.mood}. Good for ${machine.goodFor.toLowerCase()}.`),
  );
}

/** A plain sound to start from, on the same machine. */
function plainPatch({ kind, patch: { model } }: Instrument) {
  return kind === 'drums' ? defaultPatch(kind) : { ...defaultPatch(kind), model, filterType: MODEL_FILTER[model] };
}

function presetTools(inst: Instrument) {
  const machine = machineOf(inst);
  const presets = [...PRESETS, ...userPresets()].filter((p) => machineOf(p) === machine);
  const current = presets.findIndex((p) => p.name === inst.name);
  const step = (by: number) => load(presets[(Math.max(current, by < 0 ? 0 : -1) + by + presets.length) % presets.length]);
  const categories = [...new Set(presets.map((p) => p.category))];
  const picker = h('select', { class: 'preset-select', title: 'Load a preset', on: { change: () => load(presets[Number(picker.value)]) } },
    h('option', { value: '', selected: true, disabled: true }, 'Presets…'),
    ...categories.map((category) => h('optgroup', { label: category },
      ...presets.flatMap((p, i) => (p.category === category ? [h('option', { value: String(i) }, p.name)] : [])),
    )),
  );
  return h('div', { class: 'preset-nav' },
    button(ARROW_LEFT, 'Previous preset', () => step(-1)),
    picker,
    button(ARROW_RIGHT, 'Next preset', () => step(1)),
    inst.kind === 'synth'
      ? button('Surprise', 'Roll a random patch', () => load({ name: 'Surprise', patch: surprisePatch(inst.patch.model) }))
      : button('Surprise', 'Roll a random sound for every drum', () => load({ name: 'Surprise', patch: surpriseKit(inst.patch) })),
    button('Init', 'Back to a plain starting patch', () => load({ name: inst.kind === 'drums' ? 'Kit' : 'Init', patch: plainPatch(inst) })),
    button('Save', 'Save this sound as your own preset (kept in this browser)', () => saveAsPreset(inst)),
  );
}
