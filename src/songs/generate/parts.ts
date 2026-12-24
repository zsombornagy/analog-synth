// What everyone but the drummer plays.

import { EMPTY, type Pattern } from '../../song/types';
import { off, put } from '../compose';
import type { Dice } from './dice';
import { above, chordAt, changes, nearest, type Harmony } from './harmony';
import { gaps, type Note } from './melody';
import { BAR, ROWS, type Level, type Plan, type Section } from './plan';
import { T_ARP, T_BASS, T_BELLS, T_DRONE, T_KEYS, T_LEFT, T_PAD } from './tracks';

/** Opens or closes an instrument's filter in even steps over the pattern, from one of its own tracks. */
export function sweep(p: Pattern, track: number, inst: number, [from, to]: [number, number]) {
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    put(p, (i * ROWS) / steps, track, null, inst, -1, 'C', Math.round(from + ((to - from) * i) / (steps - 1)));
  }
}

export function pad(p: Pattern, h: Harmony, level: Level, inst: number) {
  let before: number[] = [];
  for (const { row, chord } of changes(h, ROWS)) {
    // A note shared with the last chord is held, not struck again.
    chord.voicing.forEach((n, v) => n !== before[v] && put(p, row, T_PAD + v, n, inst, [0, 0x4c, 0x56, 0x60][level]));
    before = chord.voicing;
  }
}

export type BassStyle = 'long' | 'with the kick' | 'octaves' | 'walking' | 'off the beat' | 'three three two' | 'steady';
export const BASS_STYLES: BassStyle[] = ['long', 'with the kick', 'with the kick', 'octaves', 'walking', 'off the beat', 'three three two', 'steady'];

export function bass(p: Pattern, plan: Plan, section: Section, style: BassStyle, kicks: (bar: number) => number[], inst: number, dice: Dice) {
  const level = section.bass ?? 0;
  const h = plan.harmony[section.chords];
  const first = section.late?.includes('bass') ? ROWS / 2 : 0;
  const hit = (row: number, note: number, len: number, vol: number) => {
    put(p, row, T_BASS, note, inst, vol);
    if (row + len < ROWS && p.cells[row + len][T_BASS].note === EMPTY) off(p, row + len, T_BASS);
  };
  for (const { row, chord, next } of changes(h, ROWS)) {
    if (row < first) continue;
    const root = chord.bass;
    if (level === 1 || style === 'long') {
      hit(row, root, h.rows - 2, 0x58 + level * 4);
      if (level > 1 && h.rows > BAR) hit(row + BAR + 8, root, 6, 0x4c);
      continue;
    }
    for (let at = row; at < row + h.rows; at += BAR) {
      const bar = at / BAR;
      const lastBar = at + BAR >= row + h.rows;
      if (style === 'with the kick') {
        // Bass and kick as one instrument, which is what makes a rhythm section sound tight.
        const rows = kicks(bar);
        rows.forEach((r, i) => hit(at + r, root, Math.min(6, (rows[i + 1] ?? BAR) - r - 1), i ? 0x5c : 0x70));
      } else if (style === 'octaves') {
        hit(at, root, 5, 0x70);
        hit(at + 6, root + 12, 2, 0x4c);
        hit(at + 8, root, 3, 0x64);
        hit(at + 12, root, 2, 0x54);
        if (level === 3) hit(at + 14, root + 12, 2, 0x50);
      } else if (style === 'off the beat') {
        // Between the kicks rather than with them.
        for (const r of [2, 6, 10, 14]) hit(at + r, root, 2, r % 8 === 2 ? 0x6a : 0x5c);
      } else if (style === 'three three two') {
        for (const r of [0, 3, 6, 8, 11, 14]) hit(at + r, r === 6 || r === 14 ? root + 12 : root, 2, r % 8 ? 0x58 : 0x6e);
      } else if (style === 'steady') {
        for (let r = 0; r < BAR; r += 2) hit(at + r, root, 1, r % 4 ? 0x54 : 0x66);
      } else {
        hit(at, root, 7, 0x6c);
        hit(at + 8, root, 3, 0x58);
        hit(at + 12, above(root, chord.tones[2]), 2, 0x50);
      }
      // A step on the way to the next root.
      if (lastBar && next.root !== chord.root && dice.chance(level === 3 ? 0.8 : 0.5)) {
        const scale = plan.mood.scale.map((s) => (s + plan.tonic) % 12);
        const side = next.bass > root ? -1 : 1;
        let step = next.bass + side;
        while (!scale.includes(step % 12)) step += side;
        hit(at + 14, step, 2, 0x50);
      }
    }
  }
}

/** The order an arpeggio takes the notes of a chord in. Those that do not divide a bar drift against the beat. */
const FIGURES = [
  [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2],
  [0, 3, 2, 1, 4],
  [0, 2, 4, 3, 1, 3],
  [0, 1, 2, 3, 4, 3, 2, 1],
  [0, 2, 3],
  [4, 2, 3, 1, 2, 0, 1],
  // A low note that keeps coming back, with the others jumping over it.
  [0, 4, 0, 3, 0, 2, 0, 3],
  [0, 0, 4, 0, 0, 3, 0, 2],
  [4, 3, 2, 1, 0],
];

export interface ArpStyle {
  figure: number[];
  /** Rows from one note to the next, for levels 1, 2 and 3. Three rows roll across the beat. */
  rates: [number, number, number];
  /** The place in the figure that is left out, if any. */
  rest: number;
}

const RATES: ArpStyle['rates'][] = [[2, 1, 1], [2, 1, 1], [2, 2, 1], [2, 2, 2], [1, 1, 1], [3, 3, 1], [3, 3, 3], [4, 2, 1]];

export function chooseArp(dice: Dice): ArpStyle {
  const figure = dice.pick(FIGURES);
  return { figure, rates: dice.pick(RATES), rest: figure.length > 4 && dice.chance(0.5) ? dice.whole(1, figure.length - 1) : -1 };
}

export function arp(p: Pattern, h: Harmony, level: Level, style: ArpStyle, late: boolean, inst: number) {
  const every = style.rates[(level || 1) - 1];
  let i = 0;
  for (let row = late ? ROWS / 2 : 0; row < ROWS; row += every, i++) {
    const k = i % style.figure.length;
    if (k === style.rest) continue;
    const { tones, root } = chordAt(h, row);
    // The chord spread upwards: root, fifth, then the rest an octave up.
    const low = above(57, root);
    const [, third, fifth, colour = root] = tones;
    const spread = [low, above(low, fifth), above(low + 12, third), above(low + 12, colour), above(low + 12, fifth)].sort((a, b) => a - b);
    let note = spread[style.figure[k]];
    if (note > 81) note -= 12;
    const accent = row % 8 === 0 ? 0x10 : row % 2 ? -0x0a : 0;
    put(p, row, T_ARP, note, inst, 0x44 + level * 8 + accent + (k === 0 ? 8 : 0));
  }
}

/** Writes a tune, leaning a little on its higher notes. */
export function tune(p: Pattern, notes: Note[], track: number, inst: number, vol: number, octave = 0) {
  const middle = notes.reduce((sum, n) => sum + n.note, 0) / Math.max(1, notes.length);
  for (const { row, note, len } of notes) {
    put(p, row, track, note + octave * 12, inst, Math.round(vol + Math.max(-8, Math.min(8, note - middle))));
    if (row + len < ROWS && p.cells[row + len][track].note === EMPTY) off(p, row + len, track);
  }
}

/** Two or three soft notes from the chord wherever the lead takes a breath. */
export function answers(p: Pattern, h: Harmony, lead: Note[], inst: number, dice: Dice) {
  for (const { from, to } of gaps(lead, 6)) {
    const start = Math.ceil((from + 1) / 2) * 2;
    const count = Math.min(3, Math.floor((to - start) / 3));
    let note = dice.whole(72, 79);
    let last = -1;
    for (let i = 0; i < count; i++) {
      const row = start + i * dice.pick([2, 3, 3]);
      if (row >= to || (last >= 0 && chordAt(h, row) !== chordAt(h, last))) break;
      if (row <= last) continue;
      note = nearest(note + (i ? dice.pick([-4, -3, 3]) : 0), chordAt(h, row).stable, -1);
      put(p, row, T_KEYS, note, inst, 0x48 - i * 6);
      last = row;
    }
    // Let go before the chord moves on.
    const end = Math.min(last + 8, (Math.floor(last / h.rows) + 1) * h.rows);
    if (last >= 0 && end < ROWS) off(p, end, T_KEYS);
  }
}

/** The left hand of a piano: a root, and then a fifth to keep it moving. */
export function leftHand(p: Pattern, h: Harmony, inst: number) {
  for (const { row, chord } of changes(h, ROWS)) {
    const root = above(38, chord.root);
    put(p, row, T_LEFT, root, inst, 0x44);
    put(p, row + (h.rows > BAR ? 12 : 8), T_LEFT, above(root, chord.tones[2]), inst, 0x34);
  }
}

const BELL_ROWS = [[0, 20, 36, 52], [4, 24, 40, 56], [8, 28, 48], [0, 12, 40, 52], [6, 38]];

/** A few high notes, far apart, going down more often than up. */
export function bells(p: Pattern, h: Harmony, inst: number, vol: number, dice: Dice) {
  const rows = dice.pick(BELL_ROWS);
  let note = dice.whole(76, 84);
  for (const half of [0, ROWS / 2]) for (const r of rows) {
    const row = half + r;
    note = nearest(note, chordAt(h, row).stable, -1);
    put(p, row, T_BELLS, note, inst, vol);
    off(p, Math.min(ROWS - 1, row + 8), T_BELLS);
    note += dice.pick([-5, -3, 3, 5]);
    if (note > 86) note -= 7;
    if (note < 72) note += 7;
  }
}

export function drone(p: Pattern, plan: Plan, inst: number) {
  const { scale, drone: step } = plan.mood;
  put(p, 0, T_DRONE, above(38, (plan.tonic + scale[step - 1]) % 12), inst, 0x54);
}
