import cassette from '../assets/print/cassette.webp';
import crt from '../assets/print/crt.webp';
import floppy from '../assets/print/floppy.webp';
import headphones from '../assets/print/headphones.webp';
import synth from '../assets/print/synth.webp';
import { PRESETS } from '../presets/factory';
import { MACHINES } from '../song/machines';
import { VERSION } from '../version';
import { h } from './dom';
import { SHELF } from './shelf';

const TURN_MS = 650;

const photo = (name: string, src: string) => h('img', { class: `cover-${name}`, src, alt: '' });
const coverLine = (place: string, text: string) => h('div', { class: `cover-line ${place}` }, text);

/**
 * The opening screen: the magazine's front cover. Browsers only allow sound after a click or key press, so this asks
 * for one, then calls onStart from inside it, or onNonStop for its second button.
 */
export function showPowerOn(onStart: () => void, onNonStop: () => void) {
  const nonStop = h('button', { class: 'power-non-stop', type: 'button', title: 'Play generated songs one after another', on: { click: (e) => { e.stopPropagation(); start(onNonStop); } } }, 'Play non-stop');
  const screen = h('div', { class: 'power' },
    h('div', { class: 'power-inner' },
      h('div', { class: 'power-sun' }),
      h('div', { class: 'power-title' }, 'Afterglow'),
      h('div', { class: 'power-sub' }, 'A vintage analog polysynth and tracker'),
      h('div', { class: 'power-version' }, h('span', null, 'ISSUE '), VERSION),
      photo('crt', crt),
      photo('headphones', headphones),
      photo('synth', synth),
      photo('floppy', floppy),
      photo('cassette', cassette),
      coverLine('one', `${MACHINES.length} machines in one`),
      coverLine('two', `${PRESETS.length} sounds to try`),
      coverLine('three', `${SHELF.flatMap((tape) => tape.songs).length} songs on ${SHELF.length} tapes`),
      h('button', { class: 'power-btn', type: 'button' }, 'Power on'),
      nonStop,
    ),
  );
  const start = (then: () => void) => {
    if (screen.classList.contains('gone')) return;
    window.removeEventListener('keydown', onKey, true);
    screen.classList.add('gone');
    setTimeout(() => screen.remove(), TURN_MS);
    then();
  };
  // Until it starts, every key belongs to this screen.
  const onKey = (e: KeyboardEvent) => {
    e.stopImmediatePropagation();
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    start(document.activeElement === nonStop ? onNonStop : onStart);
  };
  screen.addEventListener('click', () => start(onStart));
  window.addEventListener('keydown', onKey, true);
  document.body.append(screen);
}
