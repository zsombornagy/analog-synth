// What everyone but the drummer plays.

import { barOf, startsOf, type Meter } from '../../song/meter';
import { EMPTY, NOTE_OFF, emptyCell, type Pattern } from '../../song/types';
import { off, put } from '../compose';
import type { Dice } from './dice';
import { above, chordAt, changes, nearest, type Harmony } from './harmony';
import { gaps, type Note } from './melody';
import type { Level, Plan, Section } from './plan';
import { T_ARP, T_BASS, T_BELLS, T_DRONE, T_KEYS, T_LEFT, T_PAD } from './tracks';

/** Opens or closes an instrument's filter in even steps over the pattern, from one of its own tracks. */
export function sweep(p: Pattern, track: number, inst: number, [from, to]: [number, number]) {
  const steps = 8;
  for (let i = 0; i < steps; i++) {
    put(p, (i * p.rows) / steps, track, null, inst, -1, 'C', Math.round(from + ((to - from) * i) / (steps - 1)));
  }
}

export function pad(p: Pattern, h: Harmony, level: Level, inst: number) {
  let before: number[] = [];
  for (const { row, chord } of changes(h, p.rows)) {
    // A note shared with the last chord is held, not struck again.
    chord.voicing.forEach((n, v) => n !== before[v] && put(p, row, T_PAD + v, n, inst, [0, 0x4c, 0x56, 0x60][level]));
    before = chord.voicing;
  }
}

export type BassStyle = 'long' | 'with the kick' | 'octaves' | 'walking' | 'off the beat' | 'three three two' | 'steady' | 'sequence' | 'root and fifth' | 'dotted';

/** Two beats of a bass sequence: the root, r, the fifth, f, and the root an octave up, o. */
const SEQUENCES = ['rrorfrof', 'rorrorfr', 'r.rof.ro', 'rrrofrro', 'rfororfo'];

export function bass(p: Pattern, plan: Plan, section: Section, style: BassStyle, kicks: (bar: number) => number[], inst: number, dice: Dice) {
  const level = section.bass ?? 0;
  const h = plan.harmony[section.chords];
  const { half, beats } = plan.meter;
  const length = barOf(plan.meter);
  const starts = startsOf(plan.meter);
  const first = section.late?.includes('bass') ? p.rows / 2 : 0;
  const hit = (row: number, note: number, len: number, vol: number) => {
    put(p, row, T_BASS, note, inst, vol);
    // The end of a longer note before it no longer counts.
    for (let r = row + 1; r < Math.min(row + len, p.rows); r++) if (p.cells[r][T_BASS].note === NOTE_OFF) p.cells[r][T_BASS] = emptyCell();
    if (row + len < p.rows && p.cells[row + len][T_BASS].note === EMPTY) off(p, row + len, T_BASS);
  };
  // The same in every part of the song, so that it can be recognised.
  const sequence = plan.dice('bass', 'sequence').pick(SEQUENCES);
  for (const { row, chord, next } of changes(h, p.rows)) {
    if (row < first) continue;
    const root = chord.bass;
    const fifth = above(root, chord.second);
    if (style === 'sequence') {
      const pitch: Record<string, number> = { r: root, f: fifth, o: root + 12 };
      for (let r = row; r < row + h.rows; r += level === 1 ? 2 : 1) {
        // It starts again with each bar.
        const at = (r % length) % 8;
        const step = sequence[at];
        if (step in pitch) hit(r, pitch[step], 1, 0x50 + level * 3 + (at ? (at % 2 ? -8 : 0) : 14));
      }
      continue;
    }
    if (level === 1 || style === 'long') {
      hit(row, root, h.rows - 2, 0x58 + level * 4);
      if (level > 1 && h.rows > length) hit(row + length + half, root, Math.min(6, length - half - 1), 0x4c);
      continue;
    }
    for (let at = row; at < row + h.rows; at += length) {
      const bar = at / length;
      if (style === 'root and fifth' || style === 'dotted') {
        const second = style === 'dotted' ? 6 : half;
        hit(at, root, second - 1, 0x68);
        hit(at + second, fifth, length - second - 2, 0x54);
        continue;
      }
      const lastBar = at + length >= row + h.rows;
      if (style === 'with the kick') {
        // Bass and kick as one instrument, which is what makes a rhythm section sound tight.
        const rows = kicks(bar);
        rows.forEach((r, i) => hit(at + r, root, Math.min(6, (rows[i + 1] ?? length) - r - 1), i ? 0x5c : 0x70));
      } else if (style === 'octaves') {
        hit(at, root, half - 3, 0x70);
        hit(at + half - 2, root + 12, 2, 0x4c);
        hit(at + half, root, 3, 0x64);
        if (half + 4 < length - 1) hit(at + half + 4, root, 2, 0x54);
        if (level === 3) hit(at + length - 2, root + 12, 2, 0x50);
      } else if (style === 'off the beat') {
        // Between the kicks rather than with them.
        starts.forEach((start, i) => {
          hit(at + start + 2, root, 2, i % 2 ? 0x5c : 0x6a);
          if (beats[i] > 4) hit(at + start + 4, root, 2, 0x5c);
        });
      } else if (style === 'three three two') {
        // In threes up to the second strong beat, and from there again.
        for (const [from, to] of [[0, half], [half, length]]) for (let r = from; r < to - 1; r += 3) {
          hit(at + r, r > from && r + 3 >= to - 1 ? root + 12 : root, 2, r > from ? 0x58 : 0x6e);
        }
      } else if (style === 'steady') {
        for (let r = 0; r < length; r += 2) hit(at + r, root, 1, starts.includes(r) ? 0x66 : 0x54);
      } else {
        hit(at, root, half - 1, 0x6c);
        hit(at + half, root, 3, 0x58);
        hit(at + Math.min(half + 4, length - 2), fifth, 2, 0x50);
      }
      // A step on the way to the next root.
      if (lastBar && next.bass !== chord.bass && dice.chance(level === 3 ? 0.8 : 0.5)) {
        const scale = plan.mood.scale.map((s) => (s + plan.tonic) % 12);
        const side = next.bass > root ? -1 : 1;
        let step = next.bass + side;
        while (!scale.includes(step % 12)) step += side;
        hit(at + length - 2, step, 2, 0x50);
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
  /** Which rows of two beats it plays on, if not all. */
  grid?: string;
}

const RATES: ArpStyle['rates'][] = [[2, 1, 1], [2, 1, 1], [2, 2, 1], [2, 2, 2], [1, 1, 1], [3, 3, 1], [3, 3, 3], [4, 2, 1]];

export function chooseArp(dice: Dice, from: Pick<ArpStyle, 'rates' | 'grid'>[] = RATES.map((rates) => ({ rates }))): ArpStyle {
  const figure = dice.pick(FIGURES);
  return { figure, ...dice.pick(from), rest: figure.length > 4 && dice.chance(0.5) ? dice.whole(1, figure.length - 1) : -1 };
}

export function arp(p: Pattern, h: Harmony, meter: Meter, level: Level, style: ArpStyle, late: boolean, inst: number) {
  const length = barOf(meter);
  const every = style.rates[(level || 1) - 1];
  let i = 0;
  for (let row = late ? p.rows / 2 : 0; row < p.rows; row += every) {
    const at = row % length;
    if (style.grid && style.grid[at % 8] !== 'x') continue;
    const k = i++ % style.figure.length;
    if (k === style.rest) continue;
    const { tones, root } = chordAt(h, row);
    // The chord spread upwards: root, fifth, then the rest an octave up.
    const low = above(57, root);
    const [, third, fifth, colour = root] = tones;
    const spread = [low, above(low, fifth), above(low + 12, third), above(low + 12, colour), above(low + 12, fifth)].sort((a, b) => a - b);
    let note = spread[style.figure[k]];
    if (note > 81) note -= 12;
    const accent = at === 0 || at === meter.half ? 0x10 : at % 2 ? -0x0a : 0;
    put(p, row, T_ARP, note, inst, 0x44 + level * 8 + accent + (k === 0 ? 8 : 0));
  }
}

/** Writes a tune, leaning a little on its higher notes. */
export function tune(p: Pattern, notes: Note[], track: number, inst: number, vol: number, octave = 0) {
  const middle = notes.reduce((sum, n) => sum + n.note, 0) / Math.max(1, notes.length);
  for (const { row, note, len } of notes) {
    put(p, row, track, note + octave * 12, inst, Math.round(vol + Math.max(-8, Math.min(8, note - middle))));
    if (row + len < p.rows && p.cells[row + len][track].note === EMPTY) off(p, row + len, track);
  }
}

/** A second voice under a tune, on the nearest notes of the chord that go with it. It leaves out the short ones. */
export function voiceBelow(h: Harmony, notes: Note[]): Note[] {
  return notes.flatMap(({ row, note, len }) => {
    if (len < 4) return [];
    const at = chordAt(h, row);
    const below = [3, 4, 5, 6, 7, 8, 9].map((down) => note - down).find((n) => at.stable.includes(n % 12) && !h.rubs(n, note));
    if (below === undefined) return [];
    let end = row + len;
    for (let r = row + 1; r < end; r++) if (chordAt(h, r) !== at && !chordAt(h, r).stable.includes(below % 12)) end = r;
    return [{ row, note: below, len: end - row }];
  });
}

/** The notes that go with the chord, and with what the tune plays in the next `rows` as well. */
function clearOf(tune: Note[], h: Harmony, row: number, rows: number): number[] {
  const { stable } = chordAt(h, row);
  const meanwhile = tune.filter((n) => n.row < row + rows && n.row + n.len > row);
  const clear = stable.filter((n) => !meanwhile.some((other) => h.rubs(n, other.note)));
  return clear.length ? clear : stable;
}

const COUNTERS = [[0, 2, 1], [2, 0, 1, 0], [0, 1, 2, 1, 0], [2, 1, 0], [0, 2]];

/** A second sequence, higher and slower than the arpeggio. Its steps do not divide the bar, which has a `length` in rows, so the two keep shifting. */
export function counter(p: Pattern, h: Harmony, tune: Note[], length: number, inst: number, dice: Dice) {
  const figure = dice.pick(COUNTERS);
  const every = dice.pick([3, 3, 5, 6, 7].filter((rows) => length % rows));
  for (let row = 0, i = 0; row < p.rows; row += every, i++) {
    const high = Array.from({ length: 13 }, (_, k) => 72 + k).filter((n) => clearOf(tune, h, row, 2).includes(n % 12));
    put(p, row, T_BELLS, high[figure[i % figure.length] % high.length], inst, i % figure.length ? 0x3c : 0x4a);
    if (row + 2 < p.rows) off(p, row + 2, T_BELLS);
  }
}

/** Two or three soft notes from the chord wherever the lead takes a breath. */
export function answers(p: Pattern, h: Harmony, lead: Note[], inst: number, dice: Dice) {
  for (const { from, to } of gaps(lead, 6, p.rows)) {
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
    if (last >= 0 && end < p.rows) off(p, end, T_KEYS);
  }
}

/** The left hand of a piano: a root, and then a fifth to keep it moving. */
export function leftHand(p: Pattern, h: Harmony, meter: Meter, inst: number) {
  const length = barOf(meter);
  for (const { row, chord } of changes(h, p.rows)) {
    const root = above(38, chord.bass);
    put(p, row, T_LEFT, root, inst, 0x44);
    put(p, row + (h.rows > length ? startsOf(meter).at(-1)! : meter.half), T_LEFT, above(root, chord.second), inst, 0x34);
  }
}

/** Where they play in half a pattern of 4/4. In other meters, these are stretched. */
const BELL_ROWS = [[0, 20, 36, 52], [4, 24, 40, 56], [8, 28, 48], [0, 12, 40, 52], [6, 38]];

/** A few high notes, far apart, going down more often than up. They keep clear of the tune. */
export function bells(p: Pattern, h: Harmony, tune: Note[], inst: number, vol: number, dice: Dice) {
  const rows = dice.pick(BELL_ROWS);
  let note = dice.whole(76, 84);
  for (const half of [0, p.rows / 2]) for (const r of rows) {
    const row = half + 2 * Math.round((r * p.rows) / 256);
    note = nearest(note, clearOf(tune, h, row, 8), -1);
    put(p, row, T_BELLS, note, inst, vol);
    // They ring into the next chord only if they belong there too.
    let end = Math.min(p.rows - 1, row + 8);
    for (let r = row + 1; r < end; r++) if (!chordAt(h, r).stable.includes(note % 12)) end = r;
    off(p, end, T_BELLS);
    note += dice.pick([-5, -3, 3, 5]);
    if (note > 86) note -= 7;
    if (note < 72) note += 7;
  }
}

/** One low note under all of the chords. If none fits them all, it goes along with their roots. */
export function drone(p: Pattern, h: Harmony, inst: number) {
  if (h.drone !== null) return put(p, 0, T_DRONE, h.drone, inst, 0x54);
  let before = -1;
  for (const { row, chord } of changes(h, p.rows)) {
    const note = above(38, chord.bass);
    if (note !== before) put(p, row, T_DRONE, note, inst, 0x54);
    before = note;
  }
}

/** Puts a very short note next to it in the scale before some of the long ones, as singers and string players do. */
export function ornaments(p: Pattern, notes: Note[], track: number, inst: number, { mood, tonic }: Plan, octave: number, dice: Dice) {
  const scale = mood.scale.map((s) => (s + tonic) % 12);
  notes.forEach(({ row, note, len }, i) => {
    const before = notes[i - 1];
    if (len < 6 || row === 0 || !dice.chance(0.55)) return;
    // It takes the last row of the note before, which needs to be long enough for that.
    if (before && before.row + before.len >= row && before.len < 3) return;
    const side = dice.chance(0.7) ? 1 : -1;
    let grace = note + side;
    while (!scale.includes(((grace % 12) + 12) % 12)) grace += side;
    if (Math.abs(grace - note) > 3 || (before && Math.abs(grace - before.note) > 11)) return;
    put(p, row - 1, track, grace + octave * 12, inst, 0x50);
  });
}
