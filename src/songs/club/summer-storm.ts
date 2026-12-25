// Antonio Vivaldi, the storm from Summer, around 1720, as drum and bass. 85 of its 129 bars.
//
// The strings play four notes on every beat almost all the time, which is also what the hi-hats of drum and bass do. The
// bars have three beats, so the broken beat was cut to fit: two of them make one round of it.

import { emptyPattern, type Song } from '../../song/types';
import { KICK, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { BREAK_IN_THREE, TRACKS, T_BASS, T_CHORD, T_KICK, T_NOISE, T_SECOND, T_SUB, T_TUNE, build, crash, drums, harmony, hush, noise, reese, rise, sub, sweep, wide, type Chords, type Span } from './beats';

const BAR = 12;

const [SUB, REESE, VIOLIN, PULSE, WIDE, LEAD, NOISE, KIT] = Array(8).keys();

/** Bars 1 to 10: thunder far away. */
const THUNDER = `G-4/1 G-3*11 | F-4 G-3*11 | D#4 G-3*11 | D-4 G-3*7 G-3/2 . | ./12
  D-5/1 D-4*11 | C-5 D-4*11 | A#4 D-4*11 | A-4 D-4*7 D-4/2 . | ./1 D-5 C-5 A#4 A-4 G-4 F#4 E-4 D-4 C-4 A#3 A-3`;
/** Bars 11 to 18: one note for a bar, and then the hail comes down. */
const HAIL = `G-3/1*12 | G-3 G-5 F-5 D#5 D-5 C-5 A#4 A-4 G-4 F-4 D#4 D-4 | C-4*12 | C-4 A#5 A-5 G-5 F-5 D#5 D-5 C-5 A#4 A-4 G-4 F-4
  D#4*12 | D#4 D-6 C-6 A#5 A-5 G-5 F#5 E-5 D-5 C-5 A#4 A-4 | G-4*12`;
const HAIL_ON = 'G-4/1 D-6 C-6 A#5 A-5 G-5 F#5 E-5 D-5 C-5 A#4 A-4 | G-4*12 | D-5 G-4*3 D-5 G-4*3 D-5 G-4*3';
/** Bars 21 to 31: gusts from below, and down the chord. */
const FALL = 'A#5/1 G-5 D-5 A#4 A#5 G-5 D-5 A#4 A#5 G-5 D-5 A#4 | D-5 A#4 G-4 D-4 D-5 A#4 G-4 D-4 D-5 A#4 G-4 D-4 | G-4 D-4 A#3 G-3 G-4 D-4 A#3 G-3 G-4 D-4 A#3 G-3';
const GUST_A = 'A-4 A#4 C-5 D-5 E-5 F#5 G-5 A-5/2 .';
const GUST_B = 'A#4 C-5 D-5 D#5 F#5 G-5 A-5 A#5/2 .';
const GUST_D = 'D-5 E-5 F#5 G-5 A-5 A#5 C-6 D-6/2 .';
const GUSTS = `D-4/1 ${GUST_A} | ./1 ${GUST_A} | ./1 ${GUST_B} | ./1 ${GUST_D} | ./1 ${GUST_D} | ./1 ${GUST_A} | ./1 ${GUST_B} | ./1 ${GUST_D}`;
/** Two notes in turn for a whole bar. */
const shake = (a: string, b: string) => `${a}/1 ${b} ${a} ${b} ${a} ${b} ${a} ${b} ${a} ${b} ${a} ${b}`;
/** Bars 32 to 43: trembling, a run upwards, and the violin alone. */
const TREMBLE = [shake('G-4', 'B-4'), shake('G-4', 'C-5'), shake('G-4', 'C#5'), shake('A-4', 'D-5'), shake('A-4', 'D-5'), shake('A-4', 'C#5')].join(' | ');
const UPWARD = 'D-5/1 D-4 E-4 F-4 G-4 A-4 B-4 C#5 D-5 A-4 B-4 C#5 | D-5 E-5 F-5 G-5 A-5 D-5 E-5 F-5 G-5 A-5 B-5 C#6 | D-6/4 ./1 A-5*2 C#6*2 E-6*2 A-6';
/** A note of the tune, and the violin's own A and D between. */
const alone = (notes: string) => notes.split(' ').map((note) => `${note}/1 A-5 D-4 A-5`).join(' ');
const ALONE = `${alone('A-6 G-6 F-6')} | ${alone('E-6 F-6 G-6')} | ${alone('A-6 G-6 F-6')}`;
/** Bars 55 to 63: the bass runs, and the violin climbs up nine chords. */
const CLIMB = `D-4/2*3 D-5 F-5 A-5 | A#5 D-4*2 D-5 G-5 A#5 | A#5 E-4*2 E-5 G-5 A#5 | A-5 F-4*2 C-5 F-5 A-5 | A-5 D-4*2 D-5 F-5 A-5
  G-5 D#4*2 A#4 D#5 G-5 | G-5 C-4*2 C-5 D#5 G-5 | G-5 D-4*2 B-4 D-5 G-5 | F-5 D-4*2 B-4 D-5 F-5`;
const BASS_RUNS = `D-3/1 D-4 C-4 A#3 A-3 G-3 F-3 E-3 D-3/2 . | G-2/1 G-3 F-3 D#3 D-3 C-3 A#2 A-2 G-2/2 . | C-3/1 C-4 A#3 A-3 G-3 F-3 E-3 D-3 C-3/2 .
  F-2/1 F-3 E-3 D-3 C-3 A#2 A-2 G-2 F-2/2 . | A#2/1 A#3 A-3 G-3 F-3 D#3 D-3 C-3 A#2/2 . | D#2/1 D#3 D-3 C-3 A#2 A-2 G-2 F-2 D#2/2 .
  G#2/1 G#3 G-3 F-3 D#3 D-3 C-3 A#2 G#2/2 . | B-2/1 B-3 A-3 G-3 F-3 D#3 D-3 C-3 B-2/2 . | G-2/1 G-3 F-3 D#3 D-3 C-3 B-2 A-2 G-2/2 .`;
/** Bars 97 to 101: always higher over the same D. */
const RISE = `D-4/1*4 F#4 D-4*3 A-4 D-4*3 | A#4 D-4*3 C-5 D-4*3 D-5 D-4*3 | D#5 D-4*3 F#5 D-4*3 G-5 D-4*3 | A-5 D-4*3 A#5 D-4*3 C-6 D-4*3
  D-6 D-5 C-5 A#4 A-4 G-4 F#4 E-4 D-4 C-4 A#3 A-3`;
/** Bars 109 to 119. */
const jump = (notes: string) => notes.split(' ').map((note) => `${note}/1 G-4 G-3 G-4`).join(' ');
const JUMPS = `${jump('D-5 D#5 F#5')} | ${jump('G-5 F-5 D#5')} | ${jump('D-5 D#5 F#5')} | ${jump('G-5 F-5')} D#5 G-4 G-3 D#5`;
const WHIRL = 'D#4/1 D-4 F#4 E-4 G-4 F#4 A-4 G-4 A#4 A-4 C-5 A#4 | D-5 C-5 D#5 D-5 F-5 E-5 G-5 F#5 A-5 G-5 A#5 A-5';
const WHIRLS = `D-5/1 G-4 A-4 A#4 C-5 D-5 E-5 F#5 G-5 A-5 A#5 A-5 | G-5 F-5 D#5 D-5 C-5 A#4 A-4 G-4 F#4 E-4 D-4 C-4 | ${shake('A#3', 'G-3')} | ${WHIRL} | ${WHIRL}`;
/** Bars 120 to 129. */
const LAST = `D-4/1*12 | G-4 D-4 A#3 G-3 G-4 D-4 A#3 G-3 G-4 D-4 A#3 G-3 | G-4*12 | F#4*12 | G-4 D-4 A#3 G-3 G-4 D-4 A#3 G-3 G-4 D-4 A#3 G-3 | G-4*12 | F#4*12
  G-4*4 A#4*4 D-5*4 | G-5*4 A#5*4 G-5*4 | D-5*4 A#4*4 G-4*4`;

const CHORDS: Chords = {
  Gm: ['G-1', 'A#3', 'D-4', 'G-4'],
  'Gm/Bb': ['A#1', 'A#3', 'D-4', 'G-4'],
  D: ['D-2', 'A-3', 'D-4', 'F#4'],
  'Gm/D': ['D-2', 'A#3', 'D-4', 'G-4'],
  Cm: ['C-2', 'G-3', 'C-4', 'D#4'],
  Eb: ['D#2', 'G-3', 'A#3', 'D#4'],
  G7: ['G-1', 'G-3', 'B-3', 'F-4'],
  A7: ['A-1', 'G-3', 'C#4', 'E-4'],
  A: ['A-1', 'A-3', 'C#4', 'E-4'],
  Dm: ['D-2', 'A-3', 'D-4', 'F-4'],
  C7: ['C-2', 'G-3', 'A#3', 'E-4'],
  F: ['F-1', 'A-3', 'C-4', 'F-4'],
  Bb: ['A#1', 'A#3', 'D-4', 'F-4'],
  Ab: ['G#1', 'G#3', 'C-4', 'D#4'],
};

export function summerStorm(): Song {
  const parts: [name: string, bars: number, tune: string, chords: string][] = [
    ['Far away', 5, '', 'Gm'],
    ['Thunder', 10, THUNDER, 'Gm Gm Gm Gm Gm D D D D D'],
    ['Hail', 7, HAIL, 'Gm Gm Cm Cm Eb Eb Gm'],
    ['Hail, on', 3, HAIL_ON, 'Gm Gm Gm'],
    ['Gusts', 8, GUSTS, 'D D Gm/D D D D Gm/D D'],
    ['Falling', 3, FALL, 'Gm Gm Gm'],
    ['Trembling', 6, TREMBLE, 'G7 Cm A7 Dm A A'],
    ['Alone', 6, `${UPWARD} ${ALONE}`, 'Dm Dm Dm Dm Dm Dm'],
    ['Climbing', 9, CLIMB, 'Dm Gm C7 F Bb Eb Ab G7 G7'],
    ['Higher', 5, RISE, 'D D D D D'],
    ['Hail II', 7, HAIL, 'Gm Gm Cm Cm Eb Eb Gm'],
    ['Jumps', 4, JUMPS, 'Gm Gm Gm Gm'],
    ['Whirl', 7, WHIRLS, 'Gm Gm Gm D D D D'],
    ['Last hail', 10, LAST, 'D Gm/Bb Cm D Gm/Bb Cm D Gm Gm Gm'],
    ['The end', 2, 'G-4/6 ./18', 'Gm Gm'],
  ];
  const sheet = emptyPattern(TRACKS.length, parts.reduce((sum, [, bars]) => sum + bars, 0) * BAR);
  const low = { track: T_SUB, inst: SUB, vol: 0x6c, hold: 3 };
  const growl = { track: T_BASS, inst: REESE, vol: 0x68, hold: BAR };
  const pads = { track: T_CHORD, inst: WIDE, vol: 0x54, hold: BAR };
  const stabs = { ...pads, vol: 0x58, hold: 2 };
  const HELD = 'X...........';
  const ROLLING = 'X..x..x...x.X..x....x.x.';

  let at = 0;
  for (const [name, bars, tune, chords] of parts) {
    const span: Span = [at, at + bars * BAR];
    const end = span[1];
    const isHail = name.startsWith('Hail');
    const isLast = name === 'Last hail' || name === 'Hail II';
    if (tune) play(sheet, T_TUNE, VIOLIN, tune, { at, vol: isLast ? 0x70 : 0x68 });

    if (name === 'Far away') {
      drums(sheet, KIT, span, { hats: BREAK_IN_THREE.hats });
      harmony(sheet, CHORDS, chords, BAR, span, { bass: [[growl, HELD]] });
      sweep(sheet, T_BASS, REESE, [at + 2, end - 4], 56, 110);
      rise(sheet, NOISE, [at + 2 * BAR, end]);
    } else if (name === 'Thunder') {
      // The orchestra stops twice, and so do the drums.
      for (const [from, to] of [[0, 4], [5, 9]]) {
        const some: Span = [at + from * BAR, at + to * BAR];
        drums(sheet, KIT, some, from ? { ...BREAK_IN_THREE, kick: undefined } : { hats: BREAK_IN_THREE.hats, clap: BREAK_IN_THREE.clap });
        harmony(sheet, CHORDS, from ? 'D' : 'Gm', BAR, some, { bass: [[{ ...low, hold: BAR }, HELD], [growl, HELD]] });
        play(sheet, T_SECOND, PULSE, from ? 'D-4/2 .*5 | C-4 .*5 | A#3 .*5 | A-3 .*5' : 'G-3/2 .*5 | F-3 .*5 | D#3 .*5 | D-3 .*5', { at: some[0], vol: 0x68 });
        crash(sheet, KIT, some[0], 0x54);
      }
      for (const t of [T_SUB, T_BASS]) off(sheet, end - BAR, t);
      build(sheet, KIT, NOISE, [end - 3 * BAR, end - 4]);
    } else if (name === 'The end') {
      harmony(sheet, CHORDS, 'Gm', BAR, [at, at + BAR], { bass: [[{ ...low, vol: 0x74, hold: 6 }, HELD], [{ ...growl, hold: 6 }, HELD]], chords: [{ ...stabs, vol: 0x64, hold: 6 }, HELD] });
      put(sheet, at, T_KICK, KICK, KIT, 0x74);
      crash(sheet, KIT, at, 0x68);
    } else if (name === 'Trembling' || name === 'Alone') {
      // Half as fast, and then the violin with only the chords.
      harmony(sheet, CHORDS, chords, BAR, span, { bass: [[{ ...low, hold: BAR }, HELD]], chords: [pads, HELD] });
      if (name === 'Trembling') drums(sheet, KIT, span, { kick: 'X.......................', snare: '............X...........', hats: BREAK_IN_THREE.hats });
      crash(sheet, KIT, at, 0x54);
    } else if (name === 'Climbing') {
      harmony(sheet, CHORDS, chords, BAR, span, { chords: [pads, HELD] });
      play(sheet, T_BASS, REESE, BASS_RUNS, { at, vol: 0x68 });
      play(sheet, T_SUB, SUB, BASS_RUNS, { at, vol: 0x64, up: -1 });
      play(sheet, T_SECOND, PULSE, BASS_RUNS, { at, vol: 0x58 });
      drums(sheet, KIT, span, { kick: 'X...', hats: BREAK_IN_THREE.hats, clap: '....X.......X.......X...' });
    } else if (name === 'Higher') {
      harmony(sheet, CHORDS, chords, BAR, span, { bass: [[{ ...low, hold: 1 }, 'x']], chords: [pads, HELD] });
      build(sheet, KIT, NOISE, [at, end - 4]);
      hush(sheet, [end - 4, end]);
    } else {
      harmony(sheet, CHORDS, chords, BAR, span, { bass: [[low, ROLLING], [growl, HELD]], chords: isHail || isLast ? [stabs, 'X..X..X.....'] : [{ ...pads, vol: 0x4c }, HELD] });
      drums(sheet, KIT, span, BREAK_IN_THREE);
      if (isLast || name === 'Jumps' || name === 'Falling') play(sheet, T_SECOND, LEAD, tune, { at, vol: 0x58, up: -1 });
      put(sheet, at, T_BASS, null, REESE, -1, 'C', 128);
      if (name !== 'Hail, on') crash(sheet, KIT, at);
    }
    // What was held in the part before ends here, unless this one goes on with it.
    for (let t = T_SECOND; t < T_NOISE; t++) if (at && sheet.cells[at][t].note < 0) off(sheet, at, t);
    at = end;
  }

  return piece({
    title: 'Summer Storm (Drum and Bass)',
    bpm: 170,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      sub(0.8),
      reese(0.95),
      instrument('Stadium Pluck', 0.68, { pan: -0.08, delaySend: 0.1, reverbSend: 0.22 }, { aR: 0.2 }),
      instrument('Raider Pulse', 0.8, { pan: 0.2, reverbSend: 0.15 }, { cutoff: 1100 }),
      wide(0.38),
      instrument('Bedrock Lead', 0.58, { pan: 0.1, delaySend: 0.08, reverbSend: 0.18 }, { lfoPitch: 0 }),
      noise(0.5),
      instrument('Dusty Tape Kit', 0.8, { reverbSend: 0.06 }, { kickTune: 50, kickDecay: 0.3, kickPunch: 0.8, snareTune: 200, snareSnappy: 0.8, snareDecay: 0.22, snareLevel: 0.9, hatTone: 0.65, hatLevel: 0.42, drumTone: 0.65, drumDrive: 0.5, drumRoom: 0.25 }),
    ],
    sheet,
    parts: parts.map(([name, bars]): [string, number] => [name, bars * BAR]),
    fx: { delayTime: 0.75, delayFeedback: 0.3, reverbSize: 0.7, reverbDecay: 2.4 },
  });
}
