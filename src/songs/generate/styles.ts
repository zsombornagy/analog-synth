// The kinds of songs: which parts there are, how fast, in what order they come in, and who plays them.
// The default is a band with a drummer. The others have no kick, or no drums at all.

import type { Mood } from './harmony';
import type { ArpStyle, BassStyle } from './parts';
import { BOX, TIMPANI, type Beat } from './percussion';
import type { Section } from './plan';
import type { Role } from './sounds';
import type { Twist } from './twists';

export type StyleId = 'band' | 'brass' | 'sequences' | 'strings' | 'drift';

export interface Style {
  id: StyleId;
  name: string;
  about: string;
  /** How often it comes up, compared with the others. */
  share: number;
  /** The moods it goes with. All of them if left out. */
  moods?: Mood['name'][];
  /** The slowest and the fastest tempo, in place of the mood's own. */
  bpm?: [number, number];
  forms: Section[][];
  /** Names for the tracks of the drums. Without any, there are no drums. */
  drumTracks: string[];
  /** What the drums play, if they are not a kit with a kick. */
  beats?: Beat[];
  basses: BassStyle[];
  arps?: Pick<ArpStyle, 'rates' | 'grid'>[];
  /** What the bells do where they have a part: a few notes far apart, or a second sequence against the arpeggio. */
  bells?: 'sequence';
  /** Who joins the lead where it is doubled: the same tune an octave up, or a second voice under it. */
  second?: 'voice';
  /** The presets that may play a role, from `SOUNDS`. Any that is not a guest if left out. */
  players?: Partial<Record<Role, string[]>>;
  /** The surprises that make no sense here. */
  without?: Twist[];
  /** How long the hall rings, in seconds. */
  hall?: [number, number];
}

/** Ways through a song for a band. Each has a quiet place in it, so that the loud ones mean something. */
const BAND_FORMS: Section[][] = [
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
  // The theme at once, and the machines alone in the middle.
  [
    { name: 'Theme', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', drone: true, hit: true },
    { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', keys: 'answer' },
    { name: 'Machines', chords: 'main', bass: 2, arp: 2, drums: 2, bells: true, air: true, hit: true },
    { name: 'Still', chords: 'other', pad: 1, keys: 'melody', arp: 1, drone: true, air: true, late: ['arp'] },
    { name: 'Theme again', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', keys: 'answer', drone: true, hit: true },
    { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', drone: true, hit: true },
    { name: 'Open II', chords: 'other', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', keys: 'answer', hit: true },
    { name: 'Afterwards', chords: 'ending', pad: 1, bass: 1, drums: 1, keys: 'melody', drone: true, hit: true },
  ],
  // No drums for almost half of the song.
  [
    { name: 'Alone', chords: 'main', pad: 1, keys: 'hint', drone: true, air: true, bells: true },
    { name: 'Theme', chords: 'main', pad: 2, bass: 1, arp: 1, lead: 'melody', drone: true },
    { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 1, lead: 'melody', keys: 'answer', late: ['drums'] },
    { name: 'Moving', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, bells: true, drone: true, hit: true },
    { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', keys: 'answer', drone: true, hit: true },
    { name: 'Open II', chords: 'other', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', hit: true },
    { name: 'Afterwards', chords: 'ending', pad: 1, arp: 1, keys: 'melody', drone: true, hit: true },
  ],
  // It opens up early, falls apart, and has to find its way back.
  [
    { name: 'Running', chords: 'main', arp: 1, bass: 1, drums: 1, air: true, hit: true, late: ['drums'] },
    { name: 'Theme', chords: 'main', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', drone: true, hit: true },
    { name: 'Open', chords: 'other', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'melody', hit: true },
    { name: 'Gone', chords: 'main', bells: true, drone: true, air: true },
    { name: 'Still', chords: 'main', pad: 1, keys: 'melody', bass: 1, drone: true, late: ['bass'] },
    { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', keys: 'answer', hit: true },
    { name: 'Open II', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'double', keys: 'answer', drone: true, hit: true },
    { name: 'Afterwards', chords: 'ending', pad: 1, bass: 1, keys: 'melody', drone: true, hit: true },
  ],
];

const NO_KIT: Twist[] = ['late drums', 'two grooves'];
const every = (rates: ArpStyle['rates'], grid?: string) => ({ rates, grid });

export const STYLES: Style[] = [
  {
    id: 'band',
    name: 'Band',
    about: 'Drums with a kick, bass and a tune',
    share: 5,
    forms: BAND_FORMS,
    drumTracks: ['Kick', 'Snare', 'Hats', 'Percussion'],
    basses: ['long', 'with the kick', 'with the kick', 'octaves', 'walking', 'off the beat', 'three three two', 'steady'],
  },
  {
    id: 'brass',
    name: 'Slow brass',
    about: 'Broad brass tunes over strings, with timpani and no kick',
    share: 4,
    moods: ['dusk', 'home', 'sky', 'night', 'road'],
    bpm: [60, 74],
    forms: [
      [
        { name: 'Alone', chords: 'main', pad: 1, drone: true, air: true, bells: true, keys: 'hint' },
        { name: 'Theme', chords: 'main', pad: 2, bass: 1, drums: 1, lead: 'melody', drone: true },
        { name: 'Other side', chords: 'other', pad: 2, bass: 2, arp: 1, drums: 2, lead: 'melody', keys: 'answer', hit: true },
        { name: 'Still', chords: 'main', pad: 1, arp: 1, keys: 'melody', drone: true, bells: true, drums: 1, late: ['drums'] },
        { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 2, drums: 3, lead: 'double', drone: true, hit: true },
        { name: 'Afterwards', chords: 'ending', pad: 1, bass: 1, keys: 'melody', drone: true, drums: 1 },
      ],
      [
        { name: 'Horizon', chords: 'main', pad: 1, bass: 1, drums: 1, bells: true, drone: true, air: true, late: ['bass'] },
        { name: 'Theme', chords: 'main', pad: 2, bass: 2, arp: 1, lead: 'melody', drone: true },
        { name: 'Theme again', chords: 'other', pad: 2, bass: 2, arp: 2, drums: 2, lead: 'melody', keys: 'answer', hit: true },
        { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 2, drums: 3, lead: 'double', drone: true, hit: true },
        { name: 'Still', chords: 'other', pad: 1, keys: 'melody', air: true },
        { name: 'Afterwards', chords: 'ending', pad: 2, bass: 1, drums: 1, lead: 'melody', drone: true, hit: true },
      ],
    ],
    drumTracks: ['Timpani', 'Cymbals', 'Second drum'],
    beats: TIMPANI,
    basses: ['long', 'root and fifth', 'walking'],
    arps: [every([4, 2, 2]), every([2, 2, 2]), every([4, 4, 2]), every([3, 3, 3])],
    players: {
      pad: ['Haven Pad', 'Melancholy Strings', 'Cinema Strings', 'Silver Strings', 'Slow Avalanche', 'Dust Choir'],
      bass: ['Earth Sub', 'Reverie Bass', 'Bedrock Bass'],
      arp: ['Dream Pluck', 'Tin Bells', 'Horizon Arp'],
      lead: ['Rain City Brass', 'Heirloom Horns', 'Slow Motion', 'Neon Brass', 'Double Wide', 'Sunset Lead'],
      kit: ['Far Timpani', 'Cellar Timpani'],
    },
    without: NO_KIT,
    hall: [5.5, 9],
  },
  {
    id: 'sequences',
    name: 'Sequences',
    about: 'Repeating patterns that interlock, with a small rhythm box and no kick',
    share: 4,
    moods: ['dusk', 'road', 'chase', 'sky'],
    bpm: [102, 122],
    forms: [
      [
        { name: 'First', chords: 'main', arp: 1, drone: true, air: true },
        { name: 'Second', chords: 'main', arp: 2, bass: 1, pad: 1, bells: true, drone: true },
        { name: 'Theme', chords: 'main', arp: 2, bass: 2, pad: 2, drums: 1, lead: 'melody', drone: true },
        { name: 'Other side', chords: 'other', arp: 2, bass: 2, pad: 2, drums: 2, lead: 'melody', keys: 'answer', hit: true },
        { name: 'Machines', chords: 'main', arp: 3, bass: 3, drums: 2, bells: true, air: true },
        { name: 'Still', chords: 'other', pad: 2, keys: 'melody', arp: 1, late: ['arp'] },
        { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'melody', bells: true, drone: true, hit: true },
        { name: 'Open II', chords: 'other', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'melody', keys: 'answer', bells: true },
        { name: 'Afterwards', chords: 'ending', pad: 1, arp: 1, bass: 1, keys: 'melody', drone: true },
      ],
      [
        { name: 'Clouds', chords: 'main', pad: 1, drone: true, air: true, arp: 1, late: ['arp'] },
        { name: 'Moving', chords: 'main', pad: 1, arp: 2, bass: 2, drums: 1, drone: true, late: ['drums'] },
        { name: 'Theme', chords: 'main', pad: 2, arp: 2, bass: 2, drums: 2, lead: 'melody', drone: true },
        { name: 'Machines', chords: 'other', arp: 2, bass: 2, drums: 2, bells: true, pad: 1 },
        { name: 'Other side', chords: 'other', pad: 2, arp: 2, bass: 2, drums: 2, lead: 'melody', keys: 'answer' },
        { name: 'Gone', chords: 'main', pad: 2, bells: true, drone: true, air: true },
        { name: 'Open', chords: 'main', pad: 3, bass: 3, arp: 3, drums: 3, lead: 'melody', bells: true, drone: true, hit: true },
        { name: 'Afterwards', chords: 'ending', pad: 2, arp: 1, bass: 1, keys: 'melody', drums: 1, drone: true },
      ],
    ],
    drumTracks: ['Rim', 'Hats', 'Percussion'],
    beats: BOX,
    basses: ['sequence', 'sequence', 'steady', 'octaves', 'three three two'],
    arps: [every([2, 1, 1]), every([1, 1, 1]), every([2, 2, 1]), every([1, 1, 1], 'x.xx.xx.'), every([3, 3, 1])],
    bells: 'sequence',
    players: {
      pad: ['Melancholy Strings', 'Silver Strings', 'Horizon Glow', 'Night Pad', 'Cinema Strings'],
      bass: ['Raider Pulse', 'Reverie Bass', 'Rubber Bass', 'Bedrock Bass'],
      arp: ['Clockwork', 'Horizon Arp', 'Copper Pluck', 'Island Sequence', 'Jungle Pluck'],
      lead: ['Sunset Lead', 'Fjord Lead', 'Sync Signal', 'Low Reed', 'Rust Reed'],
      bells: ['Tin Bells', 'Solar Keys', 'Dream Pluck'],
      kit: ['Rhythm 78', 'Small Box', 'Dry Leaves'],
    },
    without: NO_KIT,
  },
  {
    id: 'strings',
    name: 'Strings and voices',
    about: 'Plucked strings and layered voices, without drums',
    share: 4,
    moods: ['home', 'sky', 'road', 'dusk'],
    bpm: [74, 92],
    forms: [
      [
        { name: 'Plucked', chords: 'main', arp: 1, bass: 1, drone: true, late: ['bass'] },
        { name: 'Verse', chords: 'main', arp: 2, bass: 1, pad: 1, lead: 'melody', drone: true },
        { name: 'Other side', chords: 'other', arp: 2, bass: 2, pad: 2, lead: 'melody', keys: 'answer' },
        { name: 'Voices', chords: 'main', arp: 2, bass: 2, pad: 2, lead: 'double', drone: true },
        { name: 'Still', chords: 'other', pad: 1, keys: 'melody', bells: true, air: true },
        { name: 'Open', chords: 'main', arp: 3, bass: 3, pad: 3, lead: 'double', keys: 'answer', drone: true },
        { name: 'Afterwards', chords: 'ending', arp: 1, bass: 1, pad: 1, keys: 'melody', drone: true },
      ],
      [
        { name: 'Voices alone', chords: 'main', pad: 1, bells: true, drone: true, air: true },
        { name: 'Plucked', chords: 'main', arp: 2, bass: 1, pad: 1, keys: 'hint', drone: true },
        { name: 'Verse', chords: 'main', arp: 2, bass: 2, pad: 2, lead: 'melody', drone: true },
        { name: 'Other side', chords: 'other', arp: 2, bass: 2, pad: 2, lead: 'double', keys: 'answer' },
        { name: 'Still', chords: 'main', arp: 1, keys: 'melody', drone: true, bells: true },
        { name: 'Open', chords: 'other', arp: 3, bass: 3, pad: 3, lead: 'double' },
        { name: 'Open II', chords: 'main', arp: 3, bass: 3, pad: 3, lead: 'double', keys: 'answer', drone: true },
        { name: 'Afterwards', chords: 'ending', arp: 1, bass: 1, pad: 1, lead: 'melody', drone: true },
      ],
    ],
    drumTracks: [],
    basses: ['long', 'root and fifth', 'walking', 'dotted'],
    arps: [every([2, 2, 2]), every([1, 1, 1], 'x..x..x.'), every([1, 1, 1], 'x.xx.x..'), every([4, 2, 2]), every([1, 1, 1], '..x...x.')],
    second: 'voice',
    players: {
      pad: ['Silver Strings', 'Melancholy Strings', 'Horizon Glow', 'Night Pad', 'Haven Pad'],
      bass: ['Earth Sub', 'Reverie Bass'],
      arp: ['Dream Pluck', 'Copper Pluck', 'Stadium Pluck'],
      // None that plays an octave lower: the second voice would be above it.
      lead: ['Dust Choir', 'Cinema Strings', 'Far Strings'],
      keys: ['Felt Piano', 'Solar Keys', 'Hearth Keys'],
      bells: ['Far Choir', 'Bowed Metal', 'Far Strings'],
    },
    without: NO_KIT,
    hall: [5, 8],
  },
  {
    id: 'drift',
    name: 'No beat',
    about: 'Slow pads, a few notes and a quiet tune, without drums',
    share: 3,
    bpm: [58, 70],
    forms: [
      [
        { name: 'Drift', chords: 'main', pad: 1, drone: true, air: true, bells: true },
        { name: 'Tide', chords: 'main', pad: 2, bass: 1, arp: 1, drone: true, keys: 'hint', late: ['arp'] },
        { name: 'Theme', chords: 'other', pad: 2, bass: 2, arp: 1, lead: 'melody', keys: 'answer' },
        { name: 'Still', chords: 'main', pad: 1, keys: 'melody', drone: true, air: true },
        { name: 'Open', chords: 'main', pad: 3, bass: 2, arp: 2, lead: 'melody', keys: 'answer', drone: true },
        { name: 'Afterwards', chords: 'ending', pad: 1, bass: 1, keys: 'melody', drone: true },
      ],
      [
        { name: 'Alone', chords: 'main', pad: 1, keys: 'hint', drone: true, air: true },
        { name: 'Theme', chords: 'main', pad: 2, bass: 1, lead: 'melody', drone: true },
        { name: 'Drift', chords: 'other', pad: 2, bass: 2, arp: 1, bells: true, air: true },
        { name: 'Open', chords: 'main', pad: 3, bass: 2, arp: 2, lead: 'melody', keys: 'answer', drone: true },
        { name: 'Afterwards', chords: 'ending', pad: 1, arp: 1, bass: 1, keys: 'melody', drone: true },
      ],
    ],
    drumTracks: [],
    basses: ['long', 'root and fifth', 'dotted'],
    arps: [every([4, 4, 4]), every([4, 2, 2]), every([6, 3, 3]), every([1, 1, 1], '....x..x'), every([1, 1, 1], 'x.....x.')],
    players: {
      pad: ['Haven Pad', 'Slow Avalanche', 'Dust Choir', 'Night Pad', 'Cinema Strings', 'Horizon Glow'],
      bass: ['Earth Sub', 'Reverie Bass'],
      arp: ['Dream Pluck', 'Tin Bells', 'Stadium Pluck'],
      lead: ['Low Reed', 'Rust Reed', 'Heirloom Horns', 'Far Strings'],
    },
    without: [...NO_KIT, 'stop', 'stutter'],
    hall: [6.5, 11],
  },
];

export const styleOf = (id: StyleId) => STYLES.find((s) => s.id === id)!;
export const hasKick = (style: Style) => style.drumTracks.length > 0 && !style.beats;
