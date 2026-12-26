// The risks a generated song takes. The rest of the generator keeps to what is known to work; most songs also get one or
// two of these, so that they surprise at least once. They are applied to patterns that are otherwise finished.

import { barOf, closingOf } from '../../song/meter';
import { EMPTY, emptyCell, type Pattern } from '../../song/types';
import { CYMBAL, KICK, off, put } from '../compose';
import type { Dice } from './dice';
import type { Plan, Section } from './plan';
import { DRUMS, T_AIR, T_ARP, T_BASS, T_KICK, T_PERC } from './tracks';

export type Twist =
  /** The last part and the ending are higher, by `Twists.lift` semitones. */
  | 'lift'
  /** One chord comes from outside the key. */
  | 'borrowed'
  /** Everything stops for the last beats before the song opens up. */
  | 'stop'
  /** The song opens up without bass and drums, which come in two bars later. */
  | 'late drums'
  /** Some parts have another groove. */
  | 'two grooves'
  /** The end gets slower. */
  | 'slowing'
  /** The arpeggio stumbles over its last notes before a new part. */
  | 'stutter'
  /** A worn tape: the pitch wavers a lot. */
  | 'worn'
  /** Long echoes that overlap. */
  | 'echoes';

/** Only one of each line, as two of them would get in each other's way. */
const KINDS: Twist[][] = [
  ['lift', 'borrowed'],
  ['stop', 'late drums'],
  ['two grooves', 'slowing'],
  ['stutter', 'worn', 'echoes'],
];

export function chooseTwists(dice: Dice, without: Twist[] = []): Set<Twist> {
  const kinds = KINDS.map((kind) => kind.filter((t) => !without.includes(t))).filter((kind) => kind.length > 0);
  const twists = new Set<Twist>();
  for (let left = dice.pick([0, 1, 1, 2, 2, 3]); left > 0; left--) {
    if (!kinds.length) break;
    const [kind] = kinds.splice(dice.whole(0, kinds.length - 1), 1);
    twists.add(dice.pick(kind));
  }
  return twists;
}

/** Whether a part has the second groove, if there is one. */
export const hasOtherGroove = (plan: Plan, section: Section) => plan.twists.has('two grooves') && section.chords === 'other';

/** Empties the tracks from one row to another, and lets go of what sounds there. */
function silence(p: Pattern, tracks: number[], from: number, to: number) {
  for (const t of tracks) {
    for (let r = from; r < to; r++) p.cells[r][t] = emptyCell();
    if (from > 0) off(p, from, t);
  }
}

/** Moves every note but those of the drums. */
function transpose(p: Pattern, semitones: number) {
  for (const row of p.cells) row.forEach((c, t) => {
    if (c.note >= 0 && !DRUMS.includes(t) && t !== T_AIR) c.note += semitones;
  });
}

function slowDown(p: Pattern, bpm: number, bar: number) {
  // Little by little over the last two bars, to two thirds of the tempo.
  const steps = (2 * bar) / 4;
  for (let i = 1; i <= steps; i++) put(p, p.rows - 2 * bar + (i - 1) * 4, T_AIR, null, EMPTY, EMPTY, 'F', Math.round(bpm * (1 - i / (3 * steps))));
}

/** Where the song opens up. */
export const opensAt = (sections: Section[]) => sections.findIndex((s) => s.pad === 3);

export function applyTwists(patterns: Pattern[], plan: Plan, kit: number) {
  const { sections, twists } = plan;
  const bar = barOf(plan.meter);
  const { rows } = patterns[0];
  const closing = rows - closingOf(plan.meter);
  const open = opensAt(sections);
  if (twists.has('stop')) silence(patterns[open - 1], patterns[0].cells[0].map((_, t) => t), closing, rows);
  if (twists.has('late drums')) {
    const p = patterns[open];
    silence(p, [T_BASS, ...DRUMS], 0, 2 * bar);
    put(p, 2 * bar, T_PERC, CYMBAL, kit, 0x56);
    put(p, 2 * bar, T_KICK, KICK, kit, 0x74);
  }
  if (twists.has('stutter')) {
    sections.forEach((s, i) => {
      if ((s.arp ?? 0) < 2) return;
      for (let r = closing; r < rows; r++) {
        const c = patterns[i].cells[r][T_ARP];
        if (c.note >= 0 && !c.fx) [c.fx, c.param] = ['R', r < rows - 4 ? 3 : 2];
      }
    });
  }
  if (twists.has('lift')) {
    const from = sections.map((s) => s.pad).lastIndexOf(3);
    patterns.slice(from).forEach((p) => transpose(p, plan.lift));
  }
  if (twists.has('slowing')) slowDown(patterns[patterns.length - 1], plan.bpm, bar);
}
