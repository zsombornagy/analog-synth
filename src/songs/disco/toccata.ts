// Johann Sebastian Bach, Toccata and Fugue in D minor, around 1705, as space disco. About a third of the piece.
//
// The start is free, as on the organ. Then its quick groups of three run over a beat in four. The tune of the fugue goes
// back to the same A after every note, which is how sequencers play, and it moves through its chords in fifths, as many
// disco songs do.

import { emptyPattern, type Song } from '../../song/types';
import { CYMBAL, KICK, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { disco, fill, harmony, roll, sweep, type Chords, type Span } from './groove';

const BAR = 16;
const HALF = 8;

const TRACKS = ['Tune', 'Second', 'Chord 1', 'Chord 2', 'Chord 3', 'Bass', 'Kick', 'Clap', 'Hats', 'Bell'];
const [T_TUNE, T_SECOND, T_CHORD, , , T_BASS, T_KICK, T_CLAP, T_HATS, T_BELL] = TRACKS.keys();
const [BASS, ORGAN, ARP, PLUCK, STRINGS, LEAD, KIT] = [0, 1, 2, 3, 4, 5, 6];
const kit = { inst: KIT, kick: T_KICK, clap: T_CLAP, hats: T_HATS, bell: T_BELL };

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

export function toccata(): Song {
  const parts: [name: string, bars: number][] = [
    ['The organ', 6], ['One chord', 4], ['Threes', 8], ['Down', 8], ['Fugue', 8], ['Round', 8], ['Space', 8], ['Fugue II', 8], ['Round II', 8], ['Close', 4],
  ];
  const sheet = emptyPattern(TRACKS.length, parts.reduce((sum, [, bars]) => sum + bars, 0) * BAR);
  const start = (name: string) => parts.slice(0, parts.findIndex(([n]) => n === name)).reduce((sum, [, bars]) => sum + bars, 0) * BAR;
  const span = (at: number, bars: number): Span => [at, at + bars * BAR];
  const bass = { track: T_BASS, inst: BASS, vol: 0x68, hold: 2 };
  const pads = { track: T_CHORD, inst: STRINGS, vol: 0x54, hold: HALF };
  const HELD = 'X.......';
  /** Two short notes and a higher one, all the time. */
  const GALLOP = 'X.xhX.xh';

  OPENING.forEach((notes, i) => {
    play(sheet, T_TUNE, ORGAN, notes, { at: i * 2 * BAR, vol: 0x70 });
    if (i < 2) play(sheet, T_SECOND, ORGAN, notes, { at: i * 2 * BAR, vol: 0x5c, up: -1 });
  });
  // The notes of a chord come in one by one over a low D, and all of them give way to D major.
  let at = start('One chord');
  play(sheet, T_BASS, BASS, 'D-2/62', { at, vol: 0x60 });
  const enter = (track: number, wait: number, dark: string, bright: string) => {
    if (wait) play(sheet, track, ORGAN, `./${wait} ${dark}/${2 * BAR - wait} ${bright}/28`, { at, vol: 0x64 });
    else play(sheet, track, ORGAN, `${dark}/${2 * BAR} ${bright}/28`, { at, vol: 0x64 });
  };
  enter(T_CHORD, 0, 'C#3', 'D-3');
  enter(T_CHORD + 1, 4, 'E-3', 'F#3');
  enter(T_CHORD + 2, 8, 'A#3', 'A-3');
  enter(T_SECOND, 12, 'C#4', 'D-4');
  enter(T_TUNE, 16, 'E-4', 'F#4');
  roll(sheet, kit, span(at + 3 * BAR, 1));

  at = start('Threes');
  for (const [i, up] of [[0, 0], [1, 1]]) {
    play(sheet, T_TUNE, ARP, THREES, { at: at + i * 4 * BAR, vol: 0x64, up });
    play(sheet, T_SECOND, PLUCK, THREES, { at: at + i * 4 * BAR, vol: 0x54, up: up - 1 });
  }
  harmony(sheet, CHORDS, 'Dm Dm Bb Bb A A A A', BAR, span(at, 8), { bass: [bass, GALLOP] });
  // An answer in the empty bar.
  play(sheet, T_TUNE, PLUCK, 'A-5/1 G-5 A-5/4 ./2 E-5/2 F-5 C#5 .', { at: at + 3 * BAR, vol: 0x60 });
  play(sheet, T_TUNE, PLUCK, 'A-5/1 G-5 A-5/4 ./2 E-5/2 F-5 C#5 .', { at: at + 7 * BAR, vol: 0x64 });
  disco(sheet, kit, span(at, 4), 1);
  disco(sheet, kit, span(at + 4 * BAR, 4), 2);
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x64);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Down');
  play(sheet, T_TUNE, ARP, DOWN, { at, vol: 0x68 });
  play(sheet, T_SECOND, PLUCK, DOWN, { at, vol: 0x58, up: -1 });
  play(sheet, T_TUNE, LEAD, 'C#5/16 | E-5/12 A-4/1 B-4 C#5 E-5 | D-5/14 .', { at: at + 5 * BAR, vol: 0x64 });
  harmony(sheet, CHORDS, 'Eo Dm C Bb Am Gm F Eo Dm C#o C#o C#o A A Dm Dm', HALF, span(at, 8), { bass: [bass, GALLOP], chords: [pads, HELD] });
  disco(sheet, kit, span(at, 8), 3);
  fill(sheet, kit, at + 8 * BAR);

  /** The tune by itself, then the answer over it, and the way through the chords. */
  const fugue = (tune: number, size: number) => {
    play(sheet, T_SECOND, tune, SUBJECT, { at, vol: 0x64 });
    if (size > 2) play(sheet, T_TUNE, LEAD, SUBJECT, { at, vol: 0x54, up: 1 });
    play(sheet, T_TUNE, tune, ANSWER, { at: at + 2 * BAR, vol: 0x64 });
    play(sheet, T_SECOND, PLUCK, UNDER_ANSWER, { at: at + 2 * BAR, vol: 0x58 });
    play(sheet, T_TUNE, PLUCK, TURNS, { at: at + 4 * BAR, vol: 0x68 });
    play(sheet, T_SECOND, tune, UNDER_TURNS, { at: at + 4 * BAR, vol: 0x5c });
  };
  at = start('Fugue');
  fugue(ARP, 1);
  harmony(sheet, CHORDS, SUBJECT_CHORDS, HALF, span(at, 8), { bass: [bass, GALLOP] });
  disco(sheet, kit, span(at, 4), 1);
  disco(sheet, kit, span(at + 4 * BAR, 4), 2);
  sweep(sheet, T_SECOND, ARP, [at, at + 2 * BAR], 88, 128);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Round');
  play(sheet, T_TUNE, ARP, HIGH, { at, vol: 0x68 });
  play(sheet, T_SECOND, PLUCK, HIGH, { at, vol: 0x54, up: -1 });
  harmony(sheet, CHORDS, HIGH_CHORDS, HALF, span(at, 8), { bass: [bass, GALLOP], chords: [pads, HELD] });
  disco(sheet, kit, span(at, 8), 3);

  // The beginning again, slowly, over held chords.
  at = start('Space');
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x60);
  play(sheet, T_TUNE, LEAD, 'A-5/2 G-5 A-5/20 ./8 | G-5/2 F-5 E-5 D-5 C#5/4 D-5/16 ./4', { at, vol: 0x64 });
  play(sheet, T_TUNE, LEAD, 'A-4/2 G-4 A-4/20 ./8 | E-4/4 F-4 C#4 D-4/16 ./4', { at: at + 4 * BAR, vol: 0x64 });
  play(sheet, T_SECOND, ARP, `${SUBJECT} ${SUBJECT} ${SUBJECT} ${SUBJECT}`, { at, vol: 0x3c });
  harmony(sheet, CHORDS, 'Dm Bb Gm A Dm Bb Gm A', BAR, span(at, 8), { bass: [{ ...bass, hold: 14 }, 'X...............'], chords: [{ ...pads, vol: 0x5c, hold: BAR }, 'X...............'] });
  sweep(sheet, T_SECOND, ARP, [at, at + 8 * BAR - 4], 80, 132);
  strikeKick(at + 4 * BAR);
  roll(sheet, kit, span(at + 6 * BAR, 2));

  at = start('Fugue II');
  fugue(ARP, 3);
  harmony(sheet, CHORDS, SUBJECT_CHORDS, HALF, span(at, 8), { bass: [bass, GALLOP], chords: [pads, HELD] });
  disco(sheet, kit, span(at, 8), 3);
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x64);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Round II');
  play(sheet, T_TUNE, ARP, HIGH, { at, vol: 0x6c });
  play(sheet, T_SECOND, LEAD, HIGH, { at, vol: 0x58, up: -1 });
  harmony(sheet, CHORDS, HIGH_CHORDS, HALF, span(at, 8), { bass: [bass, GALLOP], chords: [{ ...pads, vol: 0x5c }, HELD] });
  disco(sheet, kit, span(at, 8), 3);

  // The organ has the last word.
  at = start('Close');
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x64);
  put(sheet, at, T_KICK, KICK, KIT, 0x74);
  for (let t = T_CHORD; t <= T_BASS; t++) off(sheet, at, t);
  play(sheet, T_TUNE, ORGAN, OPENING[0], { at, vol: 0x70 });
  play(sheet, T_SECOND, ORGAN, OPENING[0], { at, vol: 0x5c, up: -1 });
  at += 2 * BAR;
  play(sheet, T_BASS, BASS, 'D-2/24', { at, vol: 0x68 });
  ['D-3', 'F#3', 'A-3'].forEach((note, i) => play(sheet, T_CHORD + i, ORGAN, `${note}/24`, { at, vol: 0x64 }));
  play(sheet, T_SECOND, ORGAN, 'D-4/24', { at, vol: 0x64 });
  play(sheet, T_TUNE, ORGAN, 'F#4/24', { at, vol: 0x64 });
  put(sheet, at, T_KICK, KICK, KIT, 0x74);
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x64);

  /** Two bars of a kick on every beat before the roll. */
  function strikeKick(from: number) {
    for (let row = from; row < from + 4 * BAR; row += 4) put(sheet, row, T_KICK, KICK, KIT, 0x6c);
  }

  return piece({
    title: 'Toccata in D Minor (Space Disco)',
    bpm: 122,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      instrument('Bedrock Bass', 0.86, { reverbSend: 0.04 }, { osc2Oct: 0, cutoff: 480 }),
      instrument('Big Sky Brass', 0.56, { reverbSend: 0.6 }, { aA: 0.005, aR: 0.6, cutoff: 1500 }),
      instrument('Horizon Arp', 0.86, { pan: 0.18, delaySend: 0.22, reverbSend: 0.25 }, { cutoff: 2200 }),
      instrument('Stadium Pluck', 0.56, { pan: -0.18, delaySend: 0.18, reverbSend: 0.3 }, { aR: 0.4 }),
      instrument('Silver Strings', 0.42, { reverbSend: 0.45 }, { aA: 0.06, fA: 0.1, aR: 0.6, cutoff: 2600 }),
      instrument('Sunset Lead', 0.42, { delaySend: 0.25, reverbSend: 0.4 }),
      instrument('Rhythm 78', 0.66, { reverbSend: 0.1 }),
    ],
    sheet,
    parts: parts.flatMap(([name, bars]): [string, number][] => (bars > 6 ? [[name, 4 * BAR], [`${name}, on`, (bars - 4) * BAR]] : [[name, bars * BAR]])),
    fx: { delayTime: 0.75, delayFeedback: 0.38, reverbSize: 0.85, reverbDecay: 4 },
  });
}
