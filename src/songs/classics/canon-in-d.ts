// Johann Pachelbel, Canon in D, around 1690. All 57 bars.
//
// The bass plays the same eight notes 28 times. Above it three violins play one and the same tune, and each starts
// two bars after the one before. Here the tune changes its synth every four bars. Since the others follow the first
// one in everything, the change of sound also wanders from voice to voice.

import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { CYMBAL, HAT, KICK, OPEN_HAT, RIM, SHAKER, SNARE, TOM_H, TOM_L, TOM_M, instrument, put } from '../compose';
import { chords } from '../suite/technique';
import { byBars, piece, play, shape } from './score';

/** Eight rows per beat, because the fastest notes are eight to a beat. */
const BAR = 32;
const BARS = 57;
const BEAT = 8;

const TRACKS = ['Bass', 'First', 'Second', 'Third', 'Pad 1', 'Pad 2', 'Pad 3', 'Kick', 'Snare', 'Hats'];
const [T_BASS, T_FIRST, T_SECOND, T_THIRD, T_PAD, , , T_KICK, T_SNARE, T_HATS] = TRACKS.keys();
const [SUB, PULSE, PAD, KIT, STRINGS, KEYS, ARP, LEAD, PLUCK, BRASS, SEQUENCE] = Array.from({ length: 11 }, (_, i) => i);

/** The tune: who plays it, how loud, and the notes. Each part has four bars, except the ones that say otherwise. */
const TUNE: [inst: number, vol: number, notes: string][] = [
  [STRINGS, 0x58, 'F#5/8 E-5 D-5 C#5 | B-4 A-4 B-4 C#5 | D-5 C#5 B-4 A-4 | G-4 F#4 G-4 E-4'],
  [KEYS, 0x60, 'D-4/4 F#4 A-4 G-4 F#4 D-4 F#4 E-4 | D-4 B-3 D-4 A-4 G-4 B-4 A-4 G-4 | F#4 D-4 E-4 C#5 D-5 F#5 A-5 A-4 | B-4 G-4 A-4 F#4 D-4 D-5 D-5/6 C#5/2'],
  [ARP, 0x58, `D-5/2 C#5 D-5 D-4 C#4 A-4 E-4 F#4 D-4 D-5 C#5 B-4 C#5 F#5 A-5 B-5 | G-5 F#5 E-5 G-5 F#5 E-5 D-5 C#5 B-4 A-4 G-4 F#4 E-4 G-4 F#4 E-4
    | D-4 E-4 F#4 G-4 A-4 E-4 A-4 G-4 F#4 B-4 A-4 G-4 A-4 G-4 F#4 E-4 | D-4 B-3 B-4 C#5 D-5 C#5 B-4 A-4 G-4 F#4 E-4 B-4 A-4 B-4 A-4 G-4`],
  [LEAD, 0x58, 'F#4/4 F#5 E-5/8 ./4 D-5 F#5/8 | B-5 A-5 B-5 C#6 | D-6/4 D-5 C#5/8 ./4 B-4 D-5/8 | D-5/12 D-5/4 D-5 G-5 E-5 A-5'],
  [PLUCK, 0x60, `A-5/2 F#5/1 G-5 A-5/2 F#5/1 G-5 A-5 A-4 B-4 C#5 D-5 E-5 F#5 G-5 F#5/2 D-5/1 E-5 F#5/2 F#4/1 G-4 A-4 B-4 A-4 G-4 A-4 F#4 G-4 A-4
    | G-4/2 B-4/1 A-4 G-4/2 F#4/1 E-4 F#4 E-4 D-4 E-4 F#4 G-4 A-4 B-4 G-4/2 B-4/1 A-4 B-4/2 C#5/1 D-5 A-4 B-4 C#5 D-5 E-5 F#5 G-5 A-5
    | F#5/2 D-5/1 E-5 F#5/2 E-5/1 D-5 E-5 C#5 D-5 E-5 F#5 E-5 D-5 C#5 D-5/2 B-4/1 C#5 D-5/2 D-4/1 E-4 F#4 G-4 F#4 E-4 F#4 D-5 C#5 D-5
    | B-4/2 D-5/1 C#5 B-4/2 A-4/1 G-4 A-4 G-4 F#4 G-4 A-4 B-4 C#5 D-5 B-4/2 D-5/1 C#5 D-5/2 C#5/1 B-4 C#5 D-5 E-5 D-5 C#5 D-5 B-4 C#5`],
  [BRASS, 0x58, 'D-5/4 . C#5 . B-4 . D-5 . | D-4 . D-4 . D-4 . E-4 ./8 | A-4/4 . A-4 . F#4 . A-4 . | G-4 . F#4 . G-4 . E-5'],
  [SEQUENCE, 0x58, `F#5/2 F#4 G-4 F#4 E-4 E-5 F#5 E-5 D-5 F#4 D-4 B-4 A-4 A-3 G-3 A-3 | B-3 B-4 C#5 B-4 A-4 A-3 G-3 A-3 B-3 B-4 A-4 B-4 C#5 C#4 B-3 C#4
    | D-4 D-5 E-5 D-5 C#5 C#4 D-4 C#4 B-3 B-4 A-4 B-4 C#5 C#4 F#4 E-4 | D-4 D-5 E-5 G-5 F#5 F#4 A-4 F#5 D-5 G-5 F#5 G-5 E-5 A-4 G-4 A-4`],
  [ARP, 0x60, `F#4/2 A-4 A-4 A-4 A-4 A-4 A-4 A-4 F#4 F#4 F#4 F#4 F#4 F#4 A-4 A-4 | G-4 G-4 G-4 D-5 D-5 D-5 D-5 D-5 D-5 D-5 B-4 B-4 A-4 A-4 E-5 C#5
    | A-4 F#5 F#5 F#5 E-5 E-5 E-5 E-5 D-5 D-5 D-5 D-5 A-5 A-5 A-5 A-5 | B-5 B-5 B-5 B-5 A-5 A-5 A-5 A-5 B-5 B-5 B-5 B-5 C#6 C#5 C#5 C#5`],
  [PLUCK, 0x60, `D-5/2 D-4/1 E-4 F#4/2 D-4 C#4 C#5/1 D-5 E-5/2 C#5 B-4 B-3/1 C#4 D-4/2 B-3 C#4 A-4/1 G-4 F#4/2 E-4 | D-4 G-4/1 F#4 E-4/2 G-4 F#4 D-4/1 E-4 F#4/2 A-4 G-4 B-4/1 A-4 G-4/2 F#4 E-4 A-4/1 G-4 F#4/2 E-4
    | F#4 D-5/1 C#5 D-5/2 F#4 A-4 A-4/1 B-4 C#5/2 A-4 F#4 D-5/1 E-5 F#5/2 D-5 F#5 F#5/1 E-5 D-5/2 C#5 | B-4 B-4/1 A-4 B-4/2 C#5 D-5 F#5/1 E-5 D-5/2 F#5 G-5 D-5/1 C#5 B-4/2 B-4 A-4 E-4 A-4 A-4`],
  [STRINGS, 0x54, 'A-4/12 A-4/4 D-4/12 A-4/4 | G-4/8 A-4 G-4/4 D-4 D-4/6 C#4/2 | D-4/4 D-5 C#5/8 B-4 A-4 | D-4/6 E-4/2 F#4/8 B-4 E-4/6 E-4/2'],
  [LEAD, 0x54, 'F#4/6 F#5/2 F#5 G-5 F#5 E-5 D-5/6 D-5/2 D-5 E-5 D-5 C#5 | B-4/8 D-5 D-5/2 C-5 B-4 C-5 A-4/6 A-4/2 | A-4/6 A-5/2 A-5 B-5 A-5 G-5 F#5/6 F#5/2 F#5 G-5 F#5 E-5 | D-5 C-5 B-4 C-5 A-4/6 A-4/2 G-4/4 D-5 C#5/6 C#5/2'],
  // Six bars.
  [STRINGS, 0x60, 'D-5/4 D-5/8 C#5 B-4 A-4 | G-4 F#4/10 E-4/2 E-4/8 | F#4/4 F#5/8 E-5/4 D-5 D-6/8 C-6/4 | B-5/8 D-6/4 A-5 B-5/8 A-5 | A-5 A-4/6 G-4/2 F#4/8 F#5/6 E-5/2 | D-5/12 D-5/4 D-5/8 C#5'],
  [BRASS, 0x60, 'D-5/4 D-4 C#4 C#5 B-4 B-3 A-3 A-4 | G-4 G-5 F#5 F#4 E-4 B-4 E-4 E-5 | F#5 F#4 E-4 E-5 D-5 D-4 C#4 C#5 | B-4 B-5 A-5 A-4 G-4/6 E-5/2 A-4/4 A-4'],
];

const GROUND = ['D-3', 'A-2', 'B-2', 'F#2', 'G-2', 'D-2', 'G-2', 'A-2'];
const HARMONY = [
  ['A-3', 'D-4', 'F#4'], ['A-3', 'C#4', 'E-4'], ['B-3', 'D-4', 'F#4'], ['A-3', 'C#4', 'F#4'],
  ['B-3', 'D-4', 'G-4'], ['A-3', 'D-4', 'F#4'], ['B-3', 'D-4', 'G-4'], ['A-3', 'C#4', 'E-4'],
];

/** The first row of a bar, counted as in the score. */
const bar = (n: number) => (n - 1) * BAR;

/** One bar of drums. `size` is 1 for a quiet beat and goes up to 3. */
function drums(sheet: Pattern, at: number, size: number) {
  const hit = (beat: number, track: number, drum: number, vol: number) => put(sheet, at + beat * BEAT, track, drum, KIT, vol);
  for (const beat of size > 2 ? [0, 1, 2, 3] : [0, 2]) hit(beat, T_KICK, KICK, size > 1 ? 0x60 : 0x4c);
  if (size > 1) hit(2.75, T_KICK, KICK, 0x40);
  for (const beat of [1, 3]) hit(beat, T_SNARE, size > 1 ? SNARE : RIM, size > 1 ? 0x50 : 0x38);
  for (let i = 0; i < 4 * (size > 1 ? 4 : 2); i++) {
    const step = size > 1 ? 1 / 4 : 1 / 2;
    const isOff = (i * step) % 1 === 0.5;
    hit(i * step, T_HATS, size > 2 && isOff ? OPEN_HAT : size > 1 ? HAT : SHAKER, (i * step) % 1 === 0 ? 0x40 : isOff ? 0x38 : 0x22);
  }
}

/** Two beats of toms into the next part. */
const fill = (sheet: Pattern, next: number) =>
  [SNARE, SNARE, TOM_H, TOM_H, TOM_M, TOM_M, TOM_L, TOM_L].forEach((drum, i) => put(sheet, next - 16 + i * 2, T_SNARE, drum, KIT, 0x44 + i * 5));

export function canonInD(): Song {
  const sheet = emptyPattern(TRACKS.length, BARS * BAR);

  // The first violin starts in bar 3, and the others play the same later, as far as there is time.
  [[T_FIRST, 3, 'A-4/8'], [T_SECOND, 5, 'F#4/8'], [T_THIRD, 7, 'D-4/8']].forEach(([track, first, last]) => {
    const voice = emptyPattern(1, BARS * BAR);
    let at = bar(Number(first));
    for (const [inst, vol, notes] of TUNE) {
      if (at >= bar(BARS)) break;
      // What would sound too late is written on rows that are not there.
      const rows = notes.split('|').length * BAR;
      const part = emptyPattern(1, rows);
      play(part, 0, inst, notes, { vol });
      part.cells.forEach((cells, r) => at + r < bar(BARS) && (voice.cells[at + r] = cells));
      at += rows;
    }
    play(voice, 0, STRINGS, `${last} ./24`, { at: bar(BARS), vol: 0x60 });
    voice.cells.forEach(([cell], r) => (sheet.cells[r][Number(track)] = cell));
  });

  for (let n = 1; n < BARS; n++) {
    const pulses = (n >= 11 && n < 39) || n >= 47;
    for (let beat = 0; beat < 4; beat++) {
      const at = bar(n) + beat * BEAT;
      const note = GROUND[((n - 1) % 2) * 4 + beat];
      if (pulses) play(sheet, T_BASS, PULSE, `${note}/3 ./1`, { at, vol: 0x5c });
      if (pulses) play(sheet, T_BASS, PULSE, `${note}/3 ./1`, { at: at + 4, vol: 0x44, up: 1 });
      else play(sheet, T_BASS, SUB, `${note}/8`, { at, vol: 0x60 });
    }
  }
  play(sheet, T_BASS, SUB, 'D-2/32', { at: bar(BARS), vol: 0x60 });

  const harmony = Array.from({ length: (BARS - 1) * 4 }, (_, i) => (i < 40 ? [] : HARMONY[i % 8]));
  chords(sheet, [...harmony, HARMONY[0], HARMONY[0], HARMONY[0], HARMONY[0]], BEAT, PAD, T_PAD, 0x48);

  for (let n = 19; n < 39; n++) drums(sheet, bar(n), n < 27 ? 1 : n < 35 ? 2 : 3);
  for (let n = 47; n < BARS; n++) drums(sheet, bar(n), n < 49 ? 1 : n < 53 ? 2 : 3);
  for (const n of [27, 35, 53, BARS]) fill(sheet, bar(n));
  for (const n of [27, 35, 39, 53, BARS]) put(sheet, bar(n), T_HATS, CYMBAL, KIT, 0x44);
  // It gets slower at the very end.
  put(sheet, bar(56) + 16, T_BASS, null, -1, -1, 'F', 56);
  put(sheet, bar(56) + 24, T_BASS, null, -1, -1, 'F', 48);

  shape(sheet, [T_PAD, T_PAD + 1, T_PAD + 2], [[bar(11), 0.5], [bar(19), 0.9], [bar(39), 0.8], [bar(47), 0.9], [bar(53), 1.2]]);
  // Every beat is a little louder than what is between.
  sheet.cells.forEach((cells, row) => {
    if (row % BEAT) return;
    for (const t of [T_FIRST, T_SECOND, T_THIRD]) if (cells[t].note >= 0) cells[t].vol += 10;
  });

  return piece({
    title: 'Canon in D',
    bpm: 62,
    lpb: 8,
    tracks: TRACKS,
    instruments: [
      instrument('Earth Sub', 0.62, { reverbSend: 0.1 }, { osc2Oct: 0, aA: 0.02, aR: 0.35 }),
      instrument('Bedrock Bass', 0.95, { reverbSend: 0.08 }, { osc2Oct: 0, glide: 0 }),
      instrument('Haven Pad', 0.34, { reverbSend: 0.5 }, { aA: 0.25, aR: 1.2 }),
      instrument('Rhythm 78', 0.62, { reverbSend: 0.14 }),
      instrument('Silver Strings', 0.5, { reverbSend: 0.5 }, { aA: 0.12, fA: 0.2, aR: 0.7, cutoff: 1900 }),
      instrument('Hearth Keys', 0.62, { pan: -0.25, reverbSend: 0.35 }),
      instrument('Horizon Arp', 0.95, { pan: 0.25, delaySend: 0.2 }),
      instrument('Sunset Lead', 0.4, { delaySend: 0.2, reverbSend: 0.4 }, { voiceMode: 0, glide: 0 }),
      instrument('Dream Pluck', 0.72, { pan: -0.2, delaySend: 0.2 }, { aR: 0.5 }),
      instrument('Big Sky Brass', 0.46, { pan: 0.15, reverbSend: 0.35 }),
      instrument('Island Sequence', 0.66, { pan: 0.2, delaySend: 0.2 }, { osc2Oct: 1, cutoff: 5200 }),
    ],
    sheet,
    parts: byBars(BARS, 4, BAR),
    fx: { delayTime: 0.75, delayFeedback: 0.28, reverbSize: 0.75, reverbDecay: 3.6 },
  });
}
