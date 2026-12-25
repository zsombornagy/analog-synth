// What a song is going to be, decided before any note is written: its mood, chords, form and band.
// Every part reads the same plan, which is why they fit together.

import type { Recipe } from '../../song/types';
import { BAR, ROWS } from './tracks';
import { Dice } from './dice';
import { MOODS, harmonise, type Harmony, type Mood, type Step } from './harmony';
import { title } from './names';
import { chooseBand, type Band } from './sounds';
import { STYLES, type Style } from './styles';
import { chooseTwists, type Twist } from './twists';

export { BAR, ROWS };

/** How much a part does. 0 is nothing, 3 is everything it has. */
export type Level = 0 | 1 | 2 | 3;

export interface Section {
  name: string;
  chords: 'main' | 'other' | 'ending';
  pad?: Level;
  bass?: Level;
  arp?: Level;
  drums?: Level;
  /** The lead plays the melody. With `double`, a second sound joins it an octave up. */
  lead?: 'melody' | 'double';
  /** The keys play the melody alone, only hint at it, or answer the lead where it pauses. */
  keys?: 'melody' | 'hint' | 'answer';
  bells?: boolean;
  drone?: boolean;
  air?: boolean;
  /** Parts that only come in halfway. */
  late?: ('arp' | 'drums' | 'bass')[];
  /** Starts with a cymbal and a kick. */
  hit?: boolean;
}

/** The parts of a song that can be rolled again by themselves. */
export type Part = 'drums' | 'bass' | 'arp' | 'tune' | 'answers' | 'bells' | 'band';

/**
 * Raise this when the same number no longer gives the same notes and players. Songs written before then stay as they are,
 * but their parts can no longer be rolled, because new ones might not fit the old.
 */
export const GENERATOR = 3;

export interface Plan {
  recipe: Recipe;
  /** Dice for a decision that belongs to a part. Rolling that part again gives it new ones. */
  dice: (part: Part, decision: string) => Dice;
  title: string;
  style: Style;
  mood: Mood;
  /** The key, as a pitch class. */
  tonic: number;
  bpm: number;
  /** How late every second sixteenth is, in ticks. */
  swing: number;
  harmony: Record<Section['chords'], Harmony>;
  sections: Section[];
  band: Band;
  /** The risks it takes. */
  twists: Set<Twist>;
  /** How far the key goes up at the end, in semitones, if that is one of them. */
  lift: number;
}

/** How long a song may take, in seconds. */
const [SHORTEST, LONGEST] = [122, 232];
const lasts = (form: Section[], bpm: number) => (form.length * (ROWS / 4) * 60) / bpm;

export const newRecipe = (seed: number): Recipe => ({ version: GENERATOR, seed, rolls: {} });

/** The style of the song with this number. */
export function styleFor(seed: number): Style {
  let left = new Dice(seed, 'style').between(0, STYLES.reduce((sum, s) => sum + s.share, 0));
  return STYLES.find((s) => (left -= s.share) < 0) ?? STYLES[0];
}

export function makePlan(recipe: Recipe): Plan {
  const { seed, rolls } = recipe;
  const diceFor: Plan['dice'] = (part, decision) => new Dice(seed, rolls[part] ? `${decision} ~${rolls[part]}` : decision);
  const dice = new Dice(seed, 'plan');
  const style = styleFor(seed);
  const mood = dice.pick(MOODS.filter((m) => style.moods?.includes(m.name) ?? true));
  const tonic = dice.whole(0, 11);
  const bpm = dice.whole(...(style.bpm ?? mood.bpm));

  const twistDice = new Dice(seed, 'twists');
  const twists = chooseTwists(twistDice, style.without);
  let sections = dice.pick(style.forms.filter((form) => lasts(form, bpm) > SHORTEST && lasts(form, bpm) < LONGEST));

  const chordDice = new Dice(seed, 'chords');
  const richness = chordDice.between(0.35, 0.8);
  const main = chordDice.pick(mood.main);
  const other: Step[] = [...chordDice.pick(mood.other.filter((steps) => String(steps) !== String(main)))];
  if (twists.has('borrowed')) {
    // Late in the round, where it leads on to something. A drone would rub against it.
    other[twistDice.whole(2, 3)] = twistDice.pick(mood.borrowed);
    sections = sections.map((s) => (s.chords === 'other' ? { ...s, drone: false } : s));
  }
  // Slow chords for slow songs: one every two bars, or one a bar and the four of them twice.
  const rows = chordDice.chance(bpm < 84 ? 0.35 : 0.6) ? 2 * BAR : BAR;
  const chords = (steps: Step[], every: number) => harmonise(steps, every, tonic, mood.scale, richness, chordDice);

  // A new band has none of the sounds of the one before, so all of them have to be gone through.
  let band = chooseBand(new Dice(seed, 'band'), style.players);
  for (let i = 1; i <= (rolls.band ?? 0); i++) band = chooseBand(new Dice(seed, `band ~${i}`), style.players, band);

  return {
    recipe,
    dice: diceFor,
    title: title(new Dice(seed, 'title'), bpm, mood.name),
    style,
    mood,
    tonic,
    bpm,
    // Two is a lazy swing, which only slow songs have room for.
    swing: style.id === 'band' && dice.chance(0.35) ? (bpm < 90 && dice.chance(0.35) ? 2 : 1) : 0,
    harmony: {
      main: chords(main, rows),
      other: chords(other, rows),
      // The last chord goes home.
      ending: chords([main[0], main[1], main[3] === 1 ? main[2] : main[3], 1], 2 * BAR),
    },
    sections,
    band,
    twists,
    lift: twistDice.pick([1, 2, 2, 3]),
  };
}
