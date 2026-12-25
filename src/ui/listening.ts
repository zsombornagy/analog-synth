// The screen for listening: the name of the song and a few big buttons, to use at a glance or from a distance.

import { store } from '../state/store';
import { ABOUT_PASSING, chooseStyle, earlier, goOnNonStop, hasEarlier, isPassing, keep, playNonStop, styleName } from './by-chance';
import { styleSelect } from './by-chance-controls';
import { ARROW_LEFT, button, h } from './dom';
import { marked } from './marks';

let isOpen = false;

/**
 * Shows the screen over the rest of the app, and plays generated songs without end. If that is happening already, it goes
 * on, and the songs are kept on another cassette only if someone has `picked` one.
 */
export function openListening(tape?: string, picked = false) {
  if (isOpen || !(goOnNonStop(picked ? tape : undefined) || playNonStop(tape))) return;
  isOpen = true;

  const title = h('h2', { class: 'listen-title' });
  const style = h('p', { class: 'listen-style' });
  const done = h('div', { class: 'listen-done' });
  const note = h('p', { class: 'listen-note', attrs: { role: 'status' } });
  const playOrPause = () => (store.transport.playing ? store.pause() : void store.resume());
  const play = marked(['play', 'pause'], 'Pause', playOrPause, 'listen-btn play');
  const next = marked(['next'], 'Next song', () => playNonStop(), 'listen-btn');
  const keepIt = button('Keep it', 'Keep this song on your cassette', keep, 'listen-btn keep');
  const last = button(`${ARROW_LEFT} Last one`, 'Back to the song before this one', earlier);

  const dialog = h('dialog', { class: 'listening', attrs: { 'aria-label': 'Non-stop' } },
    h('div', { class: 'listen-top' },
      h('span', { class: 'logo-word' }, 'Afterglow'),
      button('Tracker', 'Show the song in the tracker. It plays on.', () => dialog.close()),
    ),
    h('div', { class: 'listen-song' }, title, style, h('div', { class: 'listen-bar', attrs: { 'aria-hidden': 'true' } }, done), note),
    h('div', { class: 'listen-buttons' }, play, next, keepIt),
    h('div', { class: 'listen-more' }, h('label', null, h('span', null, 'Style'), styleSelect(chooseStyle)), last),
  );

  const showSong = () => {
    // Without room for it, it is not kept, and may be tried again.
    const open = isPassing(store.song) || store.isUnsaved;
    title.textContent = store.song.title;
    style.textContent = styleName(store.song) ?? '';
    keepIt.disabled = !open;
    keepIt.textContent = open ? 'Keep it' : 'Kept';
    last.hidden = !hasEarlier();
  };
  const showPlace = () => {
    const { transport: { playing, order, row }, song } = store;
    play.classList.toggle('on', playing);
    play.title = playing ? 'Pause' : 'Play';
    play.setAttribute('aria-label', play.title);
    const rows = song.order.map((p) => song.patterns[p].rows);
    const before = rows.slice(0, order).reduce((sum, n) => sum + n, 0);
    done.style.width = `${(100 * (before + row)) / rows.reduce((sum, n) => sum + n, 0)}%`;
  };
  const stopFollowing = [
    store.on('library', showSong),
    store.on('song', showSong),
    store.on('transport', showPlace),
    // The name of the song is there already, in large letters.
    store.on('status', (text) => (note.textContent = text.endsWith(ABOUT_PASSING) ? ABOUT_PASSING : text)),
  ];
  // The space bar plays and pauses, as elsewhere in the app, and does not press the button that was clicked last.
  const onSpace = (run: () => void) => (e: KeyboardEvent) => {
    if (e.code !== 'Space') return;
    e.preventDefault();
    if (e.target instanceof HTMLSelectElement) e.target.blur();
    if (!e.repeat) run();
  };
  // Not on the dialog: the page has the focus after a click in Safari, and after one on a button that then goes away.
  const listening = new AbortController();
  window.addEventListener('keydown', onSpace(playOrPause), { signal: listening.signal });
  window.addEventListener('keyup', onSpace(() => {}), { signal: listening.signal });
  dialog.addEventListener('close', () => {
    isOpen = false;
    listening.abort();
    stopFollowing.forEach((stop) => stop());
    dialog.remove();
  });
  note.textContent = ABOUT_PASSING;
  showSong();
  showPlace();
  document.body.append(dialog);
  dialog.showModal();
  play.focus();
}
