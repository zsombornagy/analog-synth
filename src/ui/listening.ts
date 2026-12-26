// The screen for listening, to use at a glance or from a distance. It shows what plays, which is either a cassette or
// generated songs without end. On a big window there are also a cassette that turns, the list of songs and an oscilloscope.

import { ABOUT_PASSING } from '../state/player';
import { store } from '../state/store';
import { kindOf } from '../state/style-choice';
import { styleSelect } from './by-chance-controls';
import { ARROW_LEFT, button, h } from './dom';
import { marked } from './marks';
import { player } from './player';
import { createPlainScope } from './scope';
import { tapeColour } from './tape-look';

let isOpen = false;
/** Made once: it keeps listening to the sound. */
let scope: HTMLElement | null = null;

/** Plays a cassette from its first song, on the screen for listening. */
export function listenToTape(tape: string) {
  if (!isOpen && player.playTape(tape)) openListening();
}

/**
 * Plays generated songs without end, on the screen for listening. If that is happening already, it goes on, and the
 * songs are kept on another cassette only if someone has `picked` one.
 */
export function listenNonStop(tape?: string, picked = false) {
  if (!isOpen && (player.goOnNonStop(picked ? tape : undefined) || player.playNonStop(tape))) openListening();
}

/** What stands on the label under the title: the cassette and the number of the song, or the style and scale of a generated one. */
function whereFrom(): string {
  const tape = player.cassette;
  return tape ? `${tape.name}, song ${tape.number} of ${tape.titles.length}` : (kindOf(store.song) ?? '');
}

/** Shows what plays over the rest of the app. */
export function openListening() {
  if (isOpen) return;
  isOpen = true;

  const title = h('h2', { class: 'listen-title' });
  const from = h('p', { class: 'listen-style' });
  const reels = h('div', { class: 'listen-reels', attrs: { 'aria-hidden': 'true' } },
    ...['pack left', 'pack right', 'reel left', 'reel right'].map((name) => h('i', { class: name })));
  const note = h('p', { class: 'listen-note', attrs: { role: 'status' } });
  const list = h('ol', { class: 'listen-list' });

  const playOrPause = () => (store.transport.playing ? store.pause() : void store.resume());
  const goBack = () => player.previous();
  const previous = marked(['previous'], 'Previous song', goBack, 'listen-btn previous');
  const play = marked(['play', 'pause'], 'Pause', playOrPause, 'listen-btn play');
  const next = marked(['next'], 'Next song', () => player.next(), 'listen-btn next');
  const keepIt = button('Keep it', 'Keep this song on your cassette', () => store.keep(), 'listen-btn keep');
  const last = button(`${ARROW_LEFT} Last one`, 'Back to the song before this one', goBack, 'btn last');

  const dialog = h('dialog', { class: 'listening', attrs: { 'aria-label': 'Now playing' } },
    h('div', { class: 'listen-top' },
      h('span', { class: 'logo-word' }, 'Afterglow'),
      button('Tracker', 'Show the song in the tracker. It plays on.', () => dialog.close()),
    ),
    h('div', { class: 'listen-song' },
      h('div', { class: 'listen-tape' }, title, from, reels),
      h('div', { class: 'listen-bar', attrs: { 'aria-hidden': 'true' } }, h('div', { class: 'listen-done' })),
      note,
    ),
    list,
    (scope ??= createPlainScope()),
    h('div', { class: 'listen-buttons' }, previous, play, next, keepIt),
    h('div', { class: 'listen-more' }, h('label', null, h('span', null, 'Style'), styleSelect(() => player.styleChosen())), last),
  );

  let listed = '';
  let shown = -1;
  const showList = ({ titles, index }: typeof player.list) => {
    // Drawn again only if it has changed, so that the button that was just used keeps the focus.
    if (listed !== titles.join('\n')) {
      listed = titles.join('\n');
      shown = -1;
      list.replaceChildren(...titles.map((name, i) => h('li', null, button(name, `Play ${name}`, () => player.pick(i), 'listen-item'))));
    }
    [...list.children].forEach((item, i) => {
      item.classList.toggle('on', i === index);
      item.firstElementChild!.setAttribute('aria-current', String(i === index));
    });
    // Not each time the page is refreshed: someone may be looking for another song.
    if (shown === index || !list.offsetParent) return;
    list.children[index]?.scrollIntoView({ block: 'nearest' });
    shown = index;
  };
  const showSong = () => {
    const { cassette, byChance, hasPrevious } = player;
    // Without room for it, it is not kept, and may be tried again.
    const open = player.isPassing || store.isUnsaved;
    dialog.classList.toggle('chance', byChance);
    dialog.style.setProperty('--stripe', cassette ? tapeColour(cassette.id) : 'var(--yellow)');
    title.textContent = store.song.title;
    from.textContent = whereFrom();
    keepIt.disabled = !open;
    keepIt.textContent = open ? 'Keep it' : 'Kept';
    last.hidden = !hasPrevious;
    previous.disabled = !hasPrevious;
    showList(player.list);
  };
  const showPlace = () => {
    const { transport: { playing, order, row }, song } = store;
    dialog.classList.toggle('turning', playing);
    play.classList.toggle('on', playing);
    play.title = playing ? 'Pause' : 'Play';
    play.setAttribute('aria-label', play.title);
    const rows = song.order.map((p) => song.patterns[p].rows);
    const before = rows.slice(0, order).reduce((sum, n) => sum + n, 0);
    dialog.style.setProperty('--done', String((before + row) / rows.reduce((sum, n) => sum + n, 0)));
  };
  /** Messages, without what the label says already in larger letters. */
  const showNote = (text: string) => {
    note.textContent = text.endsWith(ABOUT_PASSING) ? ABOUT_PASSING : text === whereFrom() ? '' : text;
  };
  const stopFollowing = [
    store.on('library', showSong),
    store.on('song', showSong),
    store.on('transport', showPlace),
    store.on('status', showNote),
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
  if (player.isPassing) note.textContent = ABOUT_PASSING;
  document.body.append(dialog);
  dialog.showModal();
  showSong();
  showPlace();
  play.focus();
}
