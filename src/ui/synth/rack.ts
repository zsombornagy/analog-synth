import bedrock from '../../assets/print/bedrock.webp';
import bedrockSmall from '../../assets/print/bedrock-small.webp';
import cinema from '../../assets/print/cinema.webp';
import cinemaSmall from '../../assets/print/cinema-small.webp';
import colossus from '../../assets/print/colossus.webp';
import colossusSmall from '../../assets/print/colossus-small.webp';
import drumMachine from '../../assets/print/drum-machine.webp';
import drumMachineSmall from '../../assets/print/drum-machine-small.webp';
import heirloom from '../../assets/print/heirloom.webp';
import heirloomSmall from '../../assets/print/heirloom-small.webp';
import horizon from '../../assets/print/horizon.webp';
import horizonSmall from '../../assets/print/horizon-small.webp';
import reverie from '../../assets/print/reverie.webp';
import reverieSmall from '../../assets/print/reverie-small.webp';
import { firstSound } from '../../presets/factory';
import { MACHINES, keptSound, machineOf, switchMachine, type Machine } from '../../song/machines';
import type { Instrument } from '../../song/types';
import { store } from '../../state/store';
import { h } from '../dom';

/** A photo of each machine, and a small one for the rack. */
const PHOTOS: Record<string, [string, string]> = {
  cinema: [cinema, cinemaSmall],
  heirloom: [heirloom, heirloomSmall],
  colossus: [colossus, colossusSmall],
  reverie: [reverie, reverieSmall],
  horizon: [horizon, horizonSmall],
  bedrock: [bedrock, bedrockSmall],
  heartbeat: [drumMachine, drumMachineSmall],
};

export const photoOf = (machine: Machine) => PHOTOS[machine.id][0];

/** The photos that are ready to show. The browser may drop them if nothing holds on to them. */
const ready: HTMLImageElement[] = [];

/** Loads the photos once the cover is there, so that the synth page does not open without them. */
export function preparePhotos() {
  const load = () => {
    for (const src of Object.values(PHOTOS).flat()) {
      const photo = h('img', { src, alt: '' });
      ready.push(photo);
      // One that fails is tried again when the page shows it.
      photo.decode().catch(() => {});
    }
  };
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, { once: true });
}

/** All the machines in a row. Clicking one plays the instrument's notes on it. A ribbon marks those where a sound of your own waits. */
export function rack(inst: Instrument): HTMLElement {
  const current = machineOf(inst);
  const choose = (to: Machine) => {
    if (to.id === current.id) return;
    store.change((s) => switchMachine(s.instruments[store.instrumentIndex], to, firstSound(to)));
    store.status(`Now played on ${to.name}. ${current.name} keeps its sound, for when you switch back.`);
  };
  const keptOn = (m: Machine) => keptSound(inst, m, firstSound(m));
  const hint = (m: Machine) => {
    const kept = keptOn(m);
    return `${m.name}: ${m.mood}. Good for ${m.goodFor.toLowerCase()}.${kept ? ` Your sound from before is still here: ${kept.name}.` : ''}`;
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
      h('img', { src: PHOTOS[m.id][1], alt: '', draggable: false }),
      h('span', { class: 'rack-name' }, m.name),
      h('span', { class: 'rack-use' }, m.goodFor),
    )),
  );
}
