// Wolfgang Amadeus Mozart, Rondo alla Turca, around 1783, as drum and bass.
//
// The right hand is complete, without the repeats and the smallest ornaments. The left hand became a bass and wide chords.
// The piece is often played fast, and at the speed of drum and bass its sixteenths are still playable by hand.

import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { KICK, SNARE, instrument, off, put } from '../compose';
import { piece, play } from '../classics/score';
import { BREAK, TRACKS, T_BASS, T_CHORD, T_KICK, T_SECOND, T_SNARE, T_SUB, T_TUNE, build, crash, drums, harmony, hush, noise, reese, rise, sub, sweep, wide, type Chords, type Groove, type Span } from './beats';

/** Every part has eight bars of two beats, and starts on the second one. */
const PART = 64;
const BEAT = 4;
const INTRO = 32;
const CODA = 256;

const [SUB, REESE, PULSE, KEYS, LEAD, SEQUENCE, WIDE, NOISE, KIT] = Array(9).keys();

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


/** The parts begin on a second beat, where the snare is, so every drawing starts one beat later than it is counted. */
const late = (drawing: string) => drawing.slice(BEAT) + drawing.slice(0, BEAT);
const LATE_BREAK: Groove = Object.fromEntries(Object.entries(BREAK).map(([drum, drawing]) => [drum, late(drawing)]));
/** Two notes in the time of three beats, over and over. */
const ROLLING = 'X..x..x.X..x..x.';

type Size = 'quiet' | 'half' | 'full';

export function rondo(): Song {
  const order: [name: string, part: Part, size: Size][] = [
    ['Rush', PARTS.rush, 'quiet'], ['Answer', PARTS.answer, 'half'], ['Rush back', PARTS.back, 'full'], ['March', PARTS.march, 'full'],
    ['Flight', PARTS.flight, 'half'], ['Scales', PARTS.scale, 'full'], ['Flight back', PARTS.flightBack, 'full'], ['March II', PARTS.march, 'full'],
    ['Rush II', PARTS.rush, 'quiet'], ['Answer II', PARTS.answer, 'half'], ['Rush back II', PARTS.back, 'full'], ['March III', PARTS.marchBroken, 'full'],
  ];
  const sheet: Pattern = emptyPattern(TRACKS.length, INTRO + order.length * PART + CODA);
  const low = { track: T_SUB, inst: SUB, vol: 0x6c, hold: 3 };
  const growl = { track: T_BASS, inst: REESE, vol: 0x68, hold: BEAT };
  const pads = { track: T_CHORD, inst: WIDE, vol: 0x50, hold: BEAT };
  const stabs = { ...pads, vol: 0x58, hold: 2 };

  // The break alone, from far away, and the bass opens under it.
  drums(sheet, KIT, [0, INTRO], { hats: LATE_BREAK.hats, clap: LATE_BREAK.clap });
  harmony(sheet, CHORDS, 'Am', BEAT, [0, INTRO], { bass: [[growl, 'X...']] });
  sweep(sheet, T_BASS, REESE, [0, INTRO - 4], 60, 120);
  rise(sheet, NOISE, [0, INTRO]);

  order.forEach(([name, part, size], n) => {
    const at = INTRO + n * PART;
    const span: Span = [at, at + PART];
    const isMarch = name.startsWith('March');
    const isFlight = name.startsWith('Flight');
    const tune = isMarch ? LEAD : isFlight ? SEQUENCE : name.startsWith('Rush') ? PULSE : KEYS;
    play(sheet, T_TUNE, tune, part.tune, { at, vol: isMarch ? 0x6c : 0x68 });
    if (part.second) play(sheet, T_SECOND, isMarch ? KEYS : tune, part.second, { at, vol: isMarch ? 0x64 : 0x54 });
    // The second time, a lead plays the tune an octave lower.
    else if (n > 7 && part !== PARTS.marchBroken) play(sheet, T_SECOND, LEAD, part.tune, { at, vol: 0x58, up: -1 });

    if (size === 'quiet') {
      harmony(sheet, CHORDS, part.chords, BEAT, span, { bass: [[{ ...low, hold: BEAT }, 'X...']], chords: [{ ...pads, vol: 0x40 }, 'X...'] });
      drums(sheet, KIT, span, { hats: LATE_BREAK.hats });
      crash(sheet, KIT, at);
      return;
    }
    harmony(sheet, CHORDS, part.chords, BEAT, span, { bass: [[low, size === 'half' ? 'X...' : ROLLING], [growl, 'X...']], chords: isMarch ? [stabs, 'X..x..x.'] : [pads, 'X...'] });
    put(sheet, at, T_BASS, null, REESE, -1, 'C', size === 'half' ? 96 : 128);
    if (size === 'half') {
      // The snare twice as slowly, and then a roll that leads into the next part.
      drums(sheet, KIT, [at, at + PART / 2], { kick: '............X...', snare: '....X...........', hats: LATE_BREAK.hats });
      build(sheet, KIT, NOISE, [at + PART / 2, at + PART - BEAT]);
      sweep(sheet, T_BASS, REESE, [at + 4, at + PART - 2 * BEAT], 96, 160);
      hush(sheet, [at + PART - BEAT, at + PART]);
    } else {
      drums(sheet, KIT, span, LATE_BREAK);
      crash(sheet, KIT, at);
      if (isMarch) crash(sheet, KIT, at + PART / 2, 0x50);
      if (order[n + 1]?.[2] === 'quiet') rise(sheet, NOISE, [at + PART / 2, at + PART]);
    }
  });

  const at = INTRO + order.length * PART;
  const end = at + CODA - 8;
  play(sheet, T_TUNE, LEAD, CODA_TUNE, { at, vol: 0x70 });
  play(sheet, T_SECOND, KEYS, CODA_SECOND, { at, vol: 0x68 });
  harmony(sheet, CHORDS, `${CODA_ROUND} ${CODA_ROUND.slice(4)} A A A A A A A A A A A A`, BEAT, [at, end - 4], { bass: [[low, ROLLING], [growl, 'X...']], chords: [stabs, 'X..x..x.'] });
  drums(sheet, KIT, [at, end - 4], LATE_BREAK);
  crash(sheet, KIT, at);
  crash(sheet, KIT, at + 104);
  // The last three chords, together with the drums.
  for (const row of [end - 4, end]) {
    harmony(sheet, CHORDS, 'A', BEAT, [row, row + 4], { bass: [[{ ...low, vol: 0x74 }, 'X...'], [{ ...growl, hold: 3 }, 'X...']], chords: [{ ...stabs, vol: 0x64 }, 'X...'] });
    put(sheet, row, T_KICK, KICK, KIT, 0x74);
    put(sheet, row, T_SNARE, SNARE, KIT, 0x74);
  }
  crash(sheet, KIT, end);
  for (const t of [T_TUNE, T_SECOND]) off(sheet, end + 4, t);

  return piece({
    title: 'Rondo alla Turca (Drum and Bass)',
    bpm: 172,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      sub(0.8),
      reese(0.95),
      instrument('Clockwork', 0.8, { pan: -0.1, delaySend: 0.1, reverbSend: 0.2 }, { cutoff: 2200 }),
      instrument('Solar Keys', 0.56, { pan: 0.15, delaySend: 0.08, reverbSend: 0.22 }, { osc2Oct: 0, aR: 0.25 }),
      instrument('Bedrock Lead', 0.66, { delaySend: 0.1, reverbSend: 0.18 }, { lfoPitch: 0 }),
      instrument('Stadium Pluck', 0.64, { delaySend: 0.12, reverbSend: 0.25 }, { aR: 0.25 }),
      wide(0.36),
      noise(0.5),
      instrument('Dusty Tape Kit', 0.8, { reverbSend: 0.06 }, { kickTune: 54, kickDecay: 0.28, kickPunch: 0.8, snareTune: 215, snareSnappy: 0.75, snareDecay: 0.2, snareLevel: 0.9, hatTone: 0.65, hatLevel: 0.45, drumTone: 0.65, drumDrive: 0.45, drumRoom: 0.25 }),
    ],
    sheet,
    parts: [['Intro', INTRO], ...order.map(([name]): [string, number] => [name, PART]), ...['Coda', 'Coda, on', 'Coda II', 'The end'].map((name): [string, number] => [name, CODA / 4])],
    fx: { delayTime: 0.75, delayFeedback: 0.25, reverbSize: 0.6, reverbDecay: 1.8 },
  });
}
