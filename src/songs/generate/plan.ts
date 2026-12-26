// What a song is going to be, decided before any note is written: its mood, chords, form and band.
// Every part reads the same plan, which is why they fit together.

import { METERS, barOf, type Meter, type MeterId } from '../../song/meter';
import type { Tuning } from '../../song/tuning';
import type { Recipe } from '../../song/types';
import { Dice } from './dice';
import { harmonise, type Harmony, type Step } from './harmony';
import { MOODS, type Mood } from './moods';
import { title } from './names';
import { chooseBand, type Band } from './sounds';
import { STYLES, type Style } from './styles';
import { BARS } from './tracks';
import { chooseTwists, type Twist } from './twists';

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
export const GENERATOR = 4;

export interface Plan {
  recipe: Recipe;
  /** Dice for a decision that belongs to a part. Rolling that part again gives it new ones. */
  dice: (part: Part, decision: string) => Dice;
  title: string;
  style: Style;
  mood: Mood;
  meter: Meter;
  /** The key, as a pitch class. */
  tonic: number;
  /** If the keys of a piano are not in tune with the scale. */
  tuning?: Tuning;
  /** The tune has very short notes before some of the long ones. */
  ornaments: boolean;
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
const beatsIn = (form: Section[], meter: Meter) => (form.length * BARS * barOf(meter)) / 4;

/** How often each meter comes up, compared with the others. */
const METER_SHARES: Record<MeterId, number> = { '4/4': 8, '3/4': 4, '6/8': 2.5, '5/4': 3, '7/8': 3, '9/8': 1.5 };

/** One of a list, more often the greater its share is. */
function pickByShare<T>(from: readonly T[], share: (item: T) => number, dice: Dice): T {
  let left = dice.between(0, from.reduce((sum, item) => sum + share(item), 0));
  return from.find((item) => (left -= share(item)) < 0) ?? from[0];
}

/** A way through the song that takes about the right time at this tempo. If there is none, the one that comes closest. */
function chooseForm(forms: Section[][], meter: Meter, bpm: number, dice: Dice): Section[] {
  const off = (form: Section[]) => {
    const seconds = (beatsIn(form, meter) * 60) / bpm;
    return Math.max(0, SHORTEST - seconds, seconds - LONGEST);
  };
  const least = Math.min(...forms.map(off));
  return dice.pick(forms.filter((form) => off(form) === least));
}

/** The nearest tempo at which it is neither too short nor too long. */
const fitTempo = (form: Section[], meter: Meter, bpm: number) =>
  Math.max(Math.ceil((beatsIn(form, meter) * 60) / LONGEST), Math.min(Math.floor((beatsIn(form, meter) * 60) / SHORTEST), bpm));

export const newRecipe = (seed: number): Recipe => ({ version: GENERATOR, seed, rolls: {} });

/** The style of the song with this number. */
export const styleFor = (seed: number): Style => pickByShare(STYLES, (s) => s.share, new Dice(seed, 'style'));

export function makePlan(recipe: Recipe): Plan {
  const { seed, rolls } = recipe;
  const diceFor: Plan['dice'] = (part, decision) => new Dice(seed, rolls[part] ? `${decision} ~${rolls[part]}` : decision);
  const dice = new Dice(seed, 'plan');
  const style = styleFor(seed);
  const mood = pickByShare(MOODS.filter(({ styles }) => styles?.includes(style.id) ?? true), (m) => m.share, new Dice(seed, 'mood'));
  const meter = pickByShare(METERS, (m) => METER_SHARES[m.id], new Dice(seed, 'meter'));
  const tonic = dice.whole(0, 11);
  const tuning = mood.tuning ? { id: mood.tuning, key: tonic } : undefined;
  const wish = dice.whole(...(style.bpm ?? mood.bpm));

  const twistDice = new Dice(seed, 'twists');
  // Another tuning belongs to one key, so the song cannot move to a higher one.
  const without: Twist[] = [...(style.without ?? []), ...(tuning ? ['lift' as const] : []), ...(mood.borrowed ? [] : ['borrowed' as const])];
  const twists = chooseTwists(twistDice, without);
  const sections = chooseForm(style.forms, meter, wish, dice);
  const bpm = fitTempo(sections, meter, wish);

  const chordDice = new Dice(seed, 'chords');
  const richness = chordDice.between(0.35, 0.8);
  const main = chordDice.pick(mood.main);
  const other: Step[] = [...chordDice.pick(mood.other.filter((steps) => String(steps) !== String(main)))];
  if (twists.has('borrowed')) {
    // Late in the round, where it leads on to something.
    other[twistDice.whole(2, 3)] = twistDice.pick(mood.borrowed!);
  }
  // Slow chords for slow songs: one every two bars, or one a bar and the four of them twice.
  const bar = barOf(meter);
  const rows = chordDice.chance(bpm < 84 ? 0.35 : 0.6) ? 2 * bar : bar;
  const modeDice = new Dice(seed, 'mode');
  const key = { tonic, mood, tuning, richness, open: modeDice.chance(mood.open ?? 0), pedal: !!mood.spice && modeDice.chance(0.45) };
  const ornaments = !!mood.spice && modeDice.chance(0.7);
  const chords = (steps: Step[], every: number) => harmonise(steps, every, key, chordDice);

  // A new band has none of the sounds of the one before, so all of them have to be gone through.
  let band = chooseBand(new Dice(seed, 'band'), style.players);
  for (let i = 1; i <= (rolls.band ?? 0); i++) band = chooseBand(new Dice(seed, `band ~${i}`), style.players, band);

  return {
    recipe,
    dice: diceFor,
    title: title(new Dice(seed, 'title'), bpm, mood.name),
    style,
    mood,
    meter,
    tonic,
    tuning,
    ornaments,
    bpm,
    // Two is a lazy swing, which only slow songs have room for.
    swing: style.id === 'band' && dice.chance(0.35) ? (bpm < 90 && dice.chance(0.35) ? 2 : 1) : 0,
    harmony: {
      main: chords(main, rows),
      other: chords(other, rows),
      // The last chord goes home.
      ending: chords([main[0], main[1], main[3] === 1 ? main[2] : main[3], 1], 2 * bar),
    },
    sections,
    band,
    twists,
    lift: twistDice.pick([1, 2, 2, 3]),
  };
}
