// The screen for listening, to use at a glance or from a distance. It shows what plays, which is either a cassette or
// generated songs without end. On a big window there are also a cassette that turns, the list of songs and an oscilloscope.

import { store } from '../state/store';
import { ABOUT_PASSING, chooseStyle, earlier, goOnNonStop, hasEarlier, heardSongs, isHeard, isNonStop, isPassing, keep, playHeard, playNonStop, styleName } from './by-chance';
import { styleSelect } from './by-chance-controls';
import { ARROW_LEFT, button, h } from './dom';
import { marked } from './marks';
import { createPlainScope } from './scope';
import { tapeColour } from './tape-look';
import { changeTrack, playTape, playingTape } from './tape-player';

let isOpen = false;
/** Made once: it keeps listening to the sound. */
let scope: HTMLElement | null = null;

/** Plays a cassette from its first song, on the screen for listening. */
export function listenToTape(tape: string) {
  if (!isOpen && playTape(tape)) openListening();
}

/**
 * Plays generated songs without end, on the screen for listening. If that is happening already, it goes on, and the
 * songs are kept on another cassette only if someone has `picked` one.
 */
export function listenNonStop(tape?: string, picked = false) {
  if (!isOpen && (goOnNonStop(picked ? tape : undefined) || playNonStop(tape))) openListening();
}

/** Whether it is one of the generated songs without end. If a cassette was ended from elsewhere, it is only a song. */
const isByChance = () => !playingTape() && (isNonStop() || isHeard());

/** What stands on the label under the title: the cassette and the number of the song, or the style of a generated one. */
function whereFrom(): string {
  const tape = playingTape();
  return tape ? `${tape.name}, song ${tape.number} of ${tape.titles.length}` : (styleName(store.song) ?? '');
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
  const goBack = () => (isByChance() ? earlier() : changeTrack(-1));
  const previous = marked(['previous'], 'Previous song', goBack, 'listen-btn previous');
  const play = marked(['play', 'pause'], 'Pause', playOrPause, 'listen-btn play');
  const next = marked(['next'], 'Next song', () => (isByChance() ? playNonStop() : changeTrack(1)), 'listen-btn next');
  const keepIt = button('Keep it', 'Keep this song on your cassette', keep, 'listen-btn keep');
  const last = button(`${ARROW_LEFT} Last one`, 'Back to the song before this one', earlier, 'btn last');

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
    h('div', { class: 'listen-more' }, h('label', null, h('span', null, 'Style'), styleSelect(chooseStyle)), last),
  );

  let listed = '';
  let shown = -1;
  const showList = (titles: string[], index: number, pick: (index: number) => void) => {
    // Drawn again only if it has changed, so that the button that was just used keeps the focus.
    if (listed !== titles.join('\n')) {
      listed = titles.join('\n');
      shown = -1;
      list.replaceChildren(...titles.map((name, i) => h('li', null, button(name, `Play ${name}`, () => pick(i), 'listen-item'))));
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
    const tape = playingTape();
    const byChance = isByChance();
    // Without room for it, it is not kept, and may be tried again.
    const open = isPassing(store.song) || store.isUnsaved;
    dialog.classList.toggle('chance', byChance);
    dialog.style.setProperty('--stripe', tape ? tapeColour(tape.id) : 'var(--yellow)');
    title.textContent = store.song.title;
    from.textContent = whereFrom();
    keepIt.disabled = !open;
    keepIt.textContent = open ? 'Keep it' : 'Kept';
    last.hidden = !hasEarlier();
    previous.disabled = byChance && !hasEarlier();
    if (tape) showList(tape.titles, tape.number - 1, (i) => playTape(tape.id, i));
    else if (byChance) showList(heardSongs().titles, heardSongs().index, playHeard);
    else showList([], -1, () => {});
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
  if (isPassing(store.song)) note.textContent = ABOUT_PASSING;
  document.body.append(dialog);
  dialog.showModal();
  showSong();
  showPlace();
  play.focus();
}
