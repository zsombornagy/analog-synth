// The drummer. Grooves and fills are written out by hand, one character for each sixteenth, and chance only
// chooses between them and varies the details, as a player would. To add one, copy a line and change it.

import { emptyCell, type Pattern } from '../../song/types';
import { CLAP, CYMBAL, HAT, KICK, OPEN_HAT, RIM, SHAKER, SNARE, TOM_H, TOM_L, TOM_M, put } from '../compose';
import type { Dice } from './dice';
import type { Level, Section } from './plan';
import { BAR, ROWS, T_HATS, T_KICK, T_PERC, T_SNARE } from './tracks';

/** How hard each character is played. A dot is a rest. */
const FORCE: Record<string, number> = { X: 0x78, x: 0x62, o: 0x46, g: 0x26 };

interface Groove {
  name: string;
  //        1 e & a 2 e & a 3 e & a 4 e & a
  /** The kick for most bars, and for every second one. */
  kick: [string, string];
  snare: string;
  /** Soft snare notes between the loud ones, for when the band is up. */
  ghosts: string;
  /** What plays the backbeat. */
  back: number;
  hats: string;
  /** Hats once the song opens up. A capital O is an open one. */
  wide: string;
  perc: string;
  percSound: number;
  /** The slowest tempo it works at, if it drags below that. */
  from?: number;
}

const GROOVES: Groove[] = [
  {
    name: 'Half time',
    kick: ['X.........x.....', 'X.....o...x.....'],
    snare: '........X.......',
    ghosts: '.......g.....g..',
    back: SNARE,
    hats: 'x.o.x.o.x.o.x.o.',
    wide: 'xgogxgogxgogxgO.',
    perc: '....o.......o...',
    percSound: SHAKER,
  },
  {
    name: 'Slow backbeat',
    kick: ['X.....x...X.....', 'X.....x...X..o..'],
    snare: '....X.......X...',
    ghosts: '.......g.g......',
    back: SNARE,
    hats: 'x.o.x.o.x.o.x.o.',
    wide: 'x.o.x.o.x.o.x.O.',
    perc: '..o...o...o...o.',
    percSound: SHAKER,
  },
  {
    name: 'Heartbeat',
    kick: ['X..o............', 'X..o......x.....'],
    snare: '........x.......',
    ghosts: '..............g.',
    back: SNARE,
    hats: '....o.......o...',
    wide: 'o.g.x.g.o.g.x.g.',
    perc: '..o...o...o...o.',
    percSound: SHAKER,
  },
  {
    name: 'Night drive',
    kick: ['X...x...X...x...', 'X...x...X...x..o'],
    snare: '....x.......x...',
    ghosts: '...............g',
    back: CLAP,
    hats: '..x...x...x...x.',
    wide: 'g.O.g.O.g.O.g.O.',
    perc: 'o.goo.goo.goo.go',
    percSound: SHAKER,
    from: 86,
  },
  {
    name: 'Broken',
    kick: ['X..x......X.....', 'X..x......x..x..'],
    snare: '....X.......X...',
    ghosts: '.......g.g.....g',
    back: SNARE,
    hats: 'x.o.x.o.x.o.x.o.',
    wide: 'xgogxgogxgogxgog',
    perc: '......o.......o.',
    percSound: RIM,
  },
  {
    name: 'Dusty road',
    kick: ['X......x..x.....', 'X.o....x..x.....'],
    snare: '....X.......X...',
    ghosts: '......g..g......',
    back: SNARE,
    hats: 'x.o.x.o.x.o.x.o.',
    wide: 'x.ogx.ogx.ogx.O.',
    perc: '..........o.....',
    percSound: RIM,
  },
  {
    name: 'Tom walk',
    kick: ['X.....x.x.......', 'X.....x.x.....o.'],
    snare: '............X...',
    ghosts: '....g.....g.....',
    back: SNARE,
    hats: '....o.......o...',
    wide: '..o...o...o...o.',
    perc: '...o..o....o..o.',
    percSound: TOM_L,
  },
  {
    name: 'Cross stick',
    kick: ['X.......o.x.....', 'X......o..x.....'],
    snare: '....x.......x...',
    ghosts: '..............g.',
    back: RIM,
    hats: 'o.g.o.g.o.g.o.g.',
    wide: 'x.ogx.ogx.ogx.O.',
    perc: 'g.o.g.o.g.o.g.o.',
    percSound: SHAKER,
  },
  {
    // Three, three and two: the rhythm under a lot of Latin and dance music.
    name: 'Three three two',
    kick: ['X..x..x.X..x..x.', 'X..x..x.X..x..o.'],
    snare: '....X.......X...',
    ghosts: '..........g....g',
    back: CLAP,
    hats: '..x...x...x...x.',
    wide: 'g.xgg.xgg.xgg.O.',
    perc: 'o..o..o.o..o..o.',
    percSound: SHAKER,
  },
  {
    name: 'Breakbeat',
    kick: ['X.x.......xx....', 'X.x.......x..x..'],
    snare: '....X..x.x..X..x',
    ghosts: '.g............g.',
    back: SNARE,
    hats: 'x.x.x.x.x.x.x.x.',
    wide: 'x.xgx.xgx.xgx.O.',
    perc: '......o.......o.',
    percSound: RIM,
    from: 80,
  },
  {
    // Straight ahead without a break, as on an empty road.
    name: 'Straight on',
    kick: ['X.x...x.X.x...x.', 'X.x...x.X.x...xo'],
    snare: '....X.......X...',
    ghosts: '..............g.',
    back: SNARE,
    hats: 'x.x.x.x.x.x.x.x.',
    wide: 'x.x.x.x.x.x.x.O.',
    perc: '..o...o...o...o.',
    percSound: SHAKER,
    from: 94,
  },
  {
    // The one is left out, and the kick falls on the three.
    name: 'One drop',
    kick: ['........X.......', '........X.....o.'],
    snare: '........x.......',
    ghosts: '...g.......g....',
    back: RIM,
    hats: '..x...x...x...x.',
    wide: 'o.x.o.xgo.x.o.O.',
    perc: '..o...o...o...o.',
    percSound: SHAKER,
  },
  {
    name: 'Ritual',
    kick: ['X..x....X..x....', 'X..x....X..x..x.'],
    snare: '............x...',
    ghosts: '.....g.......g..',
    back: SNARE,
    hats: '....o.......o...',
    wide: '..o...o...o...o.',
    perc: '..o..oo...o..oxo',
    percSound: TOM_M,
  },
  {
    // It hesitates: the second backbeat comes late.
    name: 'Stumble',
    kick: ['X.....x..x......', 'X..o..x..x......'],
    snare: '....X........X..',
    ghosts: '..........g.....',
    back: SNARE,
    hats: 'x.o.x.ox.o.x.o..',
    wide: 'xgo.xgox.ogxgoO.',
    perc: '..........o.....',
    percSound: RIM,
  },
];

/** Fills for the last bar before something new. S and s are snare, H M L toms, K kick. Small letters are softer. */
const FILLS = [
  'K...S.ssH.h.M.L.',
  'K.......s.sSMmLl',
  'K..S..S..H..M.L.',
  '....S...hhMmLl..',
  'K...S..sS..sS.S.',
  'K.......H..M..L.',
  // Stopping short is a fill too: the hole makes the next beat land.
  'K...S...S.......',
  'K...S...L.L.....',
  'K..s..S..s..S.SS',
  'H.H.M.M.L.L.K...',
  '............S.S.',
];
const FILL_SOUND: Record<string, number> = { S: SNARE, H: TOM_H, M: TOM_M, L: TOM_L, K: KICK };

/** The end of a quiet part, winding up to a loud one. */
const BUILDS = ['g.g.g.g.oooooxxx', '....g...o.o.oxxX', 'l..l..l..lm.mmhh'];

const isSnare = (sound: number) => sound === SNARE;

/** Writes one bar of a grid. */
export function bar(p: Pattern, at: number, track: number, grid: string, sound: number, kit: number, level = 1) {
  [...grid].forEach((c, i) => {
    if (c === 'O') put(p, at + i, track, OPEN_HAT, kit, Math.round(0x44 * level));
    else if (c in FORCE) put(p, at + i, track, sound, kit, Math.round(FORCE[c] * level));
  });
}

function fill(p: Pattern, at: number, grid: string, kit: number, level: number) {
  // A drummer has two hands: the hats stop for a fill.
  for (let i = grid.search(/[^K.]/); i < BAR; i++) for (const t of [T_KICK, T_SNARE, T_HATS, T_PERC]) p.cells[at + i][t] = emptyCell();
  [...grid].forEach((c, i) => {
    const sound = FILL_SOUND[c.toUpperCase()];
    if (sound === undefined) return;
    const force = (c === c.toLowerCase() ? 0x48 : 0x64) + i;
    put(p, at + i, c === 'K' ? T_KICK : T_SNARE, sound, kit, Math.round(force * level));
  });
}

function build(p: Pattern, at: number, grid: string, kit: number) {
  [...grid].forEach((c, i) => {
    const tom = FILL_SOUND[c.toUpperCase()];
    if (tom !== undefined && 'lmh'.includes(c)) put(p, at + i, T_SNARE, tom, kit, 0x38 + i * 3);
    else if (c in FORCE) put(p, at + i, T_SNARE, SNARE, kit, Math.round(FORCE[c] * 0.85));
  });
}

/** The groove a song keeps, whichever part is playing. The bass listens to it too. */
export const chooseGroove = (bpm: number, dice: Dice, not?: Groove): Groove => dice.pick(GROOVES.filter((g) => g !== not && bpm >= (g.from ?? 0)));

/** The rows of a bar where the kick falls. */
export const kickRows = (groove: Groove, barNumber: number) =>
  [...groove.kick[barNumber % 2]].flatMap((c, i) => (c === '.' ? [] : [i]));

export function drums(p: Pattern, section: Section, next: Section | undefined, groove: Groove, kit: number, dice: Dice) {
  const level: Level = section.drums ?? 0;
  if (section.hit) {
    put(p, 0, T_PERC, CYMBAL, kit, level > 1 ? 0x56 : 0x40);
    put(p, 0, T_KICK, KICK, kit, 0x74);
  }
  if (!level) return;
  const first = section.late?.includes('drums') ? 4 : 0;
  const rising = (next?.drums ?? 0) > level;
  const changing = next !== undefined && (next.drums ?? 0) >= 2;
  const ending = section.chords === 'ending';
  const force = [0, 0.78, 0.94, 1][level];

  // Now and then the kick waits, so that the ear gets a rest from it.
  const waits = level === 2 && section.chords === 'other' && !section.hit && dice.chance(0.6);

  for (let b = first; b < (ending ? 6 : 8); b++) {
    const at = b * BAR;
    if (level === 1) {
      // Only a pulse: the kick on one, something soft on the backbeat.
      put(p, at, T_KICK, KICK, kit, 0x5c);
      if (b % 2) bar(p, at, T_KICK, groove.kick[1].replace(/^./, '.'), KICK, kit, 0.62);
      if (!ending || b < 4) bar(p, at, T_HATS, groove.perc, groove.percSound === SHAKER ? SHAKER : HAT, kit, 0.7);
      if (b >= 4 && !ending) bar(p, at, T_SNARE, groove.snare, groove.back, kit, groove.back === RIM ? 0.45 : 0.55);
      continue;
    }
    if (!waits || b >= 4) bar(p, at, T_KICK, groove.kick[b % 2], KICK, kit, force);
    // Snares carry further than their number says, and rims further still.
    bar(p, at, T_SNARE, groove.snare, groove.back, kit, force * (groove.back === RIM ? 0.62 : 0.94));
    bar(p, at, T_HATS, level === 3 ? groove.wide : groove.hats, HAT, kit, force * 0.8);
    if (level === 3 || b >= 4) {
      if (isSnare(groove.back)) bar(p, at, T_SNARE, dice.chance(0.75) ? groove.ghosts : '', SNARE, kit);
      bar(p, at, T_PERC, at === 0 ? '.' + groove.perc.slice(1) : groove.perc, groove.percSound, kit, groove.percSound === RIM ? 0.42 : 0.7);
    }
    // Now and then a kick more or a hat less, so that no two bars are quite the same.
    if (b % 4 === 3 && dice.chance(0.5) && !(waits && b < 4)) put(p, at + 14, T_KICK, KICK, kit, 0x44);
    if (b % 4 === 1 && dice.chance(0.4)) p.cells[at + dice.pick([6, 10, 14])][T_HATS] = emptyCell();
    if (b === 3 && level === 3 && dice.chance(0.6)) fill(p, at, '............' + dice.pick(['S.sS', 'HhMm', '..SS', 'sS.L']), kit, 0.85);
  }

  if (ending) return;
  if (level === 1 && rising) build(p, ROWS - BAR, dice.pick(BUILDS), kit);
  else if (level > 1 && changing) fill(p, ROWS - BAR, dice.pick(FILLS), kit, force);
  else if (level > 1) {
    // Something quiet follows. Leave it the last two beats.
    for (let r = ROWS - 8; r < ROWS; r++) for (const t of [T_KICK, T_SNARE, T_HATS, T_PERC]) p.cells[r][t] = emptyCell();
    put(p, ROWS - 8, T_KICK, KICK, kit, 0x60);
  }
}
