import { hex2 } from '../song/notes';
import { store } from '../state/store';
import { h } from './dom';

const FRESH_MS = 2500;

/** The last message on the left; the instrument, octave, step and mode on the right. */
export function createStatusBar(): HTMLElement {
  const message = h('span', { class: 'status-text', attrs: { role: 'status' } });
  const info = h('span', { class: 'status-info' });
  let timer = 0;
  store.on('status', (text) => {
    message.textContent = text;
    message.classList.add('fresh');
    clearTimeout(timer);
    timer = window.setTimeout(() => message.classList.remove('fresh'), FRESH_MS);
  });
  const showInfo = () => {
    info.textContent = [
      `Instrument ${hex2(store.instrumentIndex)} ${store.instrument.name}`,
      `Octave ${store.octave}`,
      `Step ${store.step}`,
      store.editing ? 'EDIT' : 'play',
    ].join('  ·  ');
  };
  store.on('cursor', showInfo);
  store.on('editing', showInfo);
  store.on('instrument', showInfo);
  store.on('song', showInfo);
  showInfo();
  return h('div', { class: 'statusbar' }, message, info);
}
