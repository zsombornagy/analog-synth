// Ludwig van Beethoven, Piano Sonata No. 14, called "Moonlight", first movement, 1801. All 69 bars.
//
// Three quiet notes to every beat, from beginning to end, over slow octaves in the bass. The tune starts in bar 5 and
// has a short note just before the beat, a little later than the last of the three. In the middle the three
// notes leave their place and climb up and down, and there the filter opens.

import { emptyPattern, type Song } from '../../song/types';
import { instrument } from '../compose';
import { human } from '../suite/technique';
import { byBars, piece, play, shape } from './score';

/** Three rows per beat, one for each of the quiet notes. */
const BAR = 12;
const BARS = 69;

/** The quiet notes, beat by beat. "x4" plays a beat four times. */
const TRIPLETS = `
  G#3 C#4 E-4 x4, G#3 C#4 E-4 x4, A-3 C#4 E-4 x2, A-3 D-4 F#4 x2, G#3 C-4 F#4, G#3 C#4 E-4, G#3 C#4 D#4, F#3 C-4 D#4,
  E-3 G#3 C#4, G#3 C#4 E-4 x3, G#3 D#4 F#4 x4, G#3 C#4 E-4 x2, A-3 C#4 F#4 x2, G#3 B-3 E-4 x2, A-3 B-3 D#4 x2,
  G#3 B-3 E-4 x4, G-3 B-3 E-4 x4, G-3 B-3 F-4 x4, G-3 C-4 E-4, G-3 B-3 E-4, G-3 C#4 E-4, F#3 C#4 E-4,
  F#3 B-3 D-4 x2, G-3 B-3 C#4, E-3 B-3 C#4, F#3 B-3 D-4 x2, F#3 A#3 C#4 x2, B-3 D-4 F#4 x2, B-3 D#4 F#4 x2, B-3 E-4 G-4 x4,
  B-3 D#4 F#4 x4, B-3 E-4 G-4 x4, B-3 D#4 F#4 x2, B-3 D-4 F-4 x2, B-3 C#4 G#4 x2, A-3 C#4 F#4 x2,
  G-3 B-3 D-4 x2, F#3 A-3 D#4 x2, C#3 F#3 A-3 x2, C#3 F#3 G#3, C#3 F-3 G#3, F#3 A-3 C#4, A-3 C#4 F#4, C#4 F#4 A-4 x2, C#4 G#4 B-4 x4,
  C#4 F#4 A-4 x2, C-4 F#4 A-4, C#4 F#4 A-4, D#4 F#4 G#4 x4, E-4 G#4 C#5 x2, D#4 F#4 A-4, C#4 E-4 A#4, C-5 C-4 D#4, G#4 C-4 D#4, A-4 C-4 D#4, F#4 C-4 D#4,
  . C-4 D#4, G#3 C-4 D#4, A-3 C-4 D#4, F#3 C-4 D#4, E-3 E-4 G#4, C#5 E-4 G#4, E-5 E-4 G#4, C#5 E-4 G#4,
  . E-3 G#3, C#4 E-3 G#3, E-4 E-3 G#3, C#4 E-3 G#3, D#3 A-3 F#3, C-4 A-3 D#4, C-4 F#4 D#4, A-4 F#4 C-5,
  E-3 C#4 G#3, E-4 C#4 G#4, E-4 C#5 G#4, E-5 C#5 G#4, C#4 G-4 E-4, A#4 G-4 C#5, A#4 E-5 C#5, G-5 E-5 A#5,
  F#4 C-5 A-4, D#5 C-5 F#5, D#5 A-5 F#5, C-6 A-5 D#6, C-6 F#5 A-5, D#5 F#5 C-5, D#5 A-4 C-5, F#4 A-4 D#4,
  F#4 C-4 D#4, A-3 C-4 F#3, A-3 D#3 F#3, C#3 F#3 A-3, C-3 F#3 G#3, A-3 G#3 F#3, D#3 F#3 A-3, C#3 F#3 A-3,
  C-3 F#3 G#3, A-3 G#3 F#3, D-3 F#3 A-3, C#3 F#3 A-3, C-3 F#3 G#3, A-3 G#3 F#3, C#3 E-3 C#4 x2,
  D#3 A-3 C#4 x2, D#3 G#3 C-4, D#3 F#3 C-4, E-3 G#3 C#4, G#3 C#4 E-4 x3, G#3 D#4 F#4 x4, G#3 C#4 E-4 x2, A-3 C#4 F#4 x2,
  G#3 B-3 E-4 x2, A-3 B-3 D#4 x2, G#3 B-3 E-4, B-3 E-4 G#4 x3, B-3 F#4 A-4 x4, B-3 E-4 G#4 x2, C-4 F#4 G#4, C#4 E-4 G#4,
  D#4 F#4 G#4 x2, E-4 G#4 C#5 x2, D-4 F#4 A-4 x2, C-4 F#4 G#4 x2, C#4 E-4 G#4 x2, C#4 F-4 G#4 x2, C#4 F#4 A-4 x4,
  C#4 F-4 G#4 x4, C#4 F#4 A-4 x4, C#4 F-4 G#4 x2, C#4 F#4 A-4 x2, B-3 F#4 A-4 x3, B-3 E-4 G#4,
  A-3 E-4 G#4, A-3 D#4 F#4, G#3 D#4 F#4, G#3 C#4 E-4, F#3 C#4 D#4 x2, G#3 C#4 D#4, A-3 C#4 D#4, G#3 C#4 E-4 x2, F#3 C-4 D#4 x2,
  E-3 G#3 C#4, G#3 C#4 E-4 x3, G#3 D#4 F#4 x4, G#3 E-4 C#4, G#4 E-4 C#5, G#4 E-5 C#5, G#5 E-5 C#5, C-5 D#5 A-4, C-5 F#4 A-4, D#4 F#4 A-3, . G#3 F#3,
  E-3 E-4 C#4, G#4 E-4 C#5, G#4 E-5 C#5, G#5 E-5 C#5, C-5 D#5 A-4, C-5 F#4 A-4, D#4 F#4 A-3, . G#3 F#3,
  E-3 G#3 C#4, E-4 C#4 G#3, . E-3 G#3, C#4 G#3 E-3, . C#3 E-3, G#3 E-3 C#3, G#2 C#3 G#2, E-2 G#2 E-2`
  .split(',').map((beat) => beat.trim().split(/ x(\d)/))
  .flatMap(([notes, times]) => Array<string>(Number(times ?? 1)).fill(notes)).join(' ');

/** The tune, from the last beat of bar 5. */
const TUNE = `G#4/2 ~G#4/1 | G#4/9 G#4/2 ~G#4/1 | G#4/6 A-4 | G#4 F#4/3 B-4 | E-4 ./18
  G-4/2 ~G-4/1 | G-4/9 G-4/2 ~G-4/1 | G-4/9 F#4/3 | F#4/6 G-4/3 E-4 | F#4/6 F#4 | ./9
  B-4/3 | C-5/9 A#4/3 | B-4/9 B-4/3 | C-5/9 A#4/3 | B-4/6 B-4 | B-4 A-4 | G-4 F#4 | C#4 C#4/3 C#4 | ./9
  C#5/2 ~C#5/1 | C#5/9 C#5/2 ~C#5/1 | C#5/6 C-5/3 C#5 | D#5/9 D#5/3 | E-5/6 D#5/3 C#5
  | . G#4 A-4 F#4 | . G#3 A-3 F#3 | . C#5 E-5 C#5 | . C#4 E-4 C#4`;
/** Low, after the climb, and then the first part again from bar 42. */
const DARK = 'C#3/3 | C-3/6 D#3/3 C#3 | C-3/6 D-3/3 C#3 | C-3/6';
const TUNE_AGAIN = `G#4/2 ~G#4/1 | G#4/9 G#4/2 ~G#4/1 | G#4/6 A-4 | G#4 F#4/3 B-4 | E-4 ./6
  B-4/2 ~B-4/1 | B-4/9 B-4/2 ~B-4/1 | B-4/6 C-5/3 C#5 | D#5/6 E-5 | D-5 C-5 | C#5/9 C#5/3 | D-5/9 C-5/3 | C#5/9 C#5/3 | D-5/9 C-5/3
  | C#5/6 C#5 | B-4/9 B-4/3 | A-4 A-4 G#4 G#4 | F#4/6 G#4/3 A-4 | G#4/6 G#4 | C#4/3`;
/** At the end the bass has the tune. */
const TUNE_BELOW = `${'G#2/9 G#2/2 ~G#2/1 | '.repeat(6)} G#2/6 C#3 | G#2`;

const BASS = `C#2/12 | B-1 | A-1/6 F#1 | G#1 G#1 | C#2/12 | C-2 | C#2/6 F#1 | B-1 B-1 | E-2/12 | E-2 | D-2 | C-2/3 B-1 A#1/6
  | B-1 E-2/3 G-2 | F#2/6 F#1 | B-1/15 E-2/3 G-2 E-2 | B-1/15 E-2/3 G-2 E-2 | B-1/6 G#1 | F-1 F#1 | B-1 C-2 | C#2 C#2 | F#1/12 | F-2
  | F#2/6 D#2/3 C#2 | C-2/9 C-2/3 | C#2/6 F#1/3 G-1 | G#1/12 | G#1 | G#1 | G#1 | G#1 | G#1 | G#1 | G#1/36 | G#1/12 | G#1 | G#1/6 A-1
  | F#1 G#1 | C#2/12 | C-2 | C#2/6 F#1 | B-1 B-1 | E-2/12 | D#2 | E-2/6 D#2/3 C#2 | C-2/6 C#2 | F#1 G#1
  | C#2/15 F#2/3 A-2 F#2 | C#2/15 F#2/3 A-2 F#2 | C#2/6 F#1 | D#2/9 E-2/3 | C#2 D#2 C-2 C#2 | A-1/6 G#1/3 F#1 | G#1/6 G#1
  | C#2/12 | C-2 | C#2 | G#1 | C#2 | G#1 | C#2/24 | C#2/6 C#2 | C#2/12`;

const TRACKS = ['Triplets', 'Tune', 'Tune below', 'Bass', 'Octave', 'Choir', 'Chord 1', 'Chord 2'];
const [T_TRIPLETS, T_TUNE, T_BELOW, T_BASS, T_OCTAVE, T_CHOIR, T_CHORD] = TRACKS.keys();
const [KEYS, REED, SUB, DRONE, CHOIR] = [0, 1, 2, 3, 4];

/** The first row of a bar, counted as in the score. */
const bar = (n: number) => (n - 1) * BAR;

export function moonlight(): Song {
  const sheet = emptyPattern(TRACKS.length, BARS * BAR);
  play(sheet, T_TRIPLETS, KEYS, TRIPLETS, { vol: 0x44 });
  play(sheet, T_BASS, SUB, BASS, { vol: 0x5c });
  play(sheet, T_OCTAVE, DRONE, BASS, { vol: 0x44, up: 1 });
  play(sheet, T_TUNE, REED, TUNE, { at: bar(5) + 9, vol: 0x58 });
  play(sheet, T_BELOW, REED, DARK, { at: bar(37) + 9, vol: 0x58 });
  play(sheet, T_TUNE, REED, `${TUNE_AGAIN} ./42 C-4/3 ./21 C-4/3`, { at: bar(42) + 9, vol: 0x58 });
  play(sheet, T_BELOW, REED, TUNE_BELOW, { at: bar(60), vol: 0x58 });
  // The second time a choir joins the tune, an octave above it.
  play(sheet, T_CHOIR, CHOIR, TUNE_AGAIN, { at: bar(42) + 9, vol: 0x40, up: 1 });
  // Where the left hand has three notes, the one in the middle.
  for (const [n, rows] of [[5, 12], [6, 12], [26, 9], [27, 6], [42, 12], [43, 12], [49, 12]]) play(sheet, T_CHORD, DRONE, `G#2/${rows}`, { at: bar(n), vol: 0x34 });
  // Two chords at the end.
  ['E-3/6 | E-3/12', 'G#3/6 | G#3/12', 'C#4/6 | C#4/12'].forEach((line, i) => play(sheet, i ? T_CHORD + i - 1 : T_TRIPLETS, KEYS, line, { at: bar(68) + 6, vol: 0x40 }));

  // How open the filter is, for every two bars. The climb is from bar 32 to 37.
  const open = [0x70, 0x72, 0x74, 0x76, 0x78, 0x78, 0x7a, 0x7c, 0x7e, 0x7c, 0x78, 0x7c, 0x84, 0x86, 0x84, 0x88, 0x94, 0x9c, 0x90, 0x7c, 0x74, 0x78, 0x7a, 0x7e, 0x84, 0x84, 0x82, 0x80, 0x7e, 0x78, 0x7c, 0x7c, 0x74, 0x6c, 0x64];
  open.forEach((value, i) => {
    const cell = sheet.cells[i * 2 * BAR][T_TRIPLETS];
    cell.fx = 'C';
    cell.param = value;
    cell.inst = KEYS;
  });

  const swell: [number, number][] = [[bar(1), 0.85], [bar(15), 1], [bar(26), 1.2], [bar(28), 0.95], [bar(32), 1.05], [bar(35), 1.4], [bar(38), 0.9], [bar(42), 0.9], [bar(49), 1.2], [bar(51), 1], [bar(58), 1.15], [bar(60), 0.9], [bar(69), 0.65]];
  shape(sheet, [T_TRIPLETS, T_TUNE, T_BELOW, T_BASS, T_OCTAVE, T_CHOIR, T_CHORD, T_CHORD + 1], swell);
  human([sheet], [], 1801);

  return piece({
    title: 'Moonlight Sonata',
    bpm: 56,
    lpb: 3,
    // A row has eight ticks, so that a quarter of one is two.
    tpr: 8,
    tracks: TRACKS,
    instruments: [
      instrument('Felt Piano', 0.7, { delaySend: 0.05, reverbSend: 0.5 }, { cutoff: 900, aR: 1.6, fR: 1.2 }),
      instrument('Low Reed', 0.54, { delaySend: 0.08, reverbSend: 0.55 }, { cutoff: 1000, cutoff2: 850, aA: 0.06, a2A: 0.1, fA: 0.1, glide: 0 }),
      instrument('Earth Sub', 0.8, { reverbSend: 0.1 }, { osc2Oct: 0, aA: 0.03, aR: 0.6 }),
      instrument('Night Pad', 0.42, { reverbSend: 0.55 }, { aA: 0.5, fA: 1, aR: 1.8, cutoff: 700 }),
      instrument('Dust Choir', 0.55, { reverbSend: 0.65 }, { aA: 0.15, aR: 1 }),
    ],
    sheet,
    parts: byBars(BARS, 4, BAR),
    fx: { delayTime: 1, delayFeedback: 0.3, delayTone: 0.3, reverbSize: 0.9, reverbDecay: 6.5, reverbDamp: 0.6 },
  });
}
