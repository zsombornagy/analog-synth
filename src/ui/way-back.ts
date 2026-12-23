import { store } from '../state/store';
import { earlier, hasEarlier, isPassing, surprise } from './by-chance';
import { ARROW_LEFT, button, h } from './dom';

/** A strip above every page, while another song is open than the one being worked on, or one that was written by chance. */
export function createWayBack(): HTMLElement {
  const title = h('b');
  const go = h('button', { class: 'btn back-to', type: 'button', on: { click: () => store.songToReturnTo && store.openSaved(store.songToReturnTo.id) } }, `${ARROW_LEFT} Back to `, title);
  const note = h('span', { class: 'way-back-note' });
  const last = button(`${ARROW_LEFT} Last one`, 'Back to the song before this one', earlier);
  const chance = h('span', { class: 'by-chance' },
    last,
    button('Another one', 'Write another song by chance', () => surprise()),
    button('Keep it', 'Keep this song on your cassette', () => store.keep()),
  );
  const el = h('div', { class: 'way-back' }, note, chance, go);
  let pressed = false;
  const show = () => {
    // The first turn of a fader ends the listening. If the page moved up under the finger then, the fader would jump.
    if (pressed) return;
    const song = store.songToReturnTo;
    const passing = isPassing(store.song);
    el.hidden = !song && !passing;
    go.hidden = !song;
    chance.hidden = !passing;
    last.hidden = !hasEarlier();
    note.textContent = passing ? 'Written by chance.' : 'Your song is safe.';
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
