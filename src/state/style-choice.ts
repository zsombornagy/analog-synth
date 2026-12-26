// The kind of songs to generate, which the browser remembers.

import { meterOf } from '../song/meter';
import { keyName } from '../song/notes';
import type { Recipe, Song } from '../song/types';
import { GENERATOR, makePlan } from '../songs/generate/plan';
import { STYLES, hasKick, type Style } from '../songs/generate/styles';
import { storageKey } from '../version';
import { allowed } from './storage';

const STYLE_KEY = storageKey('style');
const ANY = 'any';
const NO_KICK = 'no-kick';

export const STYLE_CHOICES = [
  { id: ANY, name: 'Any style', about: 'All styles in turn' },
  ...STYLES,
  { id: NO_KICK, name: 'Without a kick drum', about: 'Every style but the band' },
];

let wanted = STYLE_CHOICES.find((c) => c.id === allowed('localStorage')?.getItem(STYLE_KEY))?.id ?? ANY;

export const wantedStyle = () => wanted;

export function wantStyle(id: string) {
  wanted = id;
  try {
    allowed('localStorage')?.setItem(STYLE_KEY, wanted);
  } catch {
    // Without room for it, the choice lasts until the page is closed.
  }
}

export const isWanted = (style: Style) => wanted === ANY || (wanted === NO_KICK ? !hasKick(style) : style.id === wanted);

/** Whether a song in this style may follow one in the style `last`. With a choice of several, none comes twice in a row. */
export function mayFollow(style: Style, last?: Style): boolean {
  const several = wanted === ANY || wanted === NO_KICK;
  return isWanted(style) && !(several && style === last);
}

/** The scale and the time signature of a generated song: "Bayati on D · 7/8". */
export function scaleOf(recipe: Recipe): string {
  const { mood, tonic, meter } = makePlan(recipe);
  // The spaces keep the last part together on a narrow screen.
  return `${mood.label} on ${keyName(tonic)}\u00a0·\u00a0${meter.id}`;
}

/**
 * What kind of song the generator made, if it was this version of it: its style, scale and time signature. The last two are
 * left out once somebody has given it another tuning or time signature.
 */
export function kindOf(song: Song): string | null {
  const { recipe } = song;
  if (recipe?.version !== GENERATOR) return null;
  const { style, meter, tuning } = makePlan(recipe);
  const changed = meterOf(song) !== meter || song.tuning?.id !== tuning?.id || song.tuning?.key !== tuning?.key;
  return changed ? style.name : `${style.name} · ${scaleOf(recipe)}`;
}
