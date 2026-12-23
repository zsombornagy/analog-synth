// What a song is going to be, decided before any note is written: its mood, chords, form and band.
// Every part reads the same plan, which is why they fit together.

import type { Recipe } from '../../song/types';
import { Dice } from './dice';
import { MOODS, harmonise, type Harmony, type Mood } from './harmony';
import { title } from './names';
import { chooseBand, type Band } from './sounds';

/** Rows in a bar, and in every pattern: eight bars. */
export const BAR = 16;
export const ROWS = 8 * BAR;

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

/** Three ways through a song. Each has a quiet place in it, so that the loud ones mean something. */
const FORMS: Section[][] = [
  // A slow burn: one part more at a time.
  [
    { name: 'Alone', chords: 'main', pad: 1, keys: 'hint', drone: true, air: true },
    { name: 'Walking', chords: 'main', pad: 1, bass: 1, arp: 1, drums: 1, bells: true, drone: true, hit: true },
    { name: 'Theme', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', drone: true, hit: true },
    { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', keys: 'answer' },
    { name: 'Still', chords: 'main', pad: 1, keys: 'melody', arp: 1, drums: 1, drone: true, air: true, late: ['arp', 'drums'] },
    { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', drone: true, hit: true },
    { name: 'Open II', chords: 'other', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', keys: 'answer', hit: true },
    { name: 'Afterwards', chords: 'ending', pad: 1, bass: 1, drums: 1, keys: 'melody', drone: true, hit: true },
  ],
  // Straight in, with the machines already running.
  [
    { name: 'Running', chords: 'main', pad: 1, arp: 1, bass: 1, drone: true, bells: true, hit: true, drums: 1, late: ['drums', 'bass'] },
    { name: 'Theme', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', drone: true, hit: true },
    { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', keys: 'answer' },
    { name: 'Still', chords: 'other', pad: 1, keys: 'melody', drone: true, air: true, bass: 1, drums: 1, late: ['bass', 'drums'] },
    { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', drone: true, hit: true },
    { name: 'Open II', chords: 'other', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', keys: 'answer', hit: true },
    { name: 'Afterwards', chords: 'ending', pad: 1, arp: 1, bass: 1, keys: 'melody', drone: true, hit: true },
  ],
  // The drums come early, and the melody waits.
  [
    { name: 'Arriving', chords: 'main', pad: 1, drums: 1, bass: 1, drone: true, air: true, hit: true, late: ['bass'] },
    { name: 'Moving', chords: 'main', pad: 2, bass: 2, arp: 1, drums: 2, bells: true, drone: true },
    { name: 'Theme', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', drone: true, hit: true },
    { name: 'Still', chords: 'other', pad: 1, keys: 'melody', arp: 1, drone: true, air: true, late: ['arp'] },
    { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', hit: true },
    { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', keys: 'answer', drone: true, hit: true },
    { name: 'Afterwards', chords: 'ending', pad: 1, bass: 1, drums: 1, keys: 'melody', drone: true, hit: true },
  ],
];

/** The parts of a song that can be rolled again by themselves. */
export type Part = 'drums' | 'bass' | 'arp' | 'tune' | 'answers' | 'bells' | 'band';

/**
 * Raise this when the same number would no longer give the same plan: other moods, chords, forms or tempos. Songs made
 * before then stay as they are, but their parts can no longer be rolled, because new ones would not fit the old chords.
 */
export const GENERATOR = 1;

export interface Plan {
  recipe: Recipe;
  /** Dice for a decision that belongs to a part. Rolling that part again gives it new ones. */
  dice: (part: Part, decision: string) => Dice;
  title: string;
  mood: Mood;
  /** The key, as a pitch class. */
  tonic: number;
  bpm: number;
  /** How late every second sixteenth is, in ticks. */
  swing: number;
  harmony: Record<Section['chords'], Harmony>;
  sections: Section[];
  band: Band;
}

export const newRecipe = (seed: number): Recipe => ({ version: GENERATOR, seed, rolls: {} });

export function makePlan(recipe: Recipe): Plan {
  const { seed, rolls } = recipe;
  const diceFor: Plan['dice'] = (part, decision) => new Dice(seed, rolls[part] ? `${decision} ~${rolls[part]}` : decision);
  const dice = new Dice(seed, 'plan');
  const mood = dice.pick(MOODS);
  const tonic = dice.whole(0, 11);
  const bpm = dice.whole(...mood.bpm);

  const chordDice = new Dice(seed, 'chords');
  const richness = chordDice.between(0.35, 0.8);
  const main = chordDice.pick(mood.main);
  const other = chordDice.pick(mood.other.filter((steps) => String(steps) !== String(main)));
  // Slow chords for slow songs: one every two bars, or one a bar and the four of them twice.
  const rows = chordDice.chance(bpm < 84 ? 0.35 : 0.6) ? 2 * BAR : BAR;
  const chords = (steps: number[], every: number) => harmonise(steps, every, tonic, mood.scale, richness, chordDice);

  // A new band has none of the sounds of the one before, so all of them have to be gone through.
  let band = chooseBand(new Dice(seed, 'band'));
  for (let i = 1; i <= (rolls.band ?? 0); i++) band = chooseBand(new Dice(seed, `band ~${i}`), band);

  return {
    recipe,
    dice: diceFor,
    title: title(new Dice(seed, 'title')),
    mood,
    tonic,
    bpm,
    swing: dice.chance(0.3) ? 1 : 0,
    harmony: {
      main: chords(main, rows),
      other: chords(other, rows),
      // The last chord goes home.
      ending: chords([main[0], main[1], main[3] === 1 ? main[2] : main[3], 1], 2 * BAR),
    },
    sections: dice.pick(FORMS),
    band,
  };
}
