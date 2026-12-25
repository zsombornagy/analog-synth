import { store } from '../state/store';
import { ARROW_LEFT, button, h } from './dom';
import { openListening } from './listening';
import { player } from './player';

/** A strip above every page, while another song is open than the one being worked on, or one that was written by chance. */
export function createWayBack(): HTMLElement {
  const title = h('b');
  const go = h('button', { class: 'btn back-to', type: 'button', on: { click: () => store.songToReturnTo && store.openSaved(store.songToReturnTo.id) } }, `${ARROW_LEFT} Back to `, title);
  const note = h('span', { class: 'way-back-note' });
  const last = button(`${ARROW_LEFT} Last one`, 'Back to the song before this one', () => player.previous());
  const keepIt = button('Keep it', 'Keep this song on your cassette', () => store.keep());
  const onAndOn = button('Non-stop', 'Start another song when this one ends', () => player.setNonStop(!player.nonStop), 'btn toggle');
  const chance = h('span', { class: 'by-chance' },
    last,
    button('Another one', 'Generate another song', () => player.surprise()),
    keepIt,
    onAndOn,
  );
  const tape = h('span', { class: 'by-chance' },
    button(`${ARROW_LEFT} Previous`, 'The song before this one on the cassette', () => player.previous()),
    button('Next', 'The next song on the cassette', () => player.next()),
    button('Only this song', 'Stay with this song. It repeats when it ends.', () => player.onlyThis()),
  );
  const toScreen = button('Player', 'Show this on the screen for listening', openListening);
  const el = h('div', { class: 'way-back' }, note, chance, tape, toScreen, go);
  let pressed = false;
  const show = () => {
    // The first turn of a fader ends the listening. If the page moved up under the finger then, the fader would jump.
    if (pressed) return;
    const song = store.songToReturnTo;
    const { isPassing: passing, nonStop, cassette } = player;
    el.hidden = !song && !passing && !nonStop && !cassette;
    tape.hidden = !cassette;
    toScreen.hidden = !cassette && !nonStop;
    go.hidden = !song;
    chance.hidden = !passing && !nonStop;
    keepIt.hidden = !passing;
    onAndOn.classList.toggle('on', nonStop);
    onAndOn.setAttribute('aria-pressed', String(nonStop));
    last.hidden = !player.hasPrevious;
    note.textContent = cassette ? `${cassette.name}, song ${cassette.number} of ${cassette.titles.length}.` : passing ? 'Generated song.' : nonStop ? 'Kept.' : 'Your song is safe.';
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
