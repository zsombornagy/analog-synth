import cassette from '../assets/print/cassette.webp';
import crt from '../assets/print/crt.webp';
import floppy from '../assets/print/floppy.webp';
import headphones from '../assets/print/headphones.webp';
import synth from '../assets/print/synth.webp';
import { PRESETS } from '../presets/factory';
import { MACHINES } from '../song/machines';
import { SONGS } from '../songs';
import { VERSION } from '../version';
import { h } from './dom';

const TURN_MS = 650;

const photo = (name: string, src: string) => h('img', { class: `cover-${name}`, src, alt: '' });
const coverLine = (place: string, text: string) => h('div', { class: `cover-line ${place}` }, text);

/**
 * The opening screen: the magazine's front cover. Browsers only allow sound after a click or key press, so this asks
 * for one, then calls onStart from inside it.
 */
export function showPowerOn(onStart: () => void) {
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
      coverLine('three', `${SONGS.length} songs on the tape`),
      h('button', { class: 'power-btn', type: 'button' }, 'Power on'),
    ),
  );
  const start = () => {
    window.removeEventListener('keydown', onKey, true);
    screen.classList.add('gone');
    setTimeout(() => screen.remove(), TURN_MS);
    onStart();
  };
  // Until it starts, every key belongs to this screen.
  const onKey = (e: KeyboardEvent) => {
    e.stopImmediatePropagation();
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    start();
  };
  screen.addEventListener('click', start, { once: true });
  window.addEventListener('keydown', onKey, true);
  document.body.append(screen);
}
