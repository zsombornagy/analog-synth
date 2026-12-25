import { knobFor, knobsOf } from '../../song/knobs';
import { labelOf } from '../../song/param-spec';
import { KNOB_COMMANDS, type Instrument, type KnobCommand } from '../../song/types';
import { store } from '../../state/store';
import { h } from '../dom';

function choose(command: KnobCommand, id: string) {
  store.change((s) => {
    const inst = s.instruments[store.instrumentIndex];
    const { [command]: before, ...others } = inst.knobs ?? {};
    inst.knobs = id ? { ...others, [command]: id } : others;
    if (Object.keys(inst.knobs).length === 0) delete inst.knobs;
  });
  const knob = knobFor(store.instrument, command);
  store.status(knob ? `In the tracker, ${command}00 to ${command}FF turn ${labelOf(knob.spec)} of ${store.instrument.name}` : `${command} turns nothing on ${store.instrument.name}`);
}

/** Which knob each of the free effect commands turns on this instrument. */
export function songKnobs(inst: Instrument) {
  const pickers = KNOB_COMMANDS.map((command) => {
    const chosen = knobFor(inst, command)?.spec.id ?? '';
    const picker = h('select', { class: 'song-knob', title: `The knob that ${command} turns in the tracker`, on: { change: () => choose(command, picker.value) } },
      h('option', { value: '' }, 'Nothing'),
      ...knobsOf(inst).map(({ title, specs }) => h('optgroup', { label: title },
        ...specs.map((spec) => h('option', { value: spec.id }, `${labelOf(spec)} (${title})`)),
      )),
    );
    picker.value = chosen;
    return h('label', { class: 'song-knob-row' }, h('b', null, command), picker);
  });
  return h('section', { class: 'psec wide song-knobs' },
    h('h3', null, 'Knobs for the song'),
    h('p', { class: 'song-knobs-note' }, 'The effects E, X, Y and Z turn these knobs while the song plays: E00 is the lowest setting, and EFF the highest.'),
    h('div', { class: 'song-knob-rows' }, ...pickers),
  );
}
