import { decodeSong, encodeSong } from '../song/link';
import { validateSong } from '../song/song';
import { store } from '../state/store';
import { h } from './dom';

const fileName = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song';

export function download(data: BlobPart, extension: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  h('a', { href: url, download: `${fileName(store.song.title)}.${extension}` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function saveSongFile() {
  download(JSON.stringify(store.song), 'afterglow.json', 'application/json');
  store.status('Saved the song as a file');
}

export function openSongFile() {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const song = validateSong(JSON.parse(await file.text()));
      store.replaceSong(song, `Opened ${song.title}`);
    } catch (err) {
      store.status(`Could not open that file: ${(err as Error).message}`);
    }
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
    store.replaceSong(song, `Opened "${song.title}" from the link`);
    history.replaceState(null, '', location.pathname);
  } catch {
    store.status('That link does not hold a song that can be opened');
  }
}
