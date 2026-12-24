// Songs written by chance: a whole one, one part of it again, or the same song with another band.

import type { Song } from '../song/types';
import { generateSong, newSeed } from '../songs/generate';
import { canRollBand, partOf, rollBand, rollPart } from '../songs/generate/reroll';
import { MY_SONGS } from '../state/song-library';
import { store } from '../state/store';
import { button, svg } from './dom';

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

function listenTo(seed: number): boolean {
  const song = generateSong(seed);
  titles.push(song.title);
  if (!store.visit(song, `"${song.title}", written by chance. It is gone if you move on without keeping it.`, tape)) return false;
  void store.playSlot(0);
  return true;
}

/** Writes a new song and plays it. If it is kept, it goes on the cassette `on`. */
export function surprise(on = tape) {
  tape = on;
  const seed = newSeed(titles.slice(-APART));
  // Before the song opens, as that is when the strip looks whether there is one to go back to.
  heard.push(seed);
  if (!listenTo(seed)) heard.pop();
}

/** Whether the open song was written by chance and has not been kept. */
export const isPassing = (song: Song) => song.recipe !== undefined && store.songId === null;

export const hasEarlier = () => heard.length > 1;

export function earlier() {
  if (!hasEarlier()) return;
  const skipped = heard.pop()!;
  if (!listenTo(heard[heard.length - 1])) heard.push(skipped);
}

const NEW: Record<string, string> = { drums: 'new drums', bass: 'a new bass line', arp: 'a new arpeggio', tune: 'a new tune', answers: 'new answers to the tune', bells: 'new bells' };

/** The dice of an instrument in a generated song, or null if it has none. */
export function partDie(index: number, className = ''): HTMLButtonElement | null {
  const part = partOf(store.song, index);
  if (!part) return null;
  return dieButton(`Roll ${NEW[part]}. The rest of the song stays.`, () => {
    let names: string[] | null = null;
    store.change((s) => (names = rollPart(s, index)));
    store.status(names ? `Rolled ${NEW[part]} for ${(names as string[]).join(' and ')}. Undo brings the old one back.` : 'Nothing new came up');
  }, className);
}

/** Swaps every sound of a generated song. Null for other songs. */
export function bandButton(className: string): HTMLButtonElement | null {
  if (!canRollBand(store.song)) return null;
  return button('New band', 'Play the same notes with other instruments', () => {
    store.change(rollBand);
    store.status(`A new band: ${store.song.instruments.map((i) => i.name).join(', ')}. Undo brings the old one back.`);
  }, className);
}
