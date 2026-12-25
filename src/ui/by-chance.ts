// Songs written by chance: a whole one, one part of it again, or the same song with another band.

import type { Song } from '../song/types';
import { generateSong, newSeed } from '../songs/generate';
import { GENERATOR, styleFor } from '../songs/generate/plan';
import { STYLES, hasKick, type Style } from '../songs/generate/styles';
import { canRollBand, partOf, rollBand, rollPart } from '../songs/generate/reroll';
import { MY_SONGS } from '../state/song-library';
import { allowed } from '../state/storage';
import { store } from '../state/store';
import { storageKey } from '../version';
import { button, h, svg } from './dom';

const PIPS = [[4, 4], [12, 4], [8, 8], [4, 12], [12, 12]];

/** A button with a die on it. */
function dieButton(title: string, run: () => void, className: string): HTMLButtonElement {
  const el = button('', title, (e) => {
    e.stopPropagation();
    run();
  }, `die ${className}`);
  el.append(svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' },
    svg('rect', { x: 0.75, y: 0.75, width: 14.5, height: 14.5, rx: 3 }),
    ...PIPS.map(([cx, cy]) => svg('circle', { cx, cy, r: 1.5 })),
  ));
  return el;
}

/** The numbers of the songs heard since the page was opened, to go back to one that was skipped too soon. */
const heard: number[] = [];
/** The titles of all of them, also when someone went back since. */
const titles: string[] = [];
/** A new song has no word in common with this many titles before it. */
const APART = 20;
let tape = MY_SONGS.id;

const STYLE_KEY = storageKey('style');
const ANY = 'any';
const NO_KICK = 'no-kick';
const CHOICES = [
  { id: ANY, name: 'Any style', about: 'All styles in turn' },
  ...STYLES,
  { id: NO_KICK, name: 'Without a kick drum', about: 'Every style but the band' },
];
/** The kind of songs to generate, which the browser remembers. */
let wanted = CHOICES.find((c) => c.id === allowed('localStorage')?.getItem(STYLE_KEY))?.id ?? ANY;

const isWanted = (style: Style) => wanted === ANY || (wanted === NO_KICK ? !hasKick(style) : style.id === wanted);

/** Whether the next song may be in this style. With a choice of several, the same one never comes twice in a row. */
function suits(style: Style): boolean {
  const several = wanted === ANY || wanted === NO_KICK;
  return isWanted(style) && !(several && heard.length && style === styleFor(heard[heard.length - 1]));
}

/** The name of the style that a generated song is in. */
export const styleName = ({ recipe }: Song): string | null => (recipe?.version === GENERATOR ? styleFor(recipe.seed).name : null);

/** Goes on to the next song at once, if the one that is open is not in the style that was just chosen. */
export function chooseStyle() {
  const { recipe } = store.song;
  if (!recipe || !isWanted(styleFor(recipe.seed))) playNonStop();
}

/** A list of the styles. `onChoice` is called after another one is chosen. */
export function styleSelect(onChoice = () => {}): HTMLElement {
  const el = h('select', { title: 'The style of the songs from Surprise me and Non-stop', 'aria-label': 'Style of generated songs' },
    ...CHOICES.map(({ id, name, about }) => h('option', { value: id, title: about }, name)));
  el.value = wanted;
  el.addEventListener('change', () => {
    wanted = el.value;
    try {
      allowed('localStorage')?.setItem(STYLE_KEY, wanted);
    } catch {
      // Without room for it, the choice lasts until the page is closed.
    }
    onChoice();
  });
  return el;
}

/** Whether another song follows when one ends. */
let nonStop = false;
/** The song that was kept while it played, until another opens. */
let kept: string | null = null;
let keeping = false;

/** What the message about a new song ends with. */
export const ABOUT_PASSING = 'It is discarded when the next one starts, unless it is kept.';

function listenTo(seed: number): boolean {
  const song = generateSong(seed);
  titles.push(song.title);
  const style = `style: ${styleFor(seed).name.toLowerCase()}`;
  const message = nonStop
    ? `Now playing "${song.title}", ${style}. ${ABOUT_PASSING}`
    : `"${song.title}", a generated song, ${style}. It is discarded when another one is opened, unless it is kept.`;
  if (!store.visit(song, message, tape)) return false;
  void store.playSlot(0);
  return true;
}

/** Writes a new song and plays it. If it is kept, it goes on the cassette `on`. */
export function surprise(on = tape): boolean {
  tape = on;
  const seed = newSeed(titles.slice(-APART), suits);
  // Before the song opens, as that is when the strip looks whether there is one to go back to.
  heard.push(seed);
  const opened = listenTo(seed);
  if (!opened) heard.pop();
  return opened;
}

/** Whether the open song was written by chance and has not been kept. */
export const isPassing = (song: Song) => song.recipe !== undefined && store.songId === null;

export const hasEarlier = () => heard.length > 1;

export function earlier() {
  if (!hasEarlier()) return;
  const skipped = heard.pop()!;
  if (!listenTo(heard[heard.length - 1])) heard.push(skipped);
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

/** Whether someone is writing in a field. What they write is about the open song, or is lost if a window is drawn again. */
function isTyping(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'number');
}

const TYPING_MS = 500;

/** After the end of a song. */
function goOn() {
  if (!nonStop || store.transport.playing) return;
  if (isTyping()) setTimeout(goOn, TYPING_MS);
  // Without room to save what is open, it stays. The store has said so, which is not to be written over.
  else if (!surprise()) switchTo(false);
}

store.on('ended', goOn);
// Someone who changes a song, or opens one of their own, would not want another to take its place.
store.on('work', () => !keeping && setNonStop(false));
store.on('library', () => !keeping && !isPassing(store.song) && store.songId !== kept && setNonStop(false));
store.on('transport', () => store.playsPattern && setNonStop(false));

const NEW: Record<string, string> = { drums: 'new drums', bass: 'a new bass line', arp: 'a new arpeggio', tune: 'a new tune', answers: 'new answers to the tune', bells: 'new bells' };

/** The dice of an instrument in a generated song, or null if it has none. */
export function partDie(index: number, className = ''): HTMLButtonElement | null {
  const part = partOf(store.song, index);
  if (!part) return null;
  return dieButton(`Generate ${NEW[part]}. The rest of the song stays the same.`, () => {
    let names: string[] | null = null;
    store.change((s) => (names = rollPart(s, index)));
    store.status(names ? `Generated ${NEW[part]} for ${(names as string[]).join(' and ')}. Undo restores the old one.` : 'No different version was found');
  }, className);
}

/** Swaps every sound of a generated song. Null for other songs. */
export function bandButton(className: string): HTMLButtonElement | null {
  if (!canRollBand(store.song)) return null;
  return button('New band', 'Play the same notes with other instruments', () => {
    store.change(rollBand);
    store.status(`A new band: ${store.song.instruments.map((i) => i.name).join(', ')}. Undo restores the old one.`);
  }, className);
}
