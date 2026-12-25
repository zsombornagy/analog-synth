// Ludwig van Beethoven, Für Elise, 1810, as electronic dance music, or EDM.
//
// The piece has six short notes in a bar, and dance music has sixteen. Each of its bars is therefore stretched to eight, by
// holding the first note longer. The quick notes that lead into the tune are eight already, so that they fit as they are.
//
// It is built as many club songs are: the tune almost alone, a build-up, and a drop in which the chords carry it.

import { emptyPattern, type Song } from '../../song/types';
import { KICK, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { HOUSE, TRACKS, T_BASS, T_CHORD, T_KICK, T_SECOND, T_SUB, T_TUNE, build, crash, drums, harmony, hush, noise, reese, rise, sub, sweep, wide, type Chords, type Span } from './beats';

const BAR = 16;
const HALF = 8;

const [SUB, BASS, PLUCK, STRINGS, WIDE, LEAD, NOISE, KIT] = Array(8).keys();

const LEAD_IN = 'E-5/1 D#5 E-5 D#5 E-5 B-4 D-5 C-5';
const THEME = `${LEAD_IN} | A-4/5 C-4/1 E-4 A-4 | B-4/5 E-4/1 G#4 B-4 | C-5/5 E-4/3 | ${LEAD_IN} | A-4/5 C-4/1 E-4 A-4 | B-4/5 E-4/1 C-5 B-4`;
const HOME = `${THEME} | A-4/8`;
/** The end that goes on to the second part. */
const ONWARD = `${THEME} | A-4/5 B-4/1 C-5 D-5`;
/** Down in three steps, and then only E and D sharp until the tune is back. */
const ANSWER = 'E-5/5 G-4/1 F-5 E-5 | D-5/5 F-4/1 E-5 D-5 | C-5/5 E-4/1 D-5 C-5 | B-4/5 E-4/3';
const LADDER = 'E-4/2 E-5 E-5 E-6 | D#5/2 E-5 D#5 E-5 | D#5/1 E-5 D#5 E-5 D#5 E-5 D#5 E-5 | D#5 E-5 D#5 E-5 D#5 E-5 D#5 .';
/** The sunny part in F major. */
const SUNNY = 'C-5/5 F-5/2 E-5/1 | E-5/2 D-5 A#5/3 A-5/1 | A-5/2 G-5 F-5/1 E-5 D-5 C-5 | A#4/2 A-4 A-4/1 G-4 A-4 A#4 | C-5/6 D-5/1 D#5 | E-5/4 E-5/1 F-5/2 A-4/1 | C-5/5 D-5/2 B-4/1 | C-5/8';
/** The dark part over a bass that stays on A, in four voices. */
const DARK = [
  'C#5/8 | D-5/6 E-5/1 F-5 | F-5/5 F-5/3 | E-5/8 | D-5/6 C-5/1 B-4 | A-4/5 A-4/3 | A-4/3 C-5/3 B-4/2 | A-4/8 | C#5/8 | D-5/6 E-5/1 F-5 | F-5/5 F-5/3 | F-5/8 | D#5/6 D-5/1 C-5 | A#4/5 A-4/3 | G#4/5 G#4/3 | A-4/4 B-4',
  'A#4/8 | A-4/6 C#5/1 D-5 | D-5/5 D-5/3 | C-5/8 | F-4/6 E-4/1 D-4 | F#4/5 C-4/3 | C-4/3 E-4/3 D-4/2 | C-4/8 | A#4/8 | A-4/6 C#5/1 D-5 | D-5/5 D-5/3 | D-5/8 | G-4/6 F-4/1 D#4 | F-4/5 F-4/3 | F-4/5 F-4/3 | E-4/4*2',
  'G-4/8 | F-4 | G#4/5 G#4/3 | A-4/8 | A-3 | C-4/5 A-3/3 | A-3/6 G#3/2 | A-3/8 | G-4 | F-4 | A-4 | A#4 | A#3 | D-4 | D-4 | C-4/4 G#3',
  'E-4/8 | D-4 | F-4 | E-4 | F-3 | F#3 | E-3 | E-3 | E-4 | D-4 | F-4 | F-4 | G-3 | F-3 | B-3 | A-3/4 E-3',
];
/** Up the chord of A minor, and down again over every key. */
const RUN = 'A-3/1 C-4 E-4 A-4 C-5 E-5 D-5 C-5 B-4 A-4 C-5 E-5 A-5 C-6 E-6 D-6 | C-6 B-5 A#5 A-5 G#5 G-5 F#5 F-5 E-5 D#5 E-5 D#5 E-5 D#5 E-5 D#5';

const CHORDS: Chords = {
  Am: ['A-1', 'A-3', 'C-4', 'E-4'],
  E: ['E-1', 'G#3', 'B-3', 'E-4'],
  C: ['C-2', 'G-3', 'C-4', 'E-4'],
  G: ['G-1', 'G-3', 'B-3', 'D-4'],
  F: ['F-1', 'A-3', 'C-4', 'F-4'],
  Bb: ['A#1', 'A#3', 'D-4', 'F-4'],
  C7: ['C-2', 'A#3', 'C-4', 'E-4'],
  Dm: ['D-2', 'A-3', 'D-4', 'F-4'],
  // For the dark part only the bass is used.
  Ds: ['D#2'],
  As: ['A#1'],
  B: ['B-1'],
};
const UNDER_THEME = 'Am Am E Am E Am E Am';
const UNDER_ANSWER = 'C G Am E E E E E';

export function furElise(): Song {
  const parts: [name: string, bars: number][] = [
    ['Tune', 8], ['Answer', 8], ['Build', 4], ['Drop', 8], ['Answer II', 8], ['In the sun', 8],
    ['In the dark', 8], ['Run', 2], ['Drop II', 8], ['Everybody', 8], ['Last time', 4], ['Close', 4],
  ];
  const sheet = emptyPattern(TRACKS.length, parts.reduce((sum, [, bars]) => sum + bars, 0) * BAR);
  const start = (name: string) => parts.slice(0, parts.findIndex(([n]) => n === name)).reduce((sum, [, bars]) => sum + bars, 0) * BAR;
  const span = (at: number, bars: number): Span => [at, at + bars * BAR];

  // Everything that is held starts just after the kick, which leaves room for it. This is the pumping of dance music.
  const low = { track: T_SUB, inst: SUB, vol: 0x6c, hold: 2 };
  const bass = { track: T_BASS, inst: BASS, vol: 0x64, hold: 2 };
  const saws = { track: T_CHORD, inst: WIDE, vol: 0x64, hold: 3 };
  const pads = { track: T_CHORD, inst: STRINGS, vol: 0x50, hold: HALF };
  const OFF_BEAT = '..X.';
  const PUMP = '.X..';
  /** The chords of the drop: three, three and two. */
  const PUSH = 'X..X..X.';
  const HELD = 'X.......';

  const drop = (at: number, chords: string, push = PUSH) => {
    harmony(sheet, CHORDS, chords, HALF, span(at, 8), { bass: [[low, OFF_BEAT], [bass, '..Xx']], chords: [saws, push] });
    drums(sheet, KIT, span(at, 8), HOUSE);
    crash(sheet, KIT, at);
    crash(sheet, KIT, at + 4 * BAR, 0x50);
  };

  // The tune over soft chords.
  let at = start('Tune');
  play(sheet, T_TUNE, PLUCK, `${HOME} ${ONWARD}`, { at, vol: 0x64 });
  harmony(sheet, CHORDS, UNDER_THEME, HALF, span(at, 8), { chords: [{ ...pads, vol: 0x44 }, HELD] });
  drums(sheet, KIT, span(at + 4 * BAR, 4), { kick: HOUSE.kick, shaker: HOUSE.shaker });
  rise(sheet, NOISE, span(at + 6 * BAR, 2));

  at = start('Answer');
  play(sheet, T_TUNE, PLUCK, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x68 });
  play(sheet, T_SECOND, LEAD, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x4c });
  harmony(sheet, CHORDS, `${UNDER_ANSWER} ${UNDER_THEME}`, HALF, span(at, 8), { bass: [[low, OFF_BEAT]], chords: [pads, HELD] });
  drums(sheet, KIT, span(at, 8), { kick: HOUSE.kick, clap: HOUSE.clap, shaker: HOUSE.shaker });
  crash(sheet, KIT, at, 0x50);

  // The first notes of the tune again and again, always closer together.
  at = start('Build');
  const TEASE = `${'E-5/1 D#5 E-5 D#5 E-5 D#5 E-5 D#5 '.repeat(2)} | ${'E-5 D#5 E-5 D#5 '.repeat(4)} | ${'E-5 D#5 '.repeat(8)}`;
  play(sheet, T_TUNE, PLUCK, TEASE, { at, vol: 0x64 });
  play(sheet, T_SECOND, LEAD, TEASE, { at: at + BAR, vol: 0x48 });
  harmony(sheet, CHORDS, 'E', BAR, span(at, 3), { chords: [{ ...saws, vol: 0x48, hold: 2 }, PUMP] });
  sweep(sheet, T_TUNE, PLUCK, [at, at + 3 * BAR], 80, 150);
  build(sheet, KIT, NOISE, [at, at + 3 * BAR + HALF]);
  // Only what leads into the tune, and then everything.
  hush(sheet, [at + 3 * BAR + HALF, at + 4 * BAR]);
  for (const t of [T_CHORD, T_CHORD + 1, T_CHORD + 2, T_SECOND]) off(sheet, at + 3 * BAR + HALF, t);

  at = start('Drop');
  play(sheet, T_TUNE, LEAD, `${HOME} ${ONWARD}`, { at, vol: 0x70 });
  play(sheet, T_SECOND, PLUCK, `${HOME} ${ONWARD}`, { at, vol: 0x64, up: 1 });
  put(sheet, at, T_SECOND, null, PLUCK, -1, 'C', 128);
  drop(at, UNDER_THEME);

  at = start('Answer II');
  play(sheet, T_TUNE, LEAD, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x70 });
  play(sheet, T_SECOND, PLUCK, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x64, up: 1 });
  drop(at, `${UNDER_ANSWER} ${UNDER_THEME}`);

  at = start('In the sun');
  play(sheet, T_TUNE, STRINGS, SUNNY, { at, vol: 0x70 });
  play(sheet, T_SECOND, PLUCK, SUNNY, { at, vol: 0x58 });
  play(sheet, T_TUNE, LEAD, `${ANSWER} ${LADDER}`, { at: at + 4 * BAR, vol: 0x64 });
  play(sheet, T_SECOND, PLUCK, `${ANSWER} ${LADDER}`, { at: at + 4 * BAR, vol: 0x58, up: 1 });
  harmony(sheet, CHORDS, `F Bb C7 F Am Dm G C ${UNDER_ANSWER}`, HALF, span(at, 8), { bass: [[low, OFF_BEAT]], chords: [{ ...saws, vol: 0x50 }, '.X.x.X.x'] });
  drums(sheet, KIT, span(at, 8), { ...HOUSE, open: undefined });
  crash(sheet, KIT, at);

  // Without drums. Beethoven repeats the low A here in even notes, as a dance bass does.
  at = start('In the dark');
  DARK.forEach((voice, i) => play(sheet, i ? T_CHORD + i - 1 : T_TUNE, STRINGS, voice, { at, vol: i ? 0x54 : 0x68 }));
  off(sheet, at, T_SECOND);
  harmony(sheet, CHORDS, 'Am Am Am Am Dm Ds E Am Am Am Am As As As B C', HALF, span(at, 8), { bass: [[{ ...bass, vol: 0x60, hold: 1 }, 'x.o.x.o.'], [{ ...low, vol: 0x58, hold: HALF }, HELD]] });
  play(sheet, T_BASS, BASS, 'E-2/1 . E-2 .', { at: at + 7 * BAR + 12, vol: 0x58 });
  play(sheet, T_SUB, SUB, 'E-1/4', { at: at + 7 * BAR + 12, vol: 0x58 });
  sweep(sheet, T_BASS, BASS, [at, at + 8 * BAR], 80, 150);
  crash(sheet, KIT, at, 0x50);
  drums(sheet, KIT, span(at + 4 * BAR, 4), { hats: HOUSE.hats, shaker: HOUSE.shaker });

  // Beethoven's own build-up: up the chord, and down again over every key.
  at = start('Run');
  for (let t = T_CHORD; t <= T_BASS; t++) off(sheet, at, t);
  play(sheet, T_TUNE, PLUCK, RUN, { at, vol: 0x6c });
  play(sheet, T_SECOND, LEAD, RUN, { at, vol: 0x54 });
  build(sheet, KIT, NOISE, [at, at + 2 * BAR - 4]);
  hush(sheet, [at + 2 * BAR - 4, at + 2 * BAR]);

  at = start('Drop II');
  play(sheet, T_TUNE, LEAD, `${HOME} ${ONWARD}`, { at, vol: 0x74 });
  play(sheet, T_SECOND, PLUCK, `${HOME} ${ONWARD}`, { at, vol: 0x68, up: 1 });
  drop(at, UNDER_THEME);
  put(sheet, at + 2, T_BASS, null, BASS, -1, 'C', 128);

  at = start('Everybody');
  play(sheet, T_TUNE, LEAD, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x74 });
  play(sheet, T_SECOND, STRINGS, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x68, up: 1 });
  drop(at, `${UNDER_ANSWER} ${UNDER_THEME}`, 'X..X..X.X.X..X.X');

  at = start('Last time');
  play(sheet, T_TUNE, PLUCK, HOME, { at, vol: 0x64 });
  harmony(sheet, CHORDS, UNDER_THEME, HALF, span(at, 4), { bass: [[low, OFF_BEAT]] });
  drums(sheet, KIT, span(at, 4), { kick: HOUSE.kick, hats: HOUSE.hats, shaker: HOUSE.shaker });
  crash(sheet, KIT, at, 0x50);

  at = start('Close');
  play(sheet, T_TUNE, PLUCK, `${LEAD_IN} | A-4/8`, { at, vol: 0x5c });
  play(sheet, T_TUNE, PLUCK, `${LEAD_IN} | A-4/8`, { at: at + BAR, vol: 0x50 });
  drums(sheet, KIT, span(at, 2), { kick: HOUSE.kick });
  at += 2 * BAR;
  // One last chord, and what is left of the tune.
  ['A-3', 'C-4', 'E-4'].forEach((note, i) => play(sheet, T_CHORD + i, WIDE, `${note}/6`, { at, vol: 0x64 }));
  play(sheet, T_SUB, SUB, 'A-1/6', { at, vol: 0x70 });
  play(sheet, T_TUNE, PLUCK, 'A-5/8', { at, vol: 0x60 });
  put(sheet, at, T_KICK, KICK, KIT, 0x74);
  crash(sheet, KIT, at, 0x5c);

  return piece({
    title: 'Für Elise (EDM)',
    bpm: 128,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      sub(0.8),
      reese(0.9, { cutoff: 700, osc2Detune: 9, osc3Detune: -8, fD: 0.3, fS: 0.3 }),
      instrument('Stadium Pluck', 0.66, { pan: -0.12, delaySend: 0.18, reverbSend: 0.28 }, { aR: 0.4 }),
      instrument('Silver Strings', 0.46, { pan: 0.12, reverbSend: 0.4 }, { aA: 0.03, fA: 0.04, aR: 0.35, cutoff: 3200 }),
      wide(0.5),
      instrument('Bedrock Lead', 0.6, { delaySend: 0.15, reverbSend: 0.25 }, { lfoPitch: 0 }),
      noise(0.5),
      instrument('Deep Machine', 0.78, { reverbSend: 0.06 }, { kickTune: 48, kickDecay: 0.38, kickPunch: 0.8, snareSnappy: 0.8, hatDecay: 0.05, hatLevel: 0.42, openDecay: 0.3, drumDrive: 0.4 }),
    ],
    sheet,
    parts: parts.flatMap(([name, bars]): [string, number][] => (bars > 4 ? [[name, 4 * BAR], [`${name}, on`, (bars - 4) * BAR]] : [[name, bars * BAR]])),
    fx: { delayTime: 0.75, delayFeedback: 0.3, reverbSize: 0.65, reverbDecay: 2.2 },
  });
}
