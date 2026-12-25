import { songSeconds } from '../../song/song';
import type { Song } from '../../song/types';
import { TAPES, builtInTape, type BuiltInTape } from '../../songs';
import { blankSong } from '../../songs/blank';
import { MY_SONGS, type SavedSong, type Tape } from '../../state/song-library';
import { store } from '../../state/store';
import { ARROW_DOWN, ARROW_UP, button, h, textField } from '../dom';
import { DragList } from '../drag-list';
import { surprise } from '../by-chance';
import { styleSelect } from '../by-chance-controls';
import { openListening } from '../listening';
import { backUpSongs, openSongFile, saveSongFile } from '../song-files';
import { playTape } from '../tape-player';
import { openDialog } from './dialog';

const TRASH = 'trash';
const BUILT_IN_COLOURS = ['var(--red)', '#c79a3a', '#8d6bff'];
const TAPE_COLOURS = ['var(--cyan)', 'var(--yellow)', 'var(--pink)', 'var(--green)', '#ff7a00'];

function minutes(seconds: number): string {
  // Rounded first: 119.6 seconds are 2:00, and not 1:00.
  const whole = Math.round(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}
const facts = (song: Song) => `${minutes(songSeconds(song))} · ${song.bpm} BPM · ${song.instruments.length} instruments`;
const count = (n: number) => `${n} ${n === 1 ? 'song' : 'songs'}`;

/** "today 14:05", "yesterday 9:30" or "3 Dec 2026". */
function when(at: number): string {
  const midnight = new Date().setHours(0, 0, 0, 0);
  const time = new Date(at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  if (at >= midnight) return `today ${time}`;
  if (at >= midnight - 24 * 3600 * 1000) return `yesterday ${time}`;
  return new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function newSong(tape = MY_SONGS.id) {
  const song = blankSong();
  song.title = store.library.freeTitle(song.title);
  store.visit(song, 'New song. It is saved automatically after the first change.', tape);
}

/** Changes the saved songs, and says so if the browser has no room. */
function change(fn: () => void) {
  try {
    fn();
  } catch {
    store.status('There is no room left in the browser. Empty the trash, or save songs as files and delete them.');
  }
  store.emit('library');
}

/** Every song: a shelf of cassettes, and what is on the chosen one. */
export function openSongs() {
  const { library } = store;
  store.saveNow();
  const open = store.songId ? library.find(store.songId) : null;
  let chosen = open ? library.tapeOf(open) : (builtInTape(store.song.title) ?? TAPES[0]).id;
  /** Whether someone chose it. */
  let picked = false;
  /** The song whose buttons are showing. */
  let unfolded = '';

  const note = h('p', { class: 'songs-note', attrs: { role: 'status' } });
  const content = h('div');
  const songList = h('div', { class: 'song-list' });
  /** The songs in the list that can be put in another order. */
  let sortable: string[] = [];
  const move = (from: number, to: number) => change(() => library.moveOnTape(sortable[from], sortable[to]));
  const drag = new DragList(songList, { contents: () => String(sortable), move });

  const choose = (tape: string) => {
    chosen = tape;
    picked = true;
    unfolded = '';
    note.textContent = '';
    render();
  };

  const cassette = (id: string, name: string, songs: number, colour: string) =>
    h('button', { class: `cassette${id === chosen ? ' on' : ''}`, type: 'button', attrs: { 'aria-pressed': String(id === chosen) }, vars: { '--stripe': colour }, on: { click: () => choose(id) } },
      h('span', { class: 'cassette-name' }, name),
      h('span', { class: 'cassette-reels' }),
      h('span', { class: 'cassette-count' }, count(songs)),
    );

  const addTape = () => {
    change(() => (chosen = library.addTape('New cassette')));
    content.querySelector<HTMLInputElement>('.tape-name')?.select();
  };

  /** Changes only the label: redrawing everything would swallow the click that ended the typing. */
  const renameTape = (tape: Tape, field: HTMLInputElement) => {
    try {
      library.renameTape(tape.id, field.value.trim());
    } catch {
      store.status('There is no room left in the browser to rename it');
    }
    field.value = library.tapes().find((t) => t.id === tape.id)?.name ?? tape.name;
    content.querySelector('.cassette.on .cassette-name')!.textContent = field.value;
  };

  const removeTape = (tape: Tape, songs: number) => {
    if (songs && !confirm(`Remove the cassette "${tape.name}"? What is on it moves to ${library.tapes().find((t) => t.id === MY_SONGS.id)!.name}.`)) return;
    chosen = MY_SONGS.id;
    change(() => library.removeTape(tape.id));
  };

  const songButton = (title: string, meta: string, more: string, isOpen: boolean, run: () => void) =>
    h('button', { class: `song${isOpen ? ' open' : ''}`, type: 'button', on: { click: () => {
      close();
      run();
    } } },
      h('b', null, title),
      h('span', { class: 'song-meta' }, meta),
      h('span', { class: 'song-more' }, more),
    );

  const builtIn = ({ songs }: BuiltInTape) => songs.map(({ title, mood, make }) => {
    const song = make();
    return songButton(title, facts(song), mood, false, () => store.visit(song, `Listening to "${title}". Changing it creates a copy.`));
  });

  const savedSong = (saved: SavedSong, tapes: Tape[], place: number) => {
    const song = library.load(saved.id);
    const { title } = saved.song;
    const isOpen = saved.id === store.songId;
    const onTape = h('select', { title: 'Move to another cassette', on: { change: () => change(() => library.move(saved.id, onTape.value)) } },
      ...tapes.map((t) => h('option', { value: t.id }, t.name)));
    onTape.value = library.tapeOf(saved, tapes);
    const step = (icon: string, about: string, to: number) => {
      const el = button(icon, `${about} on this cassette`, () => move(place, to), 'btn');
      el.disabled = to < 0 || to >= sortable.length;
      return el;
    };
    const pickUp = (e: PointerEvent) => !(e.target as Element).closest('.song-tools, .song-tools-btn') && drag.pickUp(e, place);
    return h('div', { class: 'song-row', title: sortable.length > 1 ? 'Click to open. Drag to move it.' : '', on: { pointerdown: pickUp } },
      songButton(title, song ? facts(song) : 'This song is damaged', `${isOpen ? 'Open now · ' : ''}changed ${when(saved.updated)}`, isOpen, () => store.openSaved(saved.id)),
      button('•••', `More for ${title}`, () => {
        unfolded = unfolded === saved.id ? '' : saved.id;
        render();
      }, 'icon-btn song-tools-btn'),
      unfolded === saved.id && h('div', { class: 'song-tools' },
        button('Copy', 'Make a copy', () => change(() => library.copy(saved.id))),
        song && button('Save', 'Save as a file', () => saveSongFile(isOpen ? store.song : song)),
        button('Delete', 'Move to the trash', () => change(() => store.trashSong(saved.id))),
        step(ARROW_UP, 'Move up', place - 1),
        step(ARROW_DOWN, 'Move down', place + 1),
        h('label', null, 'On cassette ', onTape),
      ),
    );
  };

  const trashedSong = (saved: SavedSong) => h('div', { class: 'song-row' },
    h('div', { class: 'song' }, h('b', null, saved.song.title), h('span', { class: 'song-more' }, `deleted ${when(saved.deleted!)}`)),
    h('div', { class: 'song-tools' },
      button('Bring back', 'Take it out of the trash', () => change(() => library.restore(saved.id))),
      button('Delete for good', 'Delete for good', () => {
        if (confirm(`Delete "${saved.song.title}" for good? This cannot be undone.`)) change(() => library.purge(saved.id));
      }),
    ),
  );

  const render = () => {
    const tapes = library.tapes();
    const songs = library.songs();
    const trashed = library.trashed();
    const on = (id: string) => songs.filter((s) => library.tapeOf(s, tapes) === id).length;
    if (chosen === TRASH ? !trashed.length : ![...tapes, ...TAPES].some((t) => t.id === chosen)) chosen = MY_SONGS.id;
    const tape = tapes.find((t) => t.id === chosen);
    const ours = TAPES.find((t) => t.id === chosen);

    const nameField: HTMLInputElement | undefined = tape && textField(tape.name, () => renameTape(tape, nameField!), { class: 'tape-name', title: 'The cassette’s name. Click to change it.', attrs: { 'aria-label': 'Cassette name' } });
    const saved = tape ? library.songsOn(tape.id) : [];
    sortable = saved.map(({ id }) => id);
    const playAll = button('Play cassette', 'Play all its songs, one after another', () => {
      close();
      playTape(chosen);
    });
    const heading = tape
      ? h('div', { class: 'tape-head' },
          nameField,
          saved.length > 0 && playAll,
          tape.id !== MY_SONGS.id && button('Remove', 'Remove this cassette and keep its songs', () => removeTape(tape, saved.length)),
        )
      : h('div', { class: 'tape-head' }, h('h3', null, ours?.name ?? 'Trash'), ours && playAll);
    const list = tape ? saved.map((s, place) => savedSong(s, tapes, place)) : ours ? builtIn(ours) : trashed.map(trashedSong);
    const hint = tape ? (list.length ? '' : 'Nothing on this cassette yet.')
      : ours ? `${ours.about} Opening one does not change your own song.` : '';
    const target = tape?.id ?? MY_SONGS.id;

    songList.replaceChildren(...list);
    drag.setItems(tape ? list : []);
    content.replaceChildren(
      h('div', { class: 'shelf' },
        ...tapes.map((t, i) => cassette(t.id, t.name, on(t.id), TAPE_COLOURS[i % TAPE_COLOURS.length])),
        ...TAPES.map((t, i) => cassette(t.id, t.name, t.songs.length, BUILT_IN_COLOURS[i])),
        h('button', { class: 'cassette blank', type: 'button', on: { click: addTape } }, '+ New cassette'),
      ),
      heading,
      hint && h('p', null, hint),
      songList,
      h('div', { class: 'songs-actions' },
        button('New song', tape ? 'Start a new song on this cassette' : 'Start a new song', () => {
          close();
          newSong(target);
        }),
        button('Surprise me', 'Generate a random song and play it', () => {
          close();
          surprise(target);
        }),
        button('Non-stop', 'Generate random songs and play them one after another', () => {
          close();
          openListening(target, picked);
        }),
        styleSelect(),
        button('Open file', 'Open a song file or a backup', () => openSongFile(target, () => close())),
        songs.length + trashed.length > 0 && button('Back up all', 'Save all your songs in one file', backUpSongs),
        trashed.length > 0 && button(`Trash (${trashed.length})`, 'See deleted songs', () => choose(TRASH), 'btn'),
      ),
      h('p', { class: 'songs-kept' }, library.durable
        ? `Songs are saved automatically, but only in this browser, which may delete them after a long time without a visit. A backup is a file with all songs, which can also be opened on another device. Last backup: ${library.lastBackup ? when(library.lastBackup) : 'never'}.`
        : 'This browser does not let Afterglow store anything, so songs are lost when the page is closed. A backup file keeps them.'),
    );
  };

  const stopListening = [store.on('library', render), store.on('status', (text) => (note.textContent = text))];
  render();
  const close = openDialog('songs', 'Songs', [content, note], { onClose: () => stopListening.forEach((stop) => stop()) });
  // Asks the browser not to clear the songs when it runs short of space.
  if (library.songs().length) void navigator.storage?.persist?.().catch(() => false);
}
