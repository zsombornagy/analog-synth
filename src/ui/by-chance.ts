// Songs written by chance, one at a time or without end. What can be clicked is in by-chance-controls.ts.

import type { Song } from '../song/types';
import { generateSong, newSeed } from '../songs/generate';
import { GENERATOR, styleFor } from '../songs/generate/plan';
import { STYLES, hasKick, type Style } from '../songs/generate/styles';
import { MY_SONGS } from '../state/song-library';
import { allowed } from '../state/storage';
import { store } from '../state/store';
import { storageKey } from '../version';
import { afterSong } from './after-song';

interface Heard {
  /** The number it is generated from. */
  seed: number;
  title: string;
  /** Under which it was saved, if it was kept. */
  id?: string;
}

/** The songs generated since the page was opened, to go back to one that was skipped too soon. */
const heard: Heard[] = [];
/** Which of them is open, or was the last one. A new song comes after it, so that the way back is always one up. */
let at = -1;
/** The titles in the order they were generated. */
const titles: string[] = [];
/** A new song has no word in common with this many titles before it. */
const APART = 20;
let tape = MY_SONGS.id;

const STYLE_KEY = storageKey('style');
const ANY = 'any';
const NO_KICK = 'no-kick';
export const STYLE_CHOICES = [
  { id: ANY, name: 'Any style', about: 'All styles in turn' },
  ...STYLES,
  { id: NO_KICK, name: 'Without a kick drum', about: 'Every style but the band' },
];
/** The kind of songs to generate, which the browser remembers. */
let wanted = STYLE_CHOICES.find((c) => c.id === allowed('localStorage')?.getItem(STYLE_KEY))?.id ?? ANY;

const isWanted = (style: Style) => wanted === ANY || (wanted === NO_KICK ? !hasKick(style) : style.id === wanted);

/** Whether the next song may be in this style. With a choice of several, the same one never comes twice in a row. */
function suits(style: Style): boolean {
  const several = wanted === ANY || wanted === NO_KICK;
  return isWanted(style) && !(several && heard.length && style === styleFor(heard[at].seed));
}

/** The name of the style that a generated song is in. */
export const styleName = ({ recipe }: Song): string | null => (recipe?.version === GENERATOR ? styleFor(recipe.seed).name : null);

/** Goes on to the next song at once, if the one that is open is not in the style that was just chosen. */
export function chooseStyle() {
  const { recipe } = store.song;
  if (!recipe || !isWanted(styleFor(recipe.seed))) playNonStop();
}

export const wantedStyle = () => wanted;

export function wantStyle(id: string) {
  wanted = id;
  try {
    allowed('localStorage')?.setItem(STYLE_KEY, wanted);
  } catch {
    // Without room for it, the choice lasts until the page is closed.
  }
}

/** Whether another song follows when one ends. */
let nonStop = false;
/** The song that was kept while it played, until another opens. */
let kept: string | null = null;
let keeping = false;

/** What the message about a new song ends with. */
export const ABOUT_PASSING = 'It is discarded when the next one starts, unless it is kept.';

/** Opens and plays one of the songs heard, in the version that was kept if there is one. */
function listenTo(index: number, song?: Song): boolean {
  const { seed, title, id } = heard[index];
  const before = { at, kept };
  // Set first, as the pages look here as soon as the song opens.
  at = index;
  const style = `style: ${styleFor(seed).name.toLowerCase()}`;
  const message = nonStop
    ? `Now playing "${title}", ${style}. ${ABOUT_PASSING}`
    : `"${title}", a generated song, ${style}. It is discarded when another one is opened, unless it is kept.`;
  const isSaved = id !== undefined && store.library.load(id) !== null;
  if (isSaved) kept = id;
  if (!(isSaved ? store.openSaved(id) : store.visit(song ?? generateSong(seed), message, tape))) {
    ({ at, kept } = before);
    return false;
  }
  void store.playSlot(0);
  return true;
}

/** Writes a new song and plays it. If it is kept, it goes on the cassette `on`. */
export function surprise(on = tape): boolean {
  tape = on;
  const seed = newSeed(titles.slice(-APART), suits);
  const song = generateSong(seed);
  titles.push(song.title);
  heard.splice(at + 1, 0, { seed, title: song.title });
  const opened = listenTo(at + 1, song);
  if (!opened) heard.splice(at + 1, 1);
  return opened;
}

/** Whether the open song was written by chance and has not been kept. */
export const isPassing = (song: Song) => song.recipe !== undefined && store.songId === null;

/** The title that a song has now, unless it is in the trash. */
function savedTitle(id?: string): string | null {
  const saved = id === undefined ? null : store.library.find(id);
  return saved && !saved.deleted ? saved.song.title : null;
}

/** Whether the open song is the one that the list has got to, kept or not. */
export const isHeard = () => (store.songId ? store.songId === heard[at]?.id : isPassing(store.song));

/** All songs generated since the page was opened, and which one it is now. */
export const heardSongs = () => ({ titles: heard.map(({ title, id }) => savedTitle(id) ?? title), index: at });

export const playHeard = (index: number) => void listenTo(index);

export const hasEarlier = () => at > 0;

export function earlier() {
  if (hasEarlier()) listenTo(at - 1);
}

export const isNonStop = () => nonStop;

export function setNonStop(on: boolean) {
  if (on === nonStop) return;
  // A pattern that goes round and round has no end for another song to follow.
  if (on && store.playsPattern) store.setLoopPattern(false);
  switchTo(on);
  store.status(on ? 'Non-stop is on: another song starts when this one ends' : 'Non-stop is off: this song repeats when it ends');
}

function switchTo(on: boolean) {
  nonStop = on;
  store.playOnce(on);
  // For the strip that shows it.
  store.emit('library');
}

/** Writes and plays one song after the other. Returns false if the open song could not be left. */
export function playNonStop(on = tape): boolean {
  const opened = surprise(on);
  if (opened) setNonStop(true);
  return opened;
}

/** Goes on with what plays non-stop, and keeps songs on another cassette from now on. Returns false if nothing does. */
export function goOnNonStop(on = tape): boolean {
  if (!nonStop || !(store.transport.playing || store.paused)) return false;
  tape = on;
  store.keepOn(on);
  if (store.paused) void store.resume();
  return true;
}

/** Keeps the open song. If they play non-stop, another one still follows. */
export function keep() {
  keeping = true;
  store.keep();
  keeping = false;
  kept = store.songId;
}

afterSong(() => {
  // Without room to save what is open, it stays. The store has said so, which is not to be written over.
  if (nonStop && !surprise()) switchTo(false);
});
// Someone who changes a song, or opens one of their own, would not want another to take its place.
store.on('work', () => !keeping && setNonStop(false));
store.on('library', () => {
  // It has been kept, or changed, which keeps it too. A copy of it has the same recipe, and does not take its place.
  const { songId, song } = store;
  if (songId && song.recipe && song.recipe.seed === heard[at]?.seed && savedTitle(heard[at].id) === null) heard[at].id = songId;
  // A song that comes with the app has no id, like one that nobody has kept.
  const isKept = store.songId !== null && store.songId === kept;
  if (!keeping && !isPassing(store.song) && !isKept) setNonStop(false);
});
store.on('transport', () => store.playsPattern && setNonStop(false));
