// Johann Sebastian Bach, Toccata and Fugue in D minor, around 1705, as dubstep. About a third of the piece.
//
// The start is free, as on the organ, and its big chord leads up to the drop. After that the beat is half as fast as it
// is counted, and a wobbling bass answers the organ. The quick notes of the fugue run on above it.

import { emptyPattern, type Song } from '../../song/types';
import { KICK, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { HALF_TIME, TRACKS, T_BASS, T_CHORD, T_KICK, T_SECOND, T_SUB, T_TUNE, build, crash, drums, harmony, hush, noise, reese, rise, scream, strike, sub, sweep, wide, wobble, type Chords, type Span } from './beats';

const BAR = 16;
const HALF = 8;

const [SUB, WOBBLE, GROWL, ORGAN, ARP, PLUCK, WIDE, SCREAM, NOISE, KIT] = Array(10).keys();

/** The famous first notes, three times, each an octave lower than the one before. */
const OPENING = [
  'A-5/1 G-5 A-5/10 ./4 | G-5/1 F-5 E-5 D-5 C#5/2 D-5/7 ./3',
  'A-4/1 G-4 A-4/10 ./4 | E-4/2 F-4 C#4 D-4/7 ./3',
  'A-3/1 G-3 A-3/10 ./4 | G-3/1 F-3 E-3 D-3 C#3/2 D-3/7 ./3',
];
/** Groups of three, which start on another beat every time. */
const THREES = 'D-4/1 E-4 C#4 D-4 E-4 C#4 D-4 E-4 C#4 D-4 E-4 C#4 D-4/2 E-4 | F-4/1 G-4 E-4 F-4 G-4 E-4 F-4 G-4 E-4 F-4 G-4 E-4 F-4/2 G-4 | A-4/1 A#4 G-4 A-4 A#4 G-4 A-4 A#4 G-4 A-4 A#4 G-4 A-4/4 | ./16';
/** Down the scale, one chord for every half bar. */
const DOWN = ['G-5 A#5 E-5', 'F-5 A-5 D-5', 'E-5 G-5 C-5', 'D-5 F-5 A#4', 'C-5 E-5 A-4', 'A#4 D-5 G-4', 'A-4 C-5 F-4', 'G-4 A#4 E-4', 'F-4 A-4 D-4', 'E-4 G-4 C#4']
  .map((three) => { const [a, b, c] = three.split(' '); return `${a}/1 ${b} ${c} ${a} ${b} ${c} ${a} ${b}`; }).join(' | ');

const SUBJECT = './1 A-4 G-4 A-4 F-4 A-4 E-4 A-4 | D-4 A-4 C#4 A-4 D-4 A-4 E-4 A-4 F-4 A-4 A-3 A-4 B-3 A-4 C#4 A-4 | D-4 A-4 C#4 A-4 D-4 A-4 E-4 A-4';
const ANSWER = './1 D-5 C-5 D-5 A#4 D-5 A-4 D-5 | G-4 D-5 F#4 D-5 G-4 D-5 A-4 D-5 A#4 D-5 D-4 D-5 E-4 D-5 F#4 D-5 | G-4 D-5 F#4 D-5 G-4 D-5 A-4 D-5';
const UNDER_ANSWER = 'F-4/2 F#4 G-4 C-4 | A#3 A-3 A#3 C-4 D-4 F#3 G-3 A-3 | A#3 A-3 A#3 F#3';
/** Two voices take turns on the way through the chords. */
const TURNS = 'D#5/2 G-4 D#5 G-4 C-5 A-4 C-5 A-4 | D-5 F-4 D-5 F-4 A#4 G-4 A#4 G-4 | C#5 E-4 C#5 E-4 A-4 F-4 A-4 F-4 | G-4 C#4 G-4 C#4 F-4 D-4 F-4 D-4';
const UNDER_TURNS = [['C-4', 'D#4'], ['C-4', 'F-4'], ['A#3', 'D-4'], ['A#3', 'E-4'], ['A-3', 'C#4'], ['F-3', 'D-4'], ['E-3', 'A#3'], ['D-3', 'A-3']]
  .map(([a, b]) => `${a}/1 ${b} ${a} ${b} ${a} ${b} ${a} ${b}`).join(' | ');
/** The tune in the highest voice, and then all the way round the chords. */
const HIGH = `./1 A-5 G-5 A-5 F-5 A-5 E-5 A-5 | D-5 A-5 C#5 A-5 D-5 A-5 E-5 A-5 F-5 A-5 A-4 A-5 B-4 A-5 C#5 A-5 | D-5 A-5 C#5 A-5 D-5 A-5 E-5 A-5
  F-5 A-5 E-5 A-5 D-5 A-5 C-5 A-5 | A#4 A-5 C-5 A-5 D-5 G-5 A#4 G-5 E-5 G-5 D-5 G-5 C-5 G-5 A#4 G-5 | A-4 G-5 A#4 G-5 C-5 F-5 A-4 F-5 D-5 F-5 C-5 F-5 A#4 F-5 A-4 F-5
  G-4 F-5 A-4 F-5 A#4 E-5 G-4 E-5 C#5 E-5 A#4 E-5 A-4 E-5 G-4 E-5 | F-4 E-5 G-4 E-5 A-4 D-5 F-4 D-5 | E-4 E-5 E-4 E-5 F-4 D-5 F-4 D-5 | A#4 C#5 A#4 C#5 A-4 D-5 F-4 D-5 | E-4 E-5 E-4 E-5 F-4 D-5 F-4 D-5 | D-5/6 .`;

const CHORDS: Chords = {
  Dm: ['D-2', 'A-3', 'D-4', 'F-4'],
  D: ['D-2', 'A-3', 'D-4', 'F#4'],
  A: ['A-1', 'A-3', 'C#4', 'E-4'],
  Gm: ['G-1', 'A#3', 'D-4', 'G-4'],
  C: ['C-2', 'G-3', 'C-4', 'E-4'],
  Cm: ['C-2', 'G-3', 'C-4', 'D#4'],
  F: ['F-1', 'A-3', 'C-4', 'F-4'],
  Bb: ['A#1', 'A#3', 'D-4', 'F-4'],
  Am: ['A-1', 'A-3', 'C-4', 'E-4'],
  Eo: ['E-1', 'A#3', 'E-4', 'G-4'],
  'C#o': ['E-1', 'A#3', 'C#4', 'G-4'],
};
const SUBJECT_CHORDS = 'Dm Dm A Dm Gm Gm D Gm Cm F Bb Eo A Dm C#o Dm';
const HIGH_CHORDS = 'Dm Dm A Dm Dm Gm C F Bb Eo A Dm A A A Dm';


/** Two bars of wobbling: slow, in eighths, and very fast at the end. */
const WOBBLES = [
  'X.......x.x.x.x.X...x...x.x.xxxx',
  'X.....x...x.x.x.X.x.x.X.x.x.RRRR',
];
/** The low tone below holds still, and leaves gaps for the kick. */
const SUBS = 'X...............X.......x.......';

export function toccata(): Song {
  const parts: [name: string, bars: number][] = [
    ['The organ', 6], ['One chord', 4], ['Drop', 8], ['Threes', 8], ['Down', 8], ['Fugue', 8], ['Round', 8], ['Drop II', 8], ['Fugue II', 8], ['Round II', 8], ['Close', 4],
  ];
  const sheet = emptyPattern(TRACKS.length, parts.reduce((sum, [, bars]) => sum + bars, 0) * BAR);
  const start = (name: string) => parts.slice(0, parts.findIndex(([n]) => n === name)).reduce((sum, [, bars]) => sum + bars, 0) * BAR;
  const span = (at: number, bars: number): Span => [at, at + bars * BAR];
  const low = { track: T_SUB, inst: SUB, vol: 0x70, hold: 14 };
  const wub = { track: T_BASS, inst: WOBBLE, vol: 0x74, hold: 4 };
  const growl = { track: T_BASS, inst: GROWL, vol: 0x68, hold: HALF };
  const pads = { track: T_CHORD, inst: WIDE, vol: 0x54, hold: HALF };
  const HELD = 'X.......';

  /** The bass and the beat of a drop: a chord for each bar, and another wobble every two. */
  const drop = (at: number, bars: number, chords: string) => {
    drums(sheet, KIT, span(at, bars), HALF_TIME);
    const names = chords.split(' ');
    for (let bar = 0; bar < bars; bar += 2) {
      const two = names.slice(bar, bar + 2).join(' ');
      harmony(sheet, CHORDS, two, BAR, span(at + bar * BAR, 2), { bass: [[low, SUBS], [wub, WOBBLES[(bar / 2) % 2]]] });
    }
    crash(sheet, KIT, at);
  };

  OPENING.forEach((notes, i) => {
    play(sheet, T_TUNE, ORGAN, notes, { at: i * 2 * BAR, vol: 0x70 });
    if (i < 2) play(sheet, T_SECOND, ORGAN, notes, { at: i * 2 * BAR, vol: 0x5c, up: -1 });
  });
  for (const row of [0, 2 * BAR, 4 * BAR]) put(sheet, row + 2, T_KICK, KICK - 12, KIT, 0x60);

  // The notes of a chord come in one by one over a low D, and all of them give way to D major.
  let at = start('One chord');
  play(sheet, T_SUB, SUB, 'D-2/54', { at, vol: 0x60 });
  play(sheet, T_BASS, GROWL, 'D-2/54', { at, vol: 0x50 });
  const enter = (track: number, wait: number, dark: string, bright: string) => {
    if (wait) play(sheet, track, ORGAN, `./${wait} ${dark}/${2 * BAR - wait} ${bright}/22`, { at, vol: 0x64 });
    else play(sheet, track, ORGAN, `${dark}/${2 * BAR} ${bright}/22`, { at, vol: 0x64 });
  };
  enter(T_CHORD, 0, 'C#3', 'D-3');
  enter(T_CHORD + 1, 4, 'E-3', 'F#3');
  enter(T_CHORD + 2, 8, 'A#3', 'A-3');
  enter(T_SECOND, 12, 'C#4', 'D-4');
  enter(T_TUNE, 16, 'E-4', 'F#4');
  build(sheet, KIT, NOISE, [at + BAR, at + 4 * BAR - 10]);
  sweep(sheet, T_BASS, GROWL, [at + 4, at + 3 * BAR], 72, 140);
  // The first three notes alone, and then the drop.
  hush(sheet, [at + 4 * BAR - 10, at + 4 * BAR]);
  play(sheet, T_TUNE, SCREAM, 'A-4/1 G-4 A-4/4', { at: at + 4 * BAR - 8, vol: 0x74 });

  at = start('Drop');
  drop(at, 8, 'Dm Dm Bb Bb Gm Gm A A');
  // The organ and a scream take turns with the bass.
  for (const [bar, notes] of [[1, 'A-4/1 G-4 A-4/4 .'], [3, 'G-4/1 F-4 E-4 D-4 C#4/2 D-4'], [5, 'A-4/1 G-4 A-4/4 .'], [7, 'E-4/2 F-4 C#4 D-4']] as const) {
    play(sheet, T_TUNE, bar % 4 === 1 ? SCREAM : ORGAN, notes, { at: at + bar * BAR + HALF, vol: 0x74 });
    play(sheet, T_SECOND, ORGAN, notes, { at: at + bar * BAR + HALF, vol: 0x64, up: -1 });
  }

  at = start('Threes');
  for (const [i, up] of [[0, 0], [1, 1]]) {
    play(sheet, T_TUNE, ARP, THREES, { at: at + i * 4 * BAR, vol: 0x68, up });
    play(sheet, T_SECOND, PLUCK, THREES, { at: at + i * 4 * BAR, vol: 0x58, up: up - 1 });
  }
  drop(at, 8, 'Dm Dm Bb Bb A A A A');
  // An answer in the empty bar.
  for (const bar of [3, 7]) play(sheet, T_TUNE, SCREAM, 'A-4/1 G-4 A-4/4 ./2 E-4/2 F-4 C#4 .', { at: at + bar * BAR, vol: 0x70 });

  at = start('Down');
  play(sheet, T_TUNE, ARP, DOWN, { at, vol: 0x6c });
  play(sheet, T_SECOND, ORGAN, DOWN, { at, vol: 0x50, up: -1 });
  play(sheet, T_TUNE, ORGAN, 'C#5/16 | E-5/12 A-4/1 B-4 C#5 E-5 | D-5/14 .', { at: at + 5 * BAR, vol: 0x68 });
  harmony(sheet, CHORDS, 'Eo Dm C Bb Am Gm F Eo Dm C#o C#o C#o A A Dm Dm', HALF, span(at, 8), { bass: [[{ ...low, hold: 7 }, HELD], [growl, HELD]], chords: [pads, HELD] });
  put(sheet, at, T_BASS, null, GROWL, -1, 'C', 128);
  drums(sheet, KIT, span(at, 7), HALF_TIME);
  crash(sheet, KIT, at);

  /** The tune by itself, then the answer over it, and the way through the chords. */
  const fugue = (tune: number) => {
    play(sheet, T_SECOND, tune, SUBJECT, { at, vol: 0x68 });
    play(sheet, T_TUNE, tune, ANSWER, { at: at + 2 * BAR, vol: 0x68 });
    play(sheet, T_SECOND, PLUCK, UNDER_ANSWER, { at: at + 2 * BAR, vol: 0x5c });
    play(sheet, T_TUNE, PLUCK, TURNS, { at: at + 4 * BAR, vol: 0x6c });
    play(sheet, T_SECOND, tune, UNDER_TURNS, { at: at + 4 * BAR, vol: 0x5c });
  };
  // Quiet: the sub, a few hats, and the snare from the middle on.
  at = start('Fugue');
  crash(sheet, KIT, at, 0x50);
  fugue(ARP);
  sweep(sheet, T_SECOND, ARP, [at, at + 2 * BAR], 80, 128);
  harmony(sheet, CHORDS, SUBJECT_CHORDS, HALF, span(at, 8), { bass: [[{ ...low, hold: 7 }, HELD]], chords: [{ ...pads, vol: 0x40 }, HELD] });
  drums(sheet, KIT, span(at + 2 * BAR, 6), { hats: HALF_TIME.hats });
  drums(sheet, KIT, span(at + 4 * BAR, 4), { kick: 'X...............', snare: '........X.......' });

  at = start('Round');
  play(sheet, T_TUNE, ARP, HIGH, { at, vol: 0x6c });
  play(sheet, T_SECOND, PLUCK, HIGH, { at, vol: 0x58, up: -1 });
  harmony(sheet, CHORDS, HIGH_CHORDS, HALF, span(at, 8), { bass: [[{ ...low, hold: 7 }, HELD], [{ ...growl, vol: 0x58 }, HELD]], chords: [pads, HELD] });
  drums(sheet, KIT, span(at, 6), HALF_TIME);
  crash(sheet, KIT, at);
  build(sheet, KIT, NOISE, [at + 5 * BAR + HALF, at + 7 * BAR + HALF]);
  hush(sheet, [at + 7 * BAR + HALF, at + 8 * BAR]);
  for (let t = T_CHORD; t < T_SUB; t++) off(sheet, at + 7 * BAR + HALF, t);
  play(sheet, T_TUNE, SCREAM, 'A-4/1 G-4 A-4/5 .', { at: at + 7 * BAR + HALF, vol: 0x74 });
  off(sheet, at + 7 * BAR + HALF, T_SECOND);

  at = start('Drop II');
  drop(at, 8, 'Dm Bb Gm A Dm Bb Gm A');
  strike(sheet, { track: T_CHORD, inst: WIDE, vol: 0x54, hold: 3 }, 'X..X..X...........X..X..X.......', span(at, 8), (row) => CHORDS[['Dm', 'Bb', 'Gm', 'A'][Math.floor((row - at) / BAR) % 4]].slice(1));
  for (const bar of [1, 3, 5, 7]) {
    const notes = bar === 7 ? 'G-4/1 F-4 E-4 D-4 C#4/2 E-4' : 'A-4/1 G-4 A-4/4 .';
    play(sheet, T_TUNE, SCREAM, notes, { at: at + bar * BAR + HALF, vol: 0x74 });
    play(sheet, T_SECOND, ORGAN, notes, { at: at + bar * BAR + HALF, vol: 0x64, up: bar > 4 ? 1 : 0 });
  }

  at = start('Fugue II');
  fugue(ARP);
  drop(at, 8, 'Dm Gm D Cm Bb A Dm A');
  // Its chords change in the middle of the bars, which the low tone follows.
  harmony(sheet, CHORDS, SUBJECT_CHORDS, HALF, span(at, 8), { bass: [[{ ...low, hold: 7 }, HELD], [wub, 'X...x.x.X.x.xxxx']], chords: [pads, HELD] });

  at = start('Round II');
  play(sheet, T_TUNE, ARP, HIGH, { at, vol: 0x6c });
  play(sheet, T_SECOND, ORGAN, HIGH, { at, vol: 0x54, up: -1 });
  harmony(sheet, CHORDS, HIGH_CHORDS, HALF, span(at, 8), { bass: [[{ ...low, hold: 7 }, HELD], [wub, 'X.x.x.x.X...x.x.']], chords: [{ ...pads, vol: 0x5c }, HELD] });
  drums(sheet, KIT, span(at, 8), HALF_TIME);
  crash(sheet, KIT, at);
  rise(sheet, NOISE, span(at + 6 * BAR, 2));

  // The organ has the last word.
  at = start('Close');
  crash(sheet, KIT, at);
  put(sheet, at, T_KICK, KICK, KIT, 0x74);
  for (let t = T_CHORD; t <= T_BASS; t++) off(sheet, at, t);
  play(sheet, T_TUNE, ORGAN, OPENING[0], { at, vol: 0x70 });
  play(sheet, T_SECOND, ORGAN, OPENING[0], { at, vol: 0x5c, up: -1 });
  at += 2 * BAR;
  play(sheet, T_SUB, SUB, 'D-2/24', { at, vol: 0x70 });
  play(sheet, T_BASS, GROWL, 'D-2/24', { at, vol: 0x58 });
  ['D-3', 'F#3', 'A-3'].forEach((note, i) => play(sheet, T_CHORD + i, ORGAN, `${note}/24`, { at, vol: 0x64 }));
  play(sheet, T_SECOND, ORGAN, 'D-4/24', { at, vol: 0x64 });
  play(sheet, T_TUNE, ORGAN, 'F#4/24', { at, vol: 0x64 });
  put(sheet, at, T_KICK, KICK, KIT, 0x74);
  crash(sheet, KIT, at);

  return piece({
    title: 'Toccata in D Minor (Dubstep)',
    bpm: 140,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      sub(0.8),
      wobble(1),
      reese(0.95),
      instrument('Big Sky Brass', 0.56, { reverbSend: 0.55 }, { aA: 0.005, aR: 0.5, cutoff: 1700 }),
      instrument('Horizon Arp', 0.8, { pan: 0.18, delaySend: 0.18, reverbSend: 0.22 }, { cutoff: 2600 }),
      instrument('Stadium Pluck', 0.56, { pan: -0.18, delaySend: 0.15, reverbSend: 0.28 }, { aR: 0.35 }),
      wide(0.42),
      scream(0.62),
      noise(0.7),
      instrument('Deep Machine', 0.8, { reverbSend: 0.08 }, { kickTune: 46, kickDecay: 0.5, kickPunch: 0.75, snareTune: 190, snareSnappy: 0.8, snareDecay: 0.34, snareLevel: 0.9, drumDrive: 0.45, drumRoom: 0.3 }),
    ],
    sheet,
    parts: parts.flatMap(([name, bars]): [string, number][] => (bars > 6 ? [[name, 4 * BAR], [`${name}, on`, (bars - 4) * BAR]] : [[name, bars * BAR]])),
    fx: { delayTime: 0.75, delayFeedback: 0.3, reverbSize: 0.8, reverbDecay: 3 },
  });
}
