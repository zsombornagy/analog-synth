// The kind of songs to generate, which the browser remembers.

import type { Song } from '../song/types';
import { GENERATOR, styleFor } from '../songs/generate/plan';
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

/** The name of the style that a generated song is in. */
export const styleName = ({ recipe }: Song): string | null => (recipe?.version === GENERATOR ? styleFor(recipe.seed).name : null);
