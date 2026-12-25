// Antonio Vivaldi, the storm from Summer, around 1720, as techno. 85 of its 129 bars.
//
// The strings play four notes on every beat almost all the time, as a sequencer does. The bars have three beats. The kick
// is on every one of them, and the clap on every second, so it goes across the bars.

import { emptyPattern, type Song } from '../../song/types';
import { CYMBAL, KICK, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { disco, fill, harmony, roll, strike, sweep, type Chords, type Span } from './groove';

const BAR = 12;

const TRACKS = ['Violin', 'Octave', 'Chord 1', 'Chord 2', 'Chord 3', 'Bass', 'Kick', 'Clap', 'Hats', 'Bell'];
const [T_TUNE, T_OCTAVE, T_CHORD, , , T_BASS, T_KICK, T_CLAP, T_HATS, T_BELL] = TRACKS.keys();
const [BASS, VIOLIN, PULSE, STAB, STRINGS, LEAD, KIT] = [0, 1, 2, 3, 4, 5, 6];
const kit = { inst: KIT, kick: T_KICK, clap: T_CLAP, hats: T_HATS, bell: T_BELL };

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
  const bass = { track: T_BASS, inst: BASS, vol: 0x6c, hold: 1 };
  const stabs = { track: T_CHORD, inst: STAB, vol: 0x50, hold: 2 };
  const pads = { track: T_CHORD, inst: STRINGS, vol: 0x54, hold: BAR };
  /** Between the kicks, so that both are heard. */
  const PUMP = '.xHx';

  let at = 0;
  for (const [name, bars, tune, chords] of parts) {
    const span: Span = [at, at + bars * BAR];
    const end = span[1];
    const isHail = name.startsWith('Hail');
    const isLast = name === 'Last hail' || name === 'Hail II';
    const isQuiet = name === 'Alone' || name === 'Climbing' || name === 'Higher';
    if (tune) play(sheet, T_TUNE, VIOLIN, tune, { at, vol: isLast ? 0x70 : 0x68 });

    if (name === 'Far away') {
      strike(sheet, { track: T_KICK, inst: KIT, vol: 0x6a }, 'X...', span, () => [KICK]);
      harmony(sheet, CHORDS, chords, BAR, [at + 2 * BAR, end], { bass: [bass, PUMP] });
      sweep(sheet, T_BASS, BASS, [at + 2 * BAR, end - 4], 72, 120);
    } else if (name === 'Thunder') {
      // The orchestra stops twice, and so do the drums.
      for (const [from, to] of [[0, 4], [5, 9]]) {
        const some: Span = [at + from * BAR, at + to * BAR];
        disco(sheet, kit, some, from ? 2 : 1);
        harmony(sheet, CHORDS, from ? 'D' : 'Gm', BAR, some, { bass: [bass, PUMP] });
        play(sheet, T_OCTAVE, PULSE, from ? 'D-4/2 .*5 | C-4 .*5 | A#3 .*5 | A-3 .*5' : 'G-3/2 .*5 | F-3 .*5 | D#3 .*5 | D-3 .*5', { at: some[0], vol: 0x68 });
      }
      roll(sheet, kit, [end - BAR, end]);
    } else if (name === 'The end') {
      harmony(sheet, CHORDS, 'Gm', BAR, [at, at + BAR], { bass: [{ ...bass, hold: 6 }, 'X...........'], chords: [{ ...stabs, vol: 0x64, hold: 6 }, 'X...........'] });
      put(sheet, at, T_KICK, KICK, KIT, 0x74);
      put(sheet, at, T_HATS, CYMBAL, KIT, 0x68);
    } else if (isQuiet) {
      harmony(sheet, CHORDS, chords, BAR, span, { chords: [pads, 'X...........'] });
      if (name === 'Alone') play(sheet, T_BASS, BASS, 'D-2/12 ./48 A-1/12', { at, vol: 0x58 });
      if (name === 'Climbing') {
        play(sheet, T_BASS, BASS, BASS_RUNS, { at, vol: 0x64, up: -1 });
        play(sheet, T_OCTAVE, PULSE, BASS_RUNS, { at, vol: 0x54 });
        disco(sheet, kit, span, 1);
      }
      if (name === 'Higher') {
        harmony(sheet, CHORDS, chords, BAR, span, { bass: [bass, 'x'] });
        sweep(sheet, T_BASS, BASS, [at, end - 4], 80, 150);
        roll(sheet, kit, span);
      }
    } else {
      harmony(sheet, CHORDS, chords, BAR, span, { bass: [bass, PUMP], chords: isHail || isLast ? [stabs, 'X..X..X.....'] : [{ ...pads, vol: 0x48 }, 'X...........'] });
      disco(sheet, kit, span, name === 'Gusts' ? 2 : 3, { bells: '..o..o' });
      if (isLast || name === 'Jumps' || name === 'Falling') play(sheet, T_OCTAVE, LEAD, tune, { at, vol: 0x54, up: -1 });
      put(sheet, at, T_BASS, null, BASS, -1, 'C', 128);
      if (name !== 'Hail') fill(sheet, kit, end);
    }
    // What was held in the part before ends here, unless this one goes on with it.
    for (let t = T_OCTAVE; t <= T_BASS; t++) if (at && sheet.cells[at][t].note < 0) off(sheet, at, t);
    if (isHail) put(sheet, at, T_HATS, CYMBAL, KIT, 0x64);
    at = end;
  }

  return piece({
    title: 'Summer Storm (Techno)',
    bpm: 140,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      instrument('Bedrock Bass', 0.86, { reverbSend: 0.03 }, { osc2Oct: 0, cutoff: 460, resonance: 0.35 }),
      instrument('Stadium Pluck', 0.64, { pan: -0.08, delaySend: 0.12, reverbSend: 0.25 }, { aR: 0.25 }),
      instrument('Raider Pulse', 0.8, { pan: 0.2, reverbSend: 0.15 }, { cutoff: 900 }),
      instrument('Arena Brass', 0.36, { reverbSend: 0.25 }),
      instrument('Silver Strings', 0.4, { reverbSend: 0.45 }, { aA: 0.05, fA: 0.1, aR: 0.4, cutoff: 2400 }),
      instrument('Bedrock Lead', 0.56, { pan: 0.1, delaySend: 0.1, reverbSend: 0.2 }, { lfoPitch: 0 }),
      instrument('Deep Machine', 0.62, { reverbSend: 0.05 }, { kickDecay: 0.4, kickPunch: 0.7 }),
    ],
    sheet,
    parts: parts.map(([name, bars]): [string, number] => [name, bars * BAR]),
    fx: { delayTime: 0.75, delayFeedback: 0.3, reverbSize: 0.7, reverbDecay: 2.6 },
  });
}
