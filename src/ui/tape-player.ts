// Plays the songs of a cassette one after another, and starts again after the last.

import { TAPES, builtInTape } from '../songs';
import { MY_SONGS } from '../state/song-library';
import { store } from '../state/store';
import { afterSong } from './after-song';
import { endByChance, isHeard, isNonStop } from './by-chance';

interface Track {
  /** The id of a saved song, or the title of one that comes with the app. */
  key: string;
  title: string;
  open(message: string): boolean;
}

interface Place {
  tape: string;
  key: string;
}

/** The cassette that is playing, and the song on it. */
let playing: Place | null = null;
let changing = false;

function tracksOn(tape: string): Track[] {
  const ours = TAPES.find((t) => t.id === tape);
  if (ours) return ours.songs.map(({ title, make }) => ({ key: title, title, open: (message) => store.visit(make(), message) }));
  return store.library.songsOn(tape).map(({ id, song }) => ({ key: id, title: song.title, open: (message) => store.openSaved(id, message) }));
}

const nameOf = (tape: string) => [...TAPES, ...store.library.tapes()].find((t) => t.id === tape)?.name ?? '';

/** What is playing, for showing it. Null if it is no cassette. */
export function playingTape(): { id: string; name: string; number: number; titles: string[] } | null {
  if (!playing) return null;
  const { tape, key } = playing;
  const tracks = tracksOn(tape);
  return { id: tape, name: nameOf(tape), number: tracks.findIndex((track) => track.key === key) + 1, titles: tracks.map(({ title }) => title) };
}

/** Whether what plays is one of the generated songs, and next and previous go through those instead of a cassette. */
export const isByChance = () => !playing && (isNonStop() || isHeard());

/** Opens and plays the first song that can be opened, from `index` on, in steps of 1 or -1. */
function playFrom(tape: string, index: number, by: 1 | -1): boolean {
  const tracks = tracksOn(tape);
  changing = true;
  for (let tried = 0; tried < tracks.length; tried++) {
    const at = (((index + tried * by) % tracks.length) + tracks.length) % tracks.length;
    const { key, open } = tracks[at];
    // Set first, because the pages look here as soon as the song opens.
    const before = playing;
    playing = { tape, key };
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

/** Plays a cassette from its first song on, or from another one. */
export function playTape(tape: string, index = 0, by: 1 | -1 = 1): boolean {
  endByChance();
  if (store.playsPattern) store.setLoopPattern(false);
  const plays = playFrom(tape, index, by);
  if (plays) store.playOnce(true);
  return plays;
}

/** The cassette that the open song is on. One that is new and not saved yet comes before the first of them. */
function openPlace(): Place {
  const { library, song, songId } = store;
  const key = songId ?? song.title;
  const ours = songId ? null : builtInTape(song.title);
  if (ours) return { tape: ours.id, key };
  const tape = [store.tapeOfSong, MY_SONGS.id].find((id) => library.songsOn(id).length) ?? TAPES[0].id;
  return { tape, key };
}

/** Plays the next song on the cassette, or with -1 the one before. The cassette then plays on from there. */
export function changeTrack(by: 1 | -1) {
  const { tape, key } = playing ?? openPlace();
  const at = tracksOn(tape).findIndex((track) => track.key === key);
  // Before the first song is the last one.
  const from = at >= 0 ? at + by : by > 0 ? 0 : -1;
  if (!playTape(tape, from, by)) stopTape();
}

/** Goes on with only the open song, which then repeats. */
export function stopTape() {
  if (!playing) return;
  playing = null;
  store.playOnce(false);
  store.emit('library');
}

/** Whether the open song is the one that the cassette has got to, and still on it. */
function isOnTrack({ tape, key }: Place) {
  const open = store.songId ?? (store.song.recipe ? null : store.song.title);
  return open === key && tracksOn(tape).some((track) => track.key === key);
}

afterSong(() => playing && changeTrack(1));
// Someone who changes a song, or opens another one, would not want the next to take its place.
store.on('work', stopTape);
store.on('library', () => playing && !changing && !isOnTrack(playing) && stopTape());
store.on('transport', () => store.playsPattern && stopTape());
