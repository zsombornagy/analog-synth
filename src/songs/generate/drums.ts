// The drummer. Grooves and fills are written out in grooves.ts, and chance only chooses between them and varies the
// details, as a player would.

import { barOf, closingOf, startsOf, type Meter } from '../../song/meter';
import { emptyCell, type Pattern } from '../../song/types';
import { CYMBAL, HAT, KICK, OPEN_HAT, RIM, SHAKER, SNARE, TOM_H, TOM_L, TOM_M, put } from '../compose';
import type { Dice } from './dice';
import { BUILDS, FILLS, GROOVES, type Groove } from './grooves';
import type { Level, Section } from './plan';
import { BARS, T_HATS, T_KICK, T_PERC, T_SNARE } from './tracks';

/** How hard each character is played. A dot is a rest. */
const FORCE: Record<string, number> = { X: 0x78, x: 0x62, o: 0x46, g: 0x26 };

const FILL_SOUND: Record<string, number> = { S: SNARE, H: TOM_H, M: TOM_M, L: TOM_L, K: KICK };

const isSnare = (sound: number) => sound === SNARE;

/** A grid written for one length of bar, for another: a longer bar waits before it, and a shorter one has only its end. */
export const fitEnd = (grid: string, length: number) => grid.slice(-length).padStart(length, '.');

/** Writes one bar of a grid. */
export function bar(p: Pattern, at: number, track: number, grid: string, sound: number, kit: number, level = 1) {
  [...grid].forEach((c, i) => {
    if (c === 'O') put(p, at + i, track, OPEN_HAT, kit, Math.round(0x44 * level));
    else if (c in FORCE) put(p, at + i, track, sound, kit, Math.round(FORCE[c] * level));
  });
}

function fill(p: Pattern, at: number, grid: string, kit: number, level: number) {
  // A drummer has two hands: the hats stop for a fill.
  for (let i = grid.search(/[^K.]/); i < grid.length; i++) for (const t of [T_KICK, T_SNARE, T_HATS, T_PERC]) p.cells[at + i][t] = emptyCell();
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
export const chooseGroove = (meter: Meter, bpm: number, dice: Dice, not?: Groove): Groove =>
  dice.pick(GROOVES[meter.id].filter((g) => g !== not && bpm >= (g.from ?? 0)));

/** The longest fills that a bar has room for, if they start on one of its beats. */
const fillsFor = (meter: Meter) => FILLS.find(({ bar }) => startsOf(meter).includes(barOf(meter) - bar))!.grids;

/** The rows of a bar where the kick falls. */
export const kickRows = (groove: Groove, barNumber: number) =>
  [...groove.kick[barNumber % 2]].flatMap((c, i) => (c === '.' ? [] : [i]));

export function drums(p: Pattern, section: Section, next: Section | undefined, groove: Groove, meter: Meter, kit: number, dice: Dice) {
  const length = barOf(meter);
  const end = p.rows - length;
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

  for (let b = first; b < (ending ? BARS - 2 : BARS); b++) {
    const at = b * length;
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
    if (b % 4 === 3 && dice.chance(0.5) && !(waits && b < 4)) put(p, at + length - 2, T_KICK, KICK, kit, 0x44);
    if (b % 4 === 1 && dice.chance(0.4)) p.cells[at + dice.pick([6, 10, length - 2])][T_HATS] = emptyCell();
    if (b === 3 && level === 3 && dice.chance(0.6)) fill(p, at, fitEnd(dice.pick(['S.sS', 'HhMm', '..SS', 'sS.L']), length), kit, 0.85);
  }

  if (ending) return;
  if (level === 1 && rising) build(p, end, fitEnd(dice.pick(BUILDS), length), kit);
  else if (level > 1 && changing) fill(p, end, fitEnd(dice.pick(fillsFor(meter)), length), kit, force);
  else if (level > 1) {
    // Something quiet follows. Leave it the last beats.
    const stop = p.rows - closingOf(meter);
    for (let r = stop; r < p.rows; r++) for (const t of [T_KICK, T_SNARE, T_HATS, T_PERC]) p.cells[r][t] = emptyCell();
    put(p, stop, T_KICK, KICK, kit, 0x60);
  }
}
