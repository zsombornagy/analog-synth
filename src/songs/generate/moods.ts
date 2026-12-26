// The scales that songs are written in, with the chords and the notes that bring out their character.
// `family` says how far a scale is from what most Western pop uses.

import type { StyleId } from './styles';

/** A chord from outside the scale: how many semitones its root is above the tonic, and whether it is a minor one. */
export interface Borrowed {
  up: number;
  minor: boolean;
}

export type Family = 'familiar' | 'modal' | 'microtonal';

export interface Mood {
  name: string;
  /** What the scale is called, for showing. */
  label: string;
  family: Family;
  /** How often it comes up, compared with the others. */
  share: number;
  /** Semitones above the tonic. Five to seven of them. */
  scale: number[];
  /** The notes for melodies. In familiar moods, five that sound good over nearly everything, and otherwise the whole scale. */
  tune: number[];
  /** The notes that this scale is known by. A tune goes through them, also where they rub against the chord. */
  spice?: number[];
  bpm: [number, number];
  /** Chord progressions as steps of the scale: the main one, and one for the other half of the song. */
  main: number[][];
  other: number[][];
  /** Chords from outside the scale that can take the place of one. */
  borrowed?: Borrowed[];
  /** How likely it is that the pad plays bare fifths, which leaves the character of the scale to the tune. */
  open?: number;
  /** One of `TUNINGS`, if the keys of a piano are not in tune with it. */
  tuning?: string;
  /** The only styles it suits. All of them if left out. */
  styles?: StyleId[];
}

const MINOR_FIVE = [0, 3, 5, 7, 10];
const MAJOR_FIVE = [0, 2, 4, 7, 9];

const FAMILIAR: Mood[] = [
  {
    name: 'dusk',
    label: 'Natural minor',
    family: 'familiar',
    share: 2,
    scale: [0, 2, 3, 5, 7, 8, 10],
    tune: MINOR_FIVE,
    bpm: [74, 90],
    main: [[1, 6, 3, 7], [1, 6, 4, 7], [1, 3, 7, 4], [1, 7, 6, 4], [1, 6, 4, 1], [1, 5, 6, 4], [1, 4, 6, 7]],
    other: [[6, 7, 1, 1], [4, 1, 6, 7], [6, 3, 7, 4], [3, 7, 4, 6], [4, 6, 3, 7]],
    // The major chord that pulls home the most, a bright one, and a dark one just above home.
    borrowed: [{ up: 7, minor: false }, { up: 5, minor: false }, { up: 1, minor: false }],
  },
  {
    name: 'road',
    label: 'Dorian',
    family: 'familiar',
    share: 2,
    scale: [0, 2, 3, 5, 7, 9, 10], // minor, with a brighter sixth
    tune: MINOR_FIVE,
    bpm: [82, 102],
    main: [[1, 3, 7, 4], [1, 7, 4, 1], [1, 4, 3, 7], [1, 5, 7, 4], [1, 4, 1, 4]],
    other: [[3, 7, 1, 4], [7, 4, 1, 1], [7, 3, 4, 1], [3, 4, 1, 7]],
    borrowed: [{ up: 8, minor: false }, { up: 7, minor: false }],
  },
  {
    name: 'home',
    label: 'Major',
    family: 'familiar',
    share: 2,
    scale: [0, 2, 4, 5, 7, 9, 11],
    tune: MAJOR_FIVE,
    bpm: [74, 94],
    main: [[1, 5, 6, 4], [1, 6, 4, 5], [6, 4, 1, 5], [1, 3, 6, 4], [1, 4, 6, 5]],
    other: [[4, 1, 5, 6], [6, 5, 4, 1], [2, 4, 1, 5], [4, 6, 1, 5]],
    // The first is the sad one that so many ballads have.
    borrowed: [{ up: 5, minor: true }, { up: 10, minor: false }, { up: 8, minor: false }, { up: 4, minor: false }],
  },
  {
    name: 'night',
    label: 'Phrygian',
    family: 'familiar',
    share: 2,
    scale: [0, 1, 3, 5, 7, 8, 10], // minor, with a dark second just above home
    tune: MINOR_FIVE,
    bpm: [66, 84],
    main: [[1, 2, 1, 7], [1, 6, 2, 1], [1, 4, 2, 1], [1, 7, 6, 2], [1, 2, 3, 2]],
    other: [[6, 7, 1, 1], [4, 6, 2, 1], [3, 2, 1, 7], [6, 3, 4, 2]],
    borrowed: [{ up: 7, minor: false }, { up: 5, minor: false }],
  },
  {
    name: 'sky',
    label: 'Lydian',
    family: 'familiar',
    share: 2,
    scale: [0, 2, 4, 6, 7, 9, 11], // major, with a raised fourth that never quite settles
    tune: MAJOR_FIVE,
    bpm: [84, 112],
    main: [[1, 2, 1, 2], [1, 2, 6, 5], [1, 5, 2, 6], [6, 2, 1, 5], [1, 3, 2, 5]],
    other: [[6, 2, 3, 5], [2, 1, 5, 6], [3, 6, 2, 1], [5, 2, 6, 1]],
    borrowed: [{ up: 10, minor: false }, { up: 8, minor: false }, { up: 5, minor: true }],
  },
  {
    name: 'chase',
    label: 'Natural minor',
    family: 'familiar',
    share: 2,
    scale: [0, 2, 3, 5, 7, 8, 10], // again, but fast, and staying longer on one chord
    tune: MINOR_FIVE,
    bpm: [108, 124],
    main: [[1, 1, 6, 7], [1, 7, 6, 7], [1, 1, 4, 6], [1, 3, 7, 6], [1, 1, 7, 7]],
    other: [[6, 6, 7, 1], [4, 4, 1, 7], [3, 7, 6, 4], [6, 7, 5, 1]],
    borrowed: [{ up: 7, minor: false }, { up: 5, minor: false }, { up: 1, minor: false }],
    styles: ['band', 'sequences'],
  },
];

/** Whole scales, over few chords that keep going home. The chords are those that have one of the notes in `spice`. */
const mode = (
  name: string,
  label: string,
  scale: number[],
  spice: number[],
  bpm: [number, number],
  main: number[][],
  other: number[][],
  more: Partial<Mood> = {},
): Mood => ({ name, label, family: more.tuning ? 'microtonal' : 'modal', share: 2, scale, tune: scale, spice, bpm, main, other, open: 0.5, ...more });

const MODAL: Mood[] = [
  // Seven notes, as in the familiar scales, but with other gaps between them.
  mode('mixolydian', 'Mixolydian', [0, 2, 4, 5, 7, 9, 10], [10], [84, 108],
    [[1, 7, 4, 1], [1, 1, 7, 4], [1, 5, 4, 1], [1, 7, 1, 4]], [[4, 1, 7, 1], [7, 4, 1, 1], [5, 4, 7, 1]], { open: 0.3 }),
  mode('harmonic minor', 'Harmonic minor', [0, 2, 3, 5, 7, 8, 11], [8, 11], [72, 100],
    [[1, 4, 5, 1], [1, 6, 4, 5], [1, 5, 1, 6], [1, 4, 6, 5]], [[4, 1, 5, 1], [6, 4, 5, 1], [4, 6, 5, 5]], { open: 0.2 }),
  mode('melodic minor', 'Melodic minor', [0, 2, 3, 5, 7, 9, 11], [9, 11], [76, 102],
    [[1, 4, 5, 1], [1, 2, 1, 4], [1, 4, 1, 5]], [[4, 5, 1, 1], [2, 5, 1, 4], [4, 2, 5, 1]], { open: 0.2 }),
  mode('hungarian minor', 'Hungarian minor', [0, 2, 3, 6, 7, 8, 11], [6, 11], [70, 104],
    [[1, 6, 5, 1], [1, 5, 6, 1], [1, 1, 6, 5], [1, 7, 1, 5]], [[6, 5, 1, 1], [5, 6, 7, 1], [6, 1, 5, 1]]),
  mode('ukrainian dorian', 'Ukrainian Dorian', [0, 2, 3, 6, 7, 9, 10], [6, 9], [78, 112],
    [[1, 2, 1, 5], [1, 1, 2, 1], [1, 3, 2, 1], [1, 5, 2, 1]], [[3, 2, 1, 1], [5, 1, 2, 1], [2, 3, 5, 1]]),
  mode('phrygian dominant', 'Phrygian dominant', [0, 1, 4, 5, 7, 8, 10], [1, 4], [72, 108],
    [[1, 2, 1, 7], [1, 1, 2, 1], [1, 4, 2, 1], [1, 7, 2, 1]], [[4, 2, 1, 1], [2, 7, 1, 1], [7, 4, 2, 1]]),
  mode('double harmonic', 'Double harmonic', [0, 1, 4, 5, 7, 8, 11], [1, 8, 11], [70, 104],
    [[1, 2, 1, 1], [1, 4, 2, 1], [1, 3, 4, 1], [1, 1, 4, 2]], [[4, 2, 1, 1], [2, 4, 3, 1], [3, 2, 1, 2]]),
  mode('lydian dominant', 'Lydian dominant', [0, 2, 4, 6, 7, 9, 10], [6, 10], [80, 112],
    [[1, 2, 1, 5], [1, 5, 2, 1], [1, 1, 2, 2], [6, 2, 1, 1]], [[5, 2, 6, 1], [2, 6, 5, 1], [6, 5, 2, 1]], { open: 0.4 }),
  // Six equal steps. Nothing in it sounds more like home than anything else.
  mode('whole tone', 'Whole tone', [0, 2, 4, 6, 8, 10], [], [62, 92],
    [[1, 2, 1, 6], [1, 1, 2, 2], [1, 3, 2, 1], [1, 6, 5, 6]], [[2, 3, 2, 1], [5, 6, 1, 1], [4, 3, 2, 1]], { open: 0, share: 1 }),
  // Five notes, with wide gaps.
  mode('hirajoshi', 'Hirajoshi', [0, 2, 3, 7, 8], [2, 8], [66, 96],
    [[1, 5, 1, 4], [1, 1, 5, 1], [1, 5, 4, 1], [1, 3, 5, 1]], [[5, 1, 4, 1], [5, 5, 1, 4], [4, 5, 3, 1]]),
  mode('insen', 'Insen', [0, 1, 5, 7, 10], [1], [62, 92],
    [[1, 5, 1, 1], [1, 3, 1, 5], [1, 1, 2, 1], [1, 5, 3, 1]], [[5, 1, 3, 1], [2, 5, 1, 1], [3, 5, 1, 1]]),
  mode('suspended', 'Suspended pentatonic', [0, 2, 5, 7, 10], [2, 5], [76, 112],
    [[1, 5, 1, 4], [1, 3, 5, 1], [1, 1, 5, 5], [1, 4, 5, 1]], [[5, 3, 1, 1], [4, 5, 1, 1], [3, 5, 4, 1]], { open: 0.4 }),
  mode('anchihoye', 'Anchihoye', [0, 1, 5, 6, 9], [1, 6], [72, 100],
    [[1, 1, 4, 1], [1, 3, 4, 1], [1, 3, 1, 4]], [[3, 4, 1, 1], [4, 3, 1, 1], [3, 1, 4, 1]], { open: 0, share: 1 }),
];

/** Scales with notes between the keys of a piano. The numbers are the nearest keys. */
const MICROTONAL: Mood[] = [
  mode('rast', 'Rast', [0, 2, 4, 5, 7, 9, 11], [4, 11], [72, 104],
    [[1, 4, 5, 1], [1, 1, 4, 1], [1, 5, 4, 1], [1, 2, 4, 1]], [[4, 5, 1, 1], [5, 4, 1, 1], [2, 4, 5, 1]], { tuning: 'rast', open: 1 }),
  mode('bayati', 'Bayati', [0, 2, 3, 5, 7, 8, 10], [2], [70, 104],
    [[1, 4, 7, 1], [1, 1, 7, 1], [1, 6, 7, 1], [1, 4, 1, 7]], [[4, 3, 7, 1], [3, 7, 1, 1], [6, 7, 4, 1]], { tuning: 'bayati', open: 1 }),
  mode('slendro', 'Slendro', [0, 2, 5, 7, 10], [2, 10], [66, 104],
    [[1, 5, 1, 4], [1, 3, 5, 1], [1, 1, 5, 5], [1, 4, 5, 1]], [[5, 3, 1, 1], [4, 5, 1, 1], [3, 5, 4, 1]], { tuning: 'slendro', open: 0.7 }),
  mode('pelog', 'Pelog', [0, 1, 3, 7, 8], [1, 8], [62, 96],
    [[1, 5, 1, 1], [1, 3, 5, 1], [1, 5, 3, 1]], [[5, 3, 1, 1], [3, 5, 1, 1], [5, 1, 3, 1]], { tuning: 'pelog', open: 0.7 }),
  // The eighth to the fourteenth tone of the row that any string has. Only two chords are in tune, so it stays on them.
  mode('overtone', 'Overtone scale', [0, 2, 4, 6, 7, 8, 10], [6, 8, 10], [66, 100],
    [[1, 5, 1, 5], [1, 1, 5, 1], [1, 1, 1, 5]], [[5, 1, 5, 1], [5, 5, 1, 1]], { tuning: 'overtone', open: 0.5 }),
  mode('blue dorian', 'Blue Dorian', [0, 2, 3, 5, 7, 9, 10], [3, 10], [70, 100],
    [[1, 4, 1, 1], [1, 3, 4, 1], [1, 1, 4, 3], [1, 5, 4, 1]], [[3, 4, 1, 1], [4, 5, 1, 1], [5, 3, 4, 1]], { tuning: 'septimal', open: 0.4 }),
  mode('seven steps', 'Seven equal steps', [0, 2, 3, 5, 7, 9, 10], [3, 9], [70, 108],
    [[1, 4, 5, 1], [1, 6, 4, 5], [1, 3, 6, 2], [1, 7, 4, 1]], [[4, 5, 1, 1], [6, 3, 4, 1], [2, 5, 6, 1]], { tuning: 'seven', open: 0.4 }),
  mode('todi', 'Todi', [0, 1, 3, 6, 7, 8, 11], [1, 6, 11], [58, 92],
    [[1, 1, 1, 6], [1, 6, 1, 1]], [[6, 1, 6, 1], [6, 6, 1, 1]], { tuning: 'just', open: 0.7 }),
];

export const MOODS: Mood[] = [...FAMILIAR, ...MODAL, ...MICROTONAL];
