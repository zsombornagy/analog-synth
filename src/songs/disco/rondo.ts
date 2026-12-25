// Wolfgang Amadeus Mozart, Rondo alla Turca, around 1783, as electro-pop.
//
// The right hand is complete, without the repeats and the smallest ornaments. The left hand became a bass in octaves and short chords. Mozart
// imitated a Turkish band with drums and cymbals here, so it is not far from a drum machine.

import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { CYMBAL, KICK, SNARE, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { disco, fill, harmony, roll, sweep, type Chords, type Span } from './groove';

/** Every part has eight bars of two beats, and starts on the second one. */
const PART = 64;
const BEAT = 4;
const INTRO = 32;
const CODA = 256;

const TRACKS = ['Tune', 'Second', 'Chord 1', 'Chord 2', 'Chord 3', 'Bass', 'Kick', 'Clap', 'Hats', 'Bell'];
const [T_TUNE, T_SECOND, T_CHORD, , , T_BASS, T_KICK, T_CLAP, T_HATS, T_BELL] = TRACKS.keys();
const [BASS, PULSE, KEYS, STAB, LEAD, SEQUENCE, KIT] = [0, 1, 2, 3, 4, 5, 6];
const kit = { inst: KIT, kick: T_KICK, clap: T_CLAP, hats: T_HATS, bell: T_BELL };

const CHORDS: Chords = {
  Am: ['A-1', 'A-3', 'C-4', 'E-4'],
  'Am/C': ['C-2', 'A-3', 'C-4', 'E-4'],
  'Am/E': ['E-1', 'A-3', 'C-4', 'E-4'],
  Em: ['E-1', 'G-3', 'B-3', 'E-4'],
  B: ['B-1', 'F#3', 'B-3', 'D#4'],
  C: ['C-2', 'G-3', 'C-4', 'E-4'],
  G: ['G-1', 'G-3', 'B-3', 'D-4'],
  E: ['E-1', 'G#3', 'B-3', 'E-4'],
  E7: ['E-1', 'G#3', 'D-4', 'E-4'],
  F7: ['F-1', 'A-3', 'D#4', 'F-4'],
  Bo: ['D-2', 'F-3', 'B-3', 'D-4'],
  A: ['A-1', 'A-3', 'C#4', 'E-4'],
  D: ['D-2', 'A-3', 'D-4', 'F#4'],
  'D#o': ['D#2', 'A-3', 'C-4', 'F#4'],
  'F#m': ['F#1', 'A-3', 'C#4', 'F#4'],
  'C#': ['C#2', 'G#3', 'C#4', 'F-4'],
  'C#7': ['C#2', 'G#3', 'B-3', 'F-4'],
  'C#m': ['C#2', 'G#3', 'C#4', 'E-4'],
  'G#7': ['G#1', 'F#3', 'C-4', 'D#4'],
  Bm: ['B-1', 'F#3', 'B-3', 'D-4'],
  'G#o': ['B-1', 'G#3', 'B-3', 'D-4'],
};

interface Part {
  tune: string;
  /** What the right hand plays below it. */
  second?: string;
  /** One chord per beat. */
  chords: string;
}

const RUSH = 'B-4/1 A-4 G#4 A-4 C-5/2 . D-5/1 C-5 B-4 C-5 E-5/2 . F-5/1 E-5 D#5 E-5 B-5 A-5 G#5 A-5 B-5 A-5 G#5 A-5';
const FLIGHT = 'C#6/1 D-6 C#6 B-5 A-5 B-5 A-5 G#5 F#5 A-5 G#5 F#5 F-5 F#5 G#5 F-5 C#5 D#5 F-5 C#5 F#5 F-5 F#5 G#5 A-5 G#5 A-5 B-5 C#6 C-6 C#6 C-6 C#6';
const SCALE = 'E-5/1 D-5 C#5 B-4 A-4 B-4 C#5 D-5 E-5 F#5 G#5 A-5*2 G#5 F#5 E-5*2 D-5 C#5 B-4';

const PARTS = {
  rush: {
    tune: `${RUSH} C-6/4 A-5/2 C-6 B-5 A-5 G-5 A-5 B-5 A-5 G-5 A-5 B-5 A-5 G-5 F#5 E-5/4`,
    second: './38 F#5/2 E-5 F#5 . F#5 E-5 F#5 . F#5 E-5 D#5 ./4',
    chords: 'Am Am Am Am Am Am Am Am Am Em Em Em Em Em B Em',
  },
  answer: {
    tune: 'E-5/2 F-5 G-5*2 A-5/1 G-5 F-5 E-5 D-5/2 G-4 E-5 F-5 G-5*2 A-5/1 G-5 F-5 E-5 D-5/4 C-5/2 D-5 E-5*2 F-5/1 E-5 D-5 C-5 B-4/2 E-4 C-5 D-5 E-5*2 F-5/1 E-5 D-5 C-5 B-4/4',
    second: 'C-5/2 D-5 E-5*2 ./4 B-4/2 . C-5 D-5 E-5*2 ./4 B-4 A-4/2 B-4 C-5*2 ./4 G#4/2 . A-4 B-4 C-5*2 ./4 G#4',
    chords: 'C C C G G C C G Am Am Am/C E E Am Am/C E',
  },
  back: {
    tune: `${RUSH} C-6/2 . A-5 B-5 C-6 B-5 A-5 G#5 A-5 E-5 F-5 D-5 C-5/4 B-4/2 A-4/1 B-4 A-4/4`,
    chords: 'Am Am Am Am Am Am Am F7 F7 Am/E Bo Am/C Bo Am/E E Am',
  },
  march: {
    tune: 'A-5/2 B-5 C#6/4 A-5/2 B-5 C#6 B-5 A-5 G#5 F#5 G#5 A-5 B-5 G#5 E-5 A-5 B-5 C#6/4 A-5/2 B-5 C#6 B-5 A-5 G#5 F#5 B-5 G#5 E-5 A-5/4',
    second: 'A-4/2 B-4 C#5/4 A-4/2 B-4 C#5 B-4 A-4 G#4 F#4 G#4 A-4 B-4 G#4 E-4 A-4 B-4 C#5/4 A-4/2 B-4 C#5 B-4 A-4 G#4 F#4 B-4 G#4 E-4 A-4/4',
    chords: 'A A A A A D D#o E E A A A A D E A',
  },
  flight: {
    tune: `${FLIGHT} D-6 C#6 B-5 A-5 B-5 A-5 G#5 F#5 A-5 G#5 F#5 E-5 F#5 G#5 E-5 C#5 D#5 E-5 C#5 D#5 E-5 F#5 D#5 C-5 C#5 D#5 C-5 C#5/4`,
    chords: 'F#m F#m F#m C#7 C#7 F#m F#m C# C# F#m F#m C#m C#m G#7 G#7 C#m',
  },
  scale: {
    tune: `${SCALE} A-4 B-4 C#5 D-5 E-5 F#5 G#5 A-5 A#5/2 B-5 ${SCALE} C#5 E-5 A-4 C#5 B-4 D-5 G#4 B-4 A-4/4`,
    chords: 'A A A E7 E7 A A E7 E7 A A E7 E7 F#m E A',
  },
  flightBack: {
    tune: `${FLIGHT} C-6 C#6 A#5 D-6 C#6 D-6 C#6 D-6 C#6 D-6 C#6 D-6 C#6 B-5 A-5 G#5 A-5 B-5 G#5 A-5 B-5 C#6 F#5 F-5 F#5 G#5 F-5 F#5/4`,
    chords: 'F#m F#m F#m C#7 C#7 F#m F#m C# C# Bm Bm G#o G#o F#m C#7 F#m',
  },
  marchBroken: {
    tune: 'A-4/1 A-5 B-4 B-5 C#5 C#6 ./2 A-4/1 A-5 B-4 B-5 C#5 C#6 B-4 B-5 A-4 A-5 G#4 G#5 F#4 F#5 G#4 G#5 A-4 A-5 B-4 B-5 G#4 G#5 E-4 E-5 A-4 A-5 B-4 B-5 C#5 C#6 ./2 A-4/1 A-5 B-4 B-5 C#5 C#6 B-4 B-5 A-4 A-5 G#4 G#5 F#4 F#5 B-4 B-5 G#4 G#5 E-4 E-5 A-5/4',
    chords: 'A A A A A D D#o E E A A A A D E A',
  },
} satisfies Record<string, Part>;

const TURN = 'D-6/1 C#6 B-5 C#6 D-6 C#6 B-5 C#6 D-6/8';
const CODA_TUNE = `A-5/4 C#6/3 C#6/1 C#6/8*2 ${TURN} C#6/2*4 B-5/6 E-6/2 C#6/8*2 ${TURN} C#6 B-5/2*4
  A-5/4 C#6/3 C#6/1 C#6/8*2 ${TURN} C#6/2*4 B-5/6 E-6/2 C#6/8*2 ${TURN} C#6 B-5/2*4
  A-5/6 C#6/2 A-5/6 E-6/2 A-5/6 C#6/2 A-5 C#6 A-5 E-6 A-5/4*3`;
const CODA_SECOND = `A-4/4 C#5 A-5 . A-5 ./12 A-5/8 A-5/2*4 G#5/8 A-5/4 . A-5 ./12 A-5/8*2 G#5/2*4
  ./4 E-5/4 A-5 . A-5 ./12 A-5/8 A-5/2*4 G#5/8 A-5/4 . A-5 ./12 A-5/8*2 G#5/2*4
  E-5/6 C#5/2 A-4/6 E-5/2 A-4/6 C#5/2 A-4 C#5 A-4 E-5 A-4/4 E-5 E-5`;
const CODA_ROUND = 'A A A A A A A D D A A E E A A A A A A D D A A E E A';

const OCTAVES = 'X.H.X.Hh';

export function rondo(): Song {
  const order: [name: string, part: Part, size: number][] = [
    ['Rush', PARTS.rush, 1], ['Answer', PARTS.answer, 2], ['Rush back', PARTS.back, 2], ['March', PARTS.march, 3],
    ['Flight', PARTS.flight, 1], ['Scales', PARTS.scale, 2], ['Flight back', PARTS.flightBack, 2], ['March II', PARTS.march, 3],
    ['Rush II', PARTS.rush, 1], ['Answer II', PARTS.answer, 2], ['Rush back II', PARTS.back, 3], ['March III', PARTS.marchBroken, 3],
  ];
  const sheet: Pattern = emptyPattern(TRACKS.length, INTRO + order.length * PART + CODA);
  const bass = { track: T_BASS, inst: BASS, vol: 0x68, hold: 2 };
  const stabs = { track: T_CHORD, inst: STAB, vol: 0x54, hold: 2 };
  // The clap is on the second beat of Mozart's bars, where every part begins.
  const claps = 'X.......';

  disco(sheet, kit, [0, INTRO], 1);
  harmony(sheet, CHORDS, 'Am', BEAT, [0, INTRO], { bass: [bass, OCTAVES] });
  sweep(sheet, T_BASS, BASS, [0, INTRO - 4], 80, 128);
  fill(sheet, kit, INTRO);

  order.forEach(([name, part, size], n) => {
    const at = INTRO + n * PART;
    const span: Span = [at, at + PART];
    const isMarch = name.startsWith('March');
    const isFlight = name.startsWith('Flight');
    const tune = isMarch ? LEAD : isFlight ? SEQUENCE : name.startsWith('Rush') ? PULSE : KEYS;
    const isLater = n > 7;
    play(sheet, T_TUNE, tune, part.tune, { at, vol: isMarch ? 0x6c : 0x64 });
    if (part.second) play(sheet, T_SECOND, isMarch ? KEYS : tune, part.second, { at, vol: isMarch ? 0x64 : 0x50 });
    // The second time, a lead plays the tune an octave lower.
    else if (isLater && part !== PARTS.marchBroken) play(sheet, T_SECOND, LEAD, part.tune, { at, vol: 0x58, up: -1 });
    const chords = isMarch ? 'X.x.X.x.' : isFlight ? 'X.......' : '..x...x.';
    harmony(sheet, CHORDS, part.chords, BEAT, span, { bass: [bass, isFlight ? 'X.x.' : OCTAVES], chords: [isFlight ? { ...stabs, vol: 0x48, hold: 4 } : stabs, chords] });
    if (isFlight) sweep(sheet, T_TUNE, SEQUENCE, [at, at + PART - 4], 96, 136);
    disco(sheet, kit, span, size, { claps });
    if (isFlight && size < 2) roll(sheet, kit, [at + PART - 16, at + PART]);
    else fill(sheet, kit, at + PART);
    if (isMarch) for (const row of [0, 32]) put(sheet, at + row, T_HATS, CYMBAL, KIT, 0x54);
  });

  const at = INTRO + order.length * PART;
  const end = at + CODA - 8;
  play(sheet, T_TUNE, LEAD, CODA_TUNE, { at, vol: 0x6c });
  play(sheet, T_SECOND, KEYS, CODA_SECOND, { at, vol: 0x64 });
  harmony(sheet, CHORDS, `${CODA_ROUND} ${CODA_ROUND.slice(4)} A A A A A A A A A A A A`, BEAT, [at, end - 4], { bass: [bass, OCTAVES], chords: [stabs, '..x...x.'] });
  disco(sheet, kit, [at, end - 4], 3, { claps });
  put(sheet, at, T_HATS, CYMBAL, KIT, 0x58);
  put(sheet, at + 104, T_HATS, CYMBAL, KIT, 0x58);
  // The last three chords, together with the drums.
  for (const row of [end - 4, end]) {
    harmony(sheet, CHORDS, 'A', BEAT, [row, row + 4], { bass: [{ ...bass, vol: 0x74 }, 'X...'], chords: [{ ...stabs, vol: 0x64 }, 'X...'] });
    put(sheet, row, T_KICK, KICK, KIT, 0x74);
    put(sheet, row, T_CLAP, SNARE, KIT, 0x6c);
  }
  put(sheet, end, T_HATS, CYMBAL, KIT, 0x64);
  for (const t of [T_TUNE, T_SECOND]) off(sheet, end + 4, t);

  return piece({
    title: 'Rondo alla Turca (Electro)',
    bpm: 132,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      instrument('Bedrock Bass', 0.84, { reverbSend: 0.04 }, { osc2Oct: 0, cutoff: 600 }),
      instrument('Clockwork', 0.8, { pan: -0.1, delaySend: 0.12, reverbSend: 0.2 }, { cutoff: 1900 }),
      instrument('Solar Keys', 0.56, { pan: 0.15, delaySend: 0.1, reverbSend: 0.25 }, { osc2Oct: 0, aR: 0.4 }),
      instrument('Arena Brass', 0.36, { reverbSend: 0.2 }),
      instrument('Bedrock Lead', 0.62, { delaySend: 0.1, reverbSend: 0.2 }, { lfoPitch: 0 }),
      instrument('Stadium Pluck', 0.6, { delaySend: 0.15, reverbSend: 0.25 }, { aR: 0.35 }),
      instrument('Deep Machine', 0.62, { reverbSend: 0.06 }, { kickDecay: 0.45, kickPunch: 0.6 }),
    ],
    sheet,
    parts: [['Intro', INTRO], ...order.map(([name]): [string, number] => [name, PART]), ...['Coda', 'Coda, on', 'Coda II', 'The end'].map((name): [string, number] => [name, CODA / 4])],
    fx: { delayTime: 0.75, delayFeedback: 0.25, reverbSize: 0.55, reverbDecay: 1.8 },
  });
}
