// Drums without a kick: timpani for slow songs, and the small rhythm box of an organ for sequences.
// Written out like the grooves in grooves.ts, one character for each sixteenth.

import { barOf, type Meter, type MeterId } from '../../song/meter';
import type { Pattern } from '../../song/types';
import { CYMBAL, HAT, RIM, SHAKER, TOM_H, TOM_L, TOM_M, put } from '../compose';
import type { Dice } from './dice';
import { bar, fitEnd } from './drums';
import type { Section } from './plan';
import { BARS, T_DRUMS } from './tracks';

/** What one drum plays from a level on, until another line of the same track takes over at a higher one. */
interface Line {
  from: 1 | 2 | 3;
  /** Which of the drum tracks. */
  track: number;
  sound: number;
  /** For most bars, and for every second one. */
  bars: [string, string];
  level?: number;
}

export interface Beat {
  name: string;
  lines: Line[];
}

export type Beats = Record<MeterId, Beat[]>;

const NOTHING = '................';

/** The first track has the big drums, the second the cymbals. */
export const TIMPANI: Beats = {
  '4/4': [
    {
      name: 'Procession',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X...............', NOTHING] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x.......', 'X.......x...o.o.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...o...X...o...', 'X...o...X.o.oxxX'] },
      ],
    },
    {
      name: 'Three strokes',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['x.....x.........', NOTHING] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.....x.x.......', 'x.........o.o.x.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X.....x.X.....x.', 'X.....x.X.oox.xX'] },
      ],
    },
    {
      name: 'Far away',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: [NOTHING, '............o.x.'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X...............', '........o...o.x.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X..x..x.........', 'X..x..x.....oxxX'] },
        { from: 3, track: 1, sound: CYMBAL, bars: ['........o.......', NOTHING], level: 0.6 },
      ],
    },
    {
      name: 'Two drums',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X...............', '........o.......'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.........x.....', 'X.........x.....'] },
        { from: 2, track: 2, sound: TOM_M, bars: ['......o.......o.', '......o.....o.o.'], level: 0.8 },
        { from: 3, track: 0, sound: TOM_L, bars: ['X..x....X.x.....', 'X..x....X.x...x.'] },
      ],
    },
  ],
  '3/4': [
    {
      name: 'Three slow strokes',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X...........', '............'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x...', 'X...o...x...'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...o...x...', 'X.o.x...xoxX'] },
      ],
    },
    {
      name: 'Swinging',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['x.......x...', '............'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x...', 'x.....o.x...'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...x...X.x.', 'X...x...X.xx'] },
      ],
    },
  ],
  '6/8': [
    {
      name: 'Rowing',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X...........', '......o.....'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.....x.....', 'X.....x...o.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...o.X...o.', 'X...o.X.oxxX'] },
      ],
    },
    {
      name: 'Far shore',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['............', '......o.o.x.'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X...........', '......o.o.x.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...x.......', 'X...x...oxxX'] },
        { from: 3, track: 1, sound: CYMBAL, bars: ['......o.....', '............'], level: 0.6 },
      ],
    },
  ],
  '5/4': [
    {
      name: 'Five strokes',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X...................', '....................'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X...........x.......', 'X...........x...o...'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X.....x.....X...o...', 'X.....x.....X.o.oxxX'] },
      ],
    },
    {
      name: 'Long march',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['x.......x...........', '....................'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x...x.......', 'X...........x.o.o...'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...o...X...x...x...', 'X...o...X...x.o.oxxX'] },
      ],
    },
  ],
  '7/8': [
    {
      name: 'Uneven steps',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X.............', '..............'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x.....', 'X...o...x.....'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...x...X..x..', 'X...x...X.oxxX'] },
      ],
    },
    {
      name: 'Leaning',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['........x.....', 'X.............'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x.o...', 'X.......x...o.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...o...X.o.o.', 'X...o...X.xoxX'] },
      ],
    },
  ],
  '9/8': [
    {
      name: 'Nine strokes',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['X.................', '..................'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X.......x...x.....', 'X...........x...o.'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...o...X...X..x..', 'X...o...X...X.oxxX'] },
      ],
    },
    {
      name: 'Slow circle',
      lines: [
        { from: 1, track: 0, sound: TOM_L, bars: ['x...........x.....', '..................'] },
        { from: 2, track: 0, sound: TOM_L, bars: ['X...x.......x.....', 'X...........x..o..'] },
        { from: 3, track: 0, sound: TOM_L, bars: ['X...x...x...X..x..', 'X...x...x...X..xxX'] },
      ],
    },
  ],
};

/** The first track has the rim, the second the hats, the third whatever shakes. */
export const BOX: Beats = {
  '4/4': [
    {
      // Three strokes and two: the pattern that such boxes called rumba or beguine.
      name: 'Three and two',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['..o...o...o...o.', '..o...o...o...o.'] },
        { from: 2, track: 0, sound: RIM, bars: ['x..x..x...x.x...', 'x..x..x...x.x...'], level: 0.42 },
        { from: 3, track: 2, sound: SHAKER, bars: ['x.goo.gox.goo.go', 'x.goo.gox.goo.go'], level: 0.7 },
      ],
    },
    {
      name: 'Shuttle',
      lines: [
        { from: 1, track: 2, sound: SHAKER, bars: ['o.g.o.g.o.g.o.g.', 'o.g.o.g.o.g.o.gg'], level: 0.8 },
        { from: 2, track: 0, sound: RIM, bars: ['....x.......x...', '....x.......x..o'], level: 0.42 },
        { from: 3, track: 1, sound: HAT, bars: ['x.o.x.o.x.o.x.O.', 'x.o.x.o.x.o.x.O.'], level: 0.8 },
      ],
    },
    {
      name: 'Little steps',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['x.o.x.o.x.o.x.o.', 'x.o.x.o.x.o.x.oo'], level: 0.7 },
        { from: 2, track: 0, sound: RIM, bars: ['..x..x....x..x..', '..x..x....x..x..'], level: 0.4 },
        { from: 3, track: 2, sound: TOM_H, bars: ['......o.......o.', '......o...o.o.o.'], level: 0.75 },
      ],
    },
    {
      name: 'Pebbles',
      lines: [
        { from: 1, track: 0, sound: RIM, bars: ['x.....x.........', 'x.....x...o.....'], level: 0.38 },
        { from: 2, track: 1, sound: HAT, bars: ['..x...x...x...x.', '..x...x...x.o.x.'], level: 0.8 },
        { from: 2, track: 2, sound: TOM_M, bars: ['...o......o.....', '...o......o..o..'], level: 0.75 },
        { from: 3, track: 1, sound: HAT, bars: ['g.xgg.xgg.xgg.O.', 'g.xgg.xgg.xgg.O.'], level: 0.8 },
      ],
    },
  ],
  '3/4': [
    {
      name: 'Little waltz',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['..o...o...o.', '..o...o...o.'] },
        { from: 2, track: 0, sound: RIM, bars: ['x...x...x...', 'x...x...x..o'], level: 0.42 },
        { from: 3, track: 2, sound: SHAKER, bars: ['x.gox.gox.go', 'x.gox.gox.go'], level: 0.7 },
      ],
    },
    {
      name: 'Cross threes',
      lines: [
        { from: 1, track: 2, sound: SHAKER, bars: ['o.g.o.g.o.g.', 'o.g.o.g.o.g.'], level: 0.8 },
        { from: 2, track: 0, sound: RIM, bars: ['x.....x.....', 'x.....x...o.'], level: 0.42 },
        { from: 3, track: 1, sound: HAT, bars: ['x.o.x.o.x.O.', 'x.o.x.o.x.O.'], level: 0.8 },
      ],
    },
  ],
  '6/8': [
    {
      name: 'Small bell',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['x.o.o.x.o.o.', 'x.o.o.x.o.o.'], level: 0.7 },
        { from: 2, track: 0, sound: RIM, bars: ['x.x.xx.x.x.x', 'x.x.xx.x.x.x'], level: 0.36 },
        { from: 3, track: 2, sound: SHAKER, bars: ['o.goo.o.goo.', 'o.goo.o.goo.'], level: 0.7 },
      ],
    },
    {
      name: 'Six pebbles',
      lines: [
        { from: 1, track: 0, sound: RIM, bars: ['x.......x...', 'x.......x.o.'], level: 0.38 },
        { from: 2, track: 1, sound: HAT, bars: ['..x.x...x.x.', '..x.x...x.x.'], level: 0.8 },
        { from: 3, track: 2, sound: TOM_M, bars: ['....o.....o.', '....o...o.o.'], level: 0.75 },
      ],
    },
  ],
  '5/4': [
    {
      name: 'Five steps',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['..o...o...o...o...o.', '..o...o...o...o...o.'] },
        { from: 2, track: 0, sound: RIM, bars: ['x..x..x.....x...x...', 'x..x..x.....x...x...'], level: 0.42 },
        { from: 3, track: 2, sound: SHAKER, bars: ['x.gox.gox.gox.gox.go', 'x.gox.gox.gox.gox.go'], level: 0.7 },
      ],
    },
    {
      name: 'Slow five',
      lines: [
        { from: 1, track: 2, sound: SHAKER, bars: ['o.g.o.g.o.g.o.g.o.g.', 'o.g.o.g.o.g.o.g.o.g.'], level: 0.8 },
        { from: 2, track: 0, sound: RIM, bars: ['........x.......x...', '........x.......x..o'], level: 0.42 },
        { from: 3, track: 1, sound: HAT, bars: ['x.o.x.o.x.o.x.o.x.O.', 'x.o.x.o.x.o.x.o.x.O.'], level: 0.8 },
      ],
    },
  ],
  '7/8': [
    {
      name: 'Seven steps',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['..o...o...o.o.', '..o...o...o.o.'] },
        { from: 2, track: 0, sound: RIM, bars: ['x...x...x..x..', 'x...x...x..x..'], level: 0.42 },
        { from: 3, track: 2, sound: SHAKER, bars: ['x.gox.gox.goxg', 'x.gox.gox.goxg'], level: 0.7 },
      ],
    },
    {
      name: 'Crooked',
      lines: [
        { from: 1, track: 2, sound: SHAKER, bars: ['o.g.o.g.o.g.g.', 'o.g.o.g.o.g.g.'], level: 0.8 },
        { from: 2, track: 0, sound: RIM, bars: ['....x......x..', '....x......x.o'], level: 0.42 },
        { from: 3, track: 1, sound: HAT, bars: ['x.o.x.o.x.o.O.', 'x.o.x.o.x.o.O.'], level: 0.8 },
      ],
    },
  ],
  '9/8': [
    {
      name: 'Nine pebbles',
      lines: [
        { from: 1, track: 1, sound: HAT, bars: ['..o...o...o...o.o.', '..o...o...o...o.o.'] },
        { from: 2, track: 0, sound: RIM, bars: ['x...x...x...x..x..', 'x...x...x...x..x..'], level: 0.42 },
        { from: 3, track: 2, sound: SHAKER, bars: ['x.gox.gox.gox.goxg', 'x.gox.gox.gox.goxg'], level: 0.7 },
      ],
    },
    {
      name: 'Crooked nine',
      lines: [
        { from: 1, track: 2, sound: SHAKER, bars: ['o.g.o.g.o.g.o.g.g.', 'o.g.o.g.o.g.o.g.g.'], level: 0.8 },
        { from: 2, track: 0, sound: RIM, bars: ['....x.......x.....', '....x.......x...o.'], level: 0.42 },
        { from: 3, track: 1, sound: HAT, bars: ['x.o.x.o.x.o.x.o.O.', 'x.o.x.o.x.o.x.o.O.'], level: 0.8 },
      ],
    },
  ],
};

/** A roll that grows into the next part. In a shorter bar, only the end of it is played. */
const ROLLS = ['g.g.g.g.ggggoooo', '........g.g.ogox', '....g.g.g.ggooxx'];

export const chooseBeat = (beats: Beats, meter: Meter, dice: Dice): Beat => dice.pick(beats[meter.id]);

export function percussion(p: Pattern, section: Section, next: Section | undefined, { lines }: Beat, meter: Meter, kit: number, dice: Dice) {
  const length = barOf(meter);
  const level = section.drums ?? 0;
  if (section.hit && level > 1) put(p, 0, T_DRUMS + 1, CYMBAL, kit, level === 3 ? 0x4c : 0x3a);
  if (!level) return;
  const ending = section.chords === 'ending';
  const force = [0, 0.7, 0.85, 1][level];
  const playing = lines.filter((l) => l.from <= level && !lines.some((o) => o.track === l.track && o.from > l.from && o.from <= level));
  const rising = (next?.drums ?? 0) > level;
  for (let b = section.late?.includes('drums') ? 4 : 0; b < (ending ? BARS - 2 : BARS); b++) {
    for (const { track, sound, bars, level: own = 1 } of playing) {
      const grid = bars[b % 2];
      // The cymbal that starts the part keeps its place.
      bar(p, b * length, T_DRUMS + track, b === 0 && track === 1 && section.hit ? `.${grid.slice(1)}` : grid, sound, kit, force * own);
    }
  }
  if (!rising || ending) return;
  const drum = playing[0];
  if (drum.sound === TOM_L) bar(p, p.rows - length, T_DRUMS + drum.track, fitEnd(dice.pick(ROLLS), length), TOM_L, kit, 0.9);
}
