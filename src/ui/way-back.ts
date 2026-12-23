import { store } from '../state/store';
import { ARROW_LEFT, h } from './dom';

/** A strip above every page, while another song is open than the one being worked on. */
export function createWayBack(): HTMLElement {
  const title = h('b');
  const go = h('button', { class: 'btn', type: 'button', on: { click: () => store.songToReturnTo && store.openSaved(store.songToReturnTo.id) } }, `${ARROW_LEFT} Back to `, title);
  const el = h('div', { class: 'way-back' }, h('span', { class: 'way-back-note' }, 'Your song is safe.'), go);
  let pressed = false;
  const show = () => {
    // The first turn of a fader ends the listening. If the page moved up under the finger then, the fader would jump.
    if (pressed) return;
    const song = store.songToReturnTo;
    el.hidden = !song;
    title.textContent = song?.title ?? '';
  };
  const press = (down: boolean) => () => {
    pressed = down;
    // Once the click that may follow has found its button.
    if (!down) setTimeout(show);
  };
  window.addEventListener('pointerdown', press(true), true);
  window.addEventListener('pointerup', press(false), true);
  window.addEventListener('pointercancel', press(false), true);
  store.on('library', show);
  show();
  return el;
}
