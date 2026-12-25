// Plays the songs of a cassette one after another, and starts again after the last.

import { TAPES } from '../songs';
import { store } from '../state/store';
import { afterSong } from './after-song';
import { setNonStop } from './by-chance';

interface Track {
  /** The id of a saved song, or the title of one that comes with the app. */
  key: string;
  open(message: string): boolean;
}

/** The cassette that is playing, and the song on it. */
let playing: { tape: string; key: string; index: number } | null = null;
let changing = false;

function tracksOn(tape: string): Track[] {
  const ours = TAPES.find((t) => t.id === tape);
  if (ours) return ours.songs.map(({ title, make }) => ({ key: title, open: (message) => store.visit(make(), message) }));
  return store.library.songsOn(tape).map(({ id }) => ({ key: id, open: (message) => store.openSaved(id, message) }));
}

const nameOf = (tape: string) => [...TAPES, ...store.library.tapes()].find((t) => t.id === tape)?.name ?? '';

/** The song may have been moved or taken off the cassette since it started. */
function place(tracks: Track[]) {
  const index = tracks.findIndex(({ key }) => key === playing!.key);
  return { index, isThere: index >= 0 };
}

/** What is playing, for showing it. Null if it is no cassette. */
export function playingTape(): { name: string; number: number; count: number } | null {
  if (!playing) return null;
  const tracks = tracksOn(playing.tape);
  const { index, isThere } = place(tracks);
  return { name: nameOf(playing.tape), number: isThere ? index + 1 : 0, count: tracks.length };
}

/** Opens and plays the first song that can be opened, from `index` on, in steps of 1 or -1. */
function playFrom(tape: string, index: number, by: 1 | -1): boolean {
  const tracks = tracksOn(tape);
  changing = true;
  for (let tried = 0; tried < tracks.length; tried++) {
    const at = (((index + tried * by) % tracks.length) + tracks.length) % tracks.length;
    const { key, open } = tracks[at];
    // Set first, because the pages look here as soon as the song opens.
    const before = playing;
    playing = { tape, key, index: at };
    if (open(`${nameOf(tape)}, song ${at + 1} of ${tracks.length}`)) {
      changing = false;
      void store.playSlot(0);
      store.emit('library');
      return true;
    }
    playing = before;
    // The open song could not be left, so no other would open either. The store has said so.
    if (store.isUnsaved) break;
  }
  changing = false;
  return false;
}

/** Plays a cassette from its first song on. */
export function playTape(tape: string) {
  setNonStop(false);
  if (store.playsPattern) store.setLoopPattern(false);
  if (playFrom(tape, 0, 1)) store.playOnce(true);
}

/** Goes on to the next song, or with -1 back to the one before. */
export function changeTrack(by: 1 | -1) {
  if (!playing) return;
  const { index, isThere } = place(tracksOn(playing.tape));
  // If the song is gone, the next one has moved up into its place.
  const from = isThere ? index + by : by > 0 ? playing.index : playing.index - 1;
  if (!playFrom(playing.tape, from, by)) stopTape();
}

/** Goes on with only the open song, which then repeats. */
export function stopTape() {
  if (!playing) return;
  playing = null;
  store.playOnce(false);
  store.emit('library');
}

/** Whether the open song is the one that the cassette has got to. */
const isOnTrack = () => (store.songId ?? (store.song.recipe ? null : store.song.title)) === playing?.key;

afterSong(() => playing && changeTrack(1));
// Someone who changes a song, or opens another one, would not want the next to take its place.
store.on('work', stopTape);
store.on('library', () => playing && !changing && !isOnTrack() && stopTape());
store.on('transport', () => store.playsPattern && stopTape());
