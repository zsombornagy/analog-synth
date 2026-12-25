// Ludwig van Beethoven, Für Elise, 1810, as disco.
//
// The piece has six short notes in a bar, and disco has sixteen. Each of its bars is therefore stretched to eight, by
// holding the first note longer. The quick notes that lead into the tune are eight already, so that they fit as they are.

import { emptyPattern, type Song } from '../../song/types';
import { CYMBAL, KICK, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { disco, fill, harmony, roll, sweep, type Chords, type Span } from './groove';

const BAR = 16;
const HALF = 8;

const TRACKS = ['Tune', 'Octave', 'Chord 1', 'Chord 2', 'Chord 3', 'Bass', 'Kick', 'Clap', 'Hats', 'Bell'];
const [T_TUNE, T_OCTAVE, T_CHORD, , , T_BASS, T_KICK, T_CLAP, T_HATS, T_BELL] = TRACKS.keys();
const [BASS, PLUCK, STRINGS, STAB, LEAD, KIT] = [0, 1, 2, 3, 4, 5];
const kit = { inst: KIT, kick: T_KICK, clap: T_CLAP, hats: T_HATS, bell: T_BELL };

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
    ['Intro', 8], ['Tune', 8], ['Answer', 8], ['In the sun', 8], ['Tune II', 8], ['In the dark', 8], ['Run', 2],
    ['Everybody', 8], ['Answer II', 8], ['Last time', 4], ['Close', 4],
  ];
  const sheet = emptyPattern(TRACKS.length, parts.reduce((sum, [, bars]) => sum + bars, 0) * BAR);
  const start = (name: string) => parts.slice(0, parts.findIndex(([n]) => n === name)).reduce((sum, [, bars]) => sum + bars, 0) * BAR;
  const span = (at: number, bars: number): Span => [at, at + bars * BAR];

  const bass = { track: T_BASS, inst: BASS, vol: 0x68, hold: 2 };
  const stabs = { track: T_CHORD, inst: STAB, vol: 0x50, hold: 2 };
  const strings = { track: T_CHORD, inst: STRINGS, vol: 0x54, hold: HALF };
  const OCTAVES = 'X.H.X.H.X.H.X.Hh';
  const SKIPPING = '..x..x..';
  const HELD = 'X.......';

  // The drums start alone. Then the bass, and the first two notes of the tune.
  let at = 0;
  disco(sheet, kit, span(at, 4), 1);
  disco(sheet, kit, span(at + 4 * BAR, 4), 2);
  harmony(sheet, CHORDS, 'Am Am Am Am E E Am Am', HALF, span(at + 4 * BAR, 4), { bass: [bass, OCTAVES] });
  play(sheet, T_TUNE, PLUCK, Array.from({ length: 6 }, () => 'E-5/1 D#5 E-5 D#5 ./4 | ./8').join(' '), { at: at + 2 * BAR, vol: 0x50 });
  sweep(sheet, T_TUNE, PLUCK, [at + 2 * BAR, at + 8 * BAR], 88, 128);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Tune');
  play(sheet, T_TUNE, PLUCK, HOME, { at, vol: 0x68 });
  play(sheet, T_TUNE, PLUCK, ONWARD, { at: at + 4 * BAR, vol: 0x6c });
  play(sheet, T_OCTAVE, LEAD, ONWARD, { at: at + 4 * BAR, vol: 0x50 });
  harmony(sheet, CHORDS, UNDER_THEME, HALF, span(at, 8), { bass: [bass, OCTAVES], chords: [stabs, SKIPPING] });
  disco(sheet, kit, span(at, 8), 2);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Answer');
  play(sheet, T_TUNE, LEAD, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x64 });
  play(sheet, T_OCTAVE, PLUCK, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x58, up: 1 });
  harmony(sheet, CHORDS, `${UNDER_ANSWER} ${UNDER_THEME}`, HALF, span(at, 8), { bass: [bass, OCTAVES], chords: [strings, HELD] });
  disco(sheet, kit, span(at, 8), 3);
  fill(sheet, kit, at + 8 * BAR);

  at = start('In the sun');
  play(sheet, T_TUNE, STRINGS, SUNNY, { at, vol: 0x68 });
  play(sheet, T_OCTAVE, PLUCK, SUNNY, { at, vol: 0x54 });
  play(sheet, T_TUNE, LEAD, `${ANSWER} ${LADDER}`, { at: at + 4 * BAR, vol: 0x64 });
  play(sheet, T_OCTAVE, PLUCK, `${ANSWER} ${LADDER}`, { at: at + 4 * BAR, vol: 0x54, up: 1 });
  harmony(sheet, CHORDS, `F Bb C7 F Am Dm G C ${UNDER_ANSWER}`, HALF, span(at, 8), { bass: [bass, OCTAVES], chords: [stabs, SKIPPING] });
  disco(sheet, kit, span(at, 8), 2);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Tune II');
  play(sheet, T_TUNE, PLUCK, `${HOME} ${HOME}`, { at, vol: 0x6c });
  play(sheet, T_OCTAVE, STRINGS, `${HOME} ${HOME}`, { at, vol: 0x58, up: 1 });
  harmony(sheet, CHORDS, UNDER_THEME, HALF, span(at, 8), { bass: [bass, OCTAVES], chords: [stabs, SKIPPING] });
  disco(sheet, kit, span(at, 8), 3);

  // Without drums at first. Beethoven repeats the low A here, in the same even notes as a disco bass.
  at = start('In the dark');
  DARK.forEach((voice, i) => play(sheet, i ? T_CHORD + i - 1 : T_TUNE, STRINGS, voice, { at, vol: i ? 0x54 : 0x68 }));
  harmony(sheet, CHORDS, 'Am Am Am Am Dm Ds E Am Am Am Am As As As B C', HALF, span(at, 8), { bass: [{ ...bass, vol: 0x60, hold: 1 }, 'x.o.x.o.'] });
  play(sheet, T_BASS, BASS, 'E-2/1 . E-2 .', { at: at + 7 * BAR + 12, vol: 0x58 });
  sweep(sheet, T_BASS, BASS, [at, at + 8 * BAR], 96, 150);
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x50);
  disco(sheet, kit, span(at + 4 * BAR, 4), 1);

  at = start('Run');
  for (let t = T_CHORD; t <= T_BASS; t++) off(sheet, at, t);
  play(sheet, T_TUNE, PLUCK, RUN, { at, vol: 0x68 });
  play(sheet, T_OCTAVE, LEAD, RUN, { at, vol: 0x50 });
  roll(sheet, kit, span(at, 2));
  put(sheet, at + 2 * BAR, T_HATS, CYMBAL, KIT, 0x60);

  at = start('Everybody');
  play(sheet, T_TUNE, LEAD, `${HOME} ${ONWARD}`, { at, vol: 0x6c });
  play(sheet, T_OCTAVE, STRINGS, `${HOME} ${ONWARD}`, { at, vol: 0x60, up: 1 });
  harmony(sheet, CHORDS, UNDER_THEME, HALF, span(at, 8), { bass: [bass, OCTAVES], chords: [{ ...stabs, vol: 0x58 }, SKIPPING] });
  put(sheet, at, T_BASS, null, BASS, -1, 'C', 128);
  disco(sheet, kit, span(at, 8), 3);
  fill(sheet, kit, at + 8 * BAR);

  at = start('Answer II');
  play(sheet, T_TUNE, LEAD, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x6c });
  play(sheet, T_OCTAVE, STRINGS, `${ANSWER} ${LADDER} ${HOME}`, { at, vol: 0x60, up: 1 });
  harmony(sheet, CHORDS, `${UNDER_ANSWER} ${UNDER_THEME}`, HALF, span(at, 8), { bass: [bass, OCTAVES], chords: [{ ...stabs, vol: 0x58 }, SKIPPING] });
  disco(sheet, kit, span(at, 8), 3);

  at = start('Last time');
  play(sheet, T_TUNE, PLUCK, HOME, { at, vol: 0x64 });
  harmony(sheet, CHORDS, UNDER_THEME, HALF, span(at, 4), { bass: [bass, OCTAVES] });
  disco(sheet, kit, span(at, 4), 2);

  at = start('Close');
  play(sheet, T_TUNE, PLUCK, `${LEAD_IN} | A-4/8`, { at, vol: 0x5c });
  play(sheet, T_TUNE, PLUCK, `${LEAD_IN} | A-4/8`, { at: at + BAR, vol: 0x50 });
  disco(sheet, kit, span(at, 2), 1);
  harmony(sheet, CHORDS, 'Am', HALF, span(at, 2), { bass: [bass, OCTAVES] });
  at += 2 * BAR;
  // One last chord, and what is left of the tune.
  ['A-3', 'C-4', 'E-4'].forEach((note, i) => play(sheet, T_CHORD + i, STAB, `${note}/6`, { at, vol: 0x60 }));
  play(sheet, T_BASS, BASS, 'A-1/6', { at, vol: 0x70 });
  play(sheet, T_TUNE, PLUCK, 'A-5/8', { at, vol: 0x60 });
  put(sheet, at, T_KICK, KICK, KIT, 0x74);
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x5c);

  return piece({
    title: 'Für Elise (Disco)',
    bpm: 120,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      instrument('Bedrock Bass', 0.86, { reverbSend: 0.04 }, { osc2Oct: 0, cutoff: 520 }),
      instrument('Stadium Pluck', 0.62, { pan: -0.12, delaySend: 0.18, reverbSend: 0.25 }, { aR: 0.4 }),
      instrument('Silver Strings', 0.44, { pan: 0.12, reverbSend: 0.4 }, { aA: 0.03, fA: 0.04, aR: 0.35, cutoff: 3200 }),
      instrument('Arena Brass', 0.4, { reverbSend: 0.25 }),
      instrument('Bedrock Lead', 0.6, { delaySend: 0.15, reverbSend: 0.25 }),
      instrument('Rhythm 78', 0.66, { reverbSend: 0.08 }),
    ],
    sheet,
    parts: parts.flatMap(([name, bars]): [string, number][] => (bars > 4 ? [[name, 4 * BAR], [`${name}, on`, (bars - 4) * BAR]] : [[name, bars * BAR]])),
    fx: { delayTime: 0.75, delayFeedback: 0.3, reverbSize: 0.6, reverbDecay: 2.2 },
  });
}
