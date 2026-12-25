import { decodeSong, encodeSong } from '../song/link';
import { validateSong } from '../song/validate';
import type { Song } from '../song/types';
import { isBackup } from '../state/song-library';
import { store } from '../state/store';
import { h } from './dom';

const fileName = (title: string) => title.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'song';

export function download(title: string, data: BlobPart, extension: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  h('a', { href: url, download: `${fileName(title)}.${extension}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function saveSongFile(song: Song = store.song) {
  download(song.title, JSON.stringify(song), 'afterglow.json', 'application/json');
  if (song === store.song) store.savedAsFile();
  store.status(`Saved "${song.title}" as a file`);
}

/** Saves one file with every song and cassette in it. */
export function backUpSongs() {
  download(`Afterglow songs ${new Date().toISOString().slice(0, 10)}`, JSON.stringify(store.backup()), 'json', 'application/json');
  store.savedAsFile();
  try {
    store.library.backupMade();
  } catch {
    // Only the date of the last backup is missing then.
  }
  store.emit('library');
  store.status('Saved all your songs in one file.');
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Asks for a file: a song, which goes on the cassette `tape`, or a backup of many. Calls onSong once a song is open. */
export function openSongFile(tape: string, onSong: () => void) {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const data: unknown = JSON.parse(await file.text());
      if (isBackup(data)) {
        const { added, already, broken, noRoom } = store.library.restoreBackup(data);
        store.status([`${plural(added, 'song')} added from the backup`, already && `${already} already here`, broken && `${broken} could not be read`, noRoom && `no room in the browser for ${plural(noRoom, 'more song')}`].filter(Boolean).join(', '));
      } else {
        const song = validateSong(data);
        if (store.openNew(song, () => tape, `Opened "${song.title}"`)) onSong();
      }
    } catch (err) {
      store.status(`Could not open that file: ${(err as Error).message}`);
    }
    store.emit('library');
  });
  input.click();
}

const LINK = /^#song=([\w-]+)/;

export async function shareLink() {
  const url = `${location.origin}${location.pathname}#song=${await encodeSong(store.song)}`;
  try {
    await navigator.clipboard.writeText(url);
    store.status(`Link copied (${Math.round(url.length / 1024)} KB). Anyone opening it hears this song.`);
  } catch {
    prompt('Copy this link', url);
  }
}

/** Opens the song in the address, if there is one. */
export async function openSharedSong() {
  const link = LINK.exec(location.hash);
  if (!link) return;
  try {
    const song = await decodeSong(link[1]);
    const opened = store.openNew(song, () => store.library.friendsTape(), `Opened "${song.title}" from the link. It is in Songs, on the tape From friends.`);
    // If the open song could not be left, the link stays, to try again.
    if (opened) history.replaceState(null, '', location.pathname + location.search);
  } catch {
    store.status('That link does not hold a song that can be opened');
  }
}
