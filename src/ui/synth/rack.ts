import { firstSound } from '../../presets/factory';
import { MACHINES, keptSound, machineOf, switchMachine, type Machine } from '../../song/machines';
import type { Instrument } from '../../song/types';
import { store } from '../../state/store';
import { h } from '../dom';
import { photo } from './photos';

/** All the machines in a row. Clicking one plays the instrument's notes on it. A ribbon marks those where a sound of your own waits. */
export function rack(inst: Instrument): HTMLElement {
  const current = machineOf(inst);
  const choose = (to: Machine) => {
    if (to.id === current.id) return;
    store.change((s) => switchMachine(s.instruments[store.instrumentIndex], to, firstSound(to)));
    store.status(`Now played on ${to.name}. ${current.name} keeps its sound.`);
  };
  const keptOn = (m: Machine) => keptSound(inst, m, firstSound(m));
  const hint = (m: Machine) => {
    const kept = keptOn(m);
    return `${m.name}: ${m.mood}. Good for ${m.goodFor.toLowerCase()}.${kept ? ` It still has your earlier sound: ${kept.name}.` : ''}`;
  };
  return h('div', { class: 'rack', attrs: { role: 'group', 'aria-label': 'Machine' } },
    ...MACHINES.map((m) => h('button', {
      class: `rack-btn${m.id === current.id ? ' on' : ''}${keptOn(m) ? ' kept' : ''}`,
      type: 'button',
      title: hint(m),
      attrs: { 'aria-pressed': String(m.id === current.id) },
      vars: { '--c': m.color },
      on: { click: () => choose(m) },
    },
      photo(m, 'small'),
      h('span', { class: 'rack-name' }, m.name),
      h('span', { class: 'rack-use' }, m.goodFor),
    )),
  );
}
