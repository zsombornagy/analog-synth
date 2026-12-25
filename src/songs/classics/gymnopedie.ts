// Erik Satie, Gymnopédie No. 1, 1888. The whole piece: it is played twice, and the second time ends in minor.
//
// Three beats to a bar: a low note on the first, and a chord on the second that rings through the third.
// The first time there are only an electric piano, a reed and a bass. The second time brings in strings and bells.

import { emptyPattern, type Song } from '../../song/types';
import { instrument, off } from '../compose';
import { chords, human } from '../suite/technique';
import { piece, play, shape } from '../score';

/** Two rows per beat. */
const BAR = 6;

/** A low note and the chord above it. */
const G = 'G-2 B-3 D-4 F#4';
const D = 'D-2 A-3 C#4 F#4';
/** The part that is the same both times. */
const VERSE = [
  ...[G, D, G, D, G, D, G, D, G, D, G, D, G, D, G, D],
  'F#2 A-3 C#4 F#4', 'B-1 B-3 D-4 F#4', 'E-2 G-3 B-3', 'E-2 B-3 D-4 G-4', 'D-2 F-3 A-3 D-4',
  'A-1 A-3 C-4 E-4', 'D-2 G-3 B-3 E-4', 'D-2 D-3 G-3 B-3 E-4', 'D-2 C-3 E-3 A-3 D-4', 'D-2 C-3 F#3 A-3 D-4',
  'D-2 A-3 C-4 F-4', 'D-2 A-3 C-4 E-4', 'D-2 D-3 G-3 B-3 E-4', 'D-2 C-3 E-3 A-3 D-4', 'D-2 C-3 F#3 A-3 D-4',
];
/** The two endings, without their last three bars. */
const MAJOR = ['E-2 B-3 E-4 G-4', 'F#2 A-3 C#4 F#4', 'B-1 B-3 D-4 F#4', 'E-2 C#4 E-4 A-4', 'E-2 A-3 C#4 F#4 A-4'];
const MINOR = ['E-2 B-3 E-4 G-4', 'E-2 A-3 D-4 F-4 A-4', 'E-2 A-3 C-4 F-4', 'E-2 C-4 E-4 A-4', 'E-2 A-3 C-4 F-4 A-4'];

const TUNE = `./24
  ./2 F#5 A-5 | G-5 F#5 C#5 | B-4 C#5 D-5 | A-4/6 | F#4/24
  ./2 F#5 A-5 | G-5 F#5 C#5 | B-4 C#5 D-5 | A-4/6 | C#5 | F#5 | E-4/18
  A-4/2 B-4 C-5 | E-5 D-5 B-4 | D-5 C-5 B-4 | D-5/10 D-5/2
  E-5 F-5 G-5 | A-5 C-5 D-5 | E-5 D-5 B-4 | D-5/10 D-5/2`;
const TUNE_MAJOR = 'G-5/6 | F#5 | B-4/2 A-4 B-4 | C#5 D-5 E-5 | C#5 D-5 E-5 | F#4/6 | C-5 | D-5';
const TUNE_MINOR = 'G-5/6 | F-5 | B-4/2 C-5 F-5 | E-5 D-5 C-5 | E-5 D-5 C-5 | F-4/6 | C-5 | D-5';

const ONCE = VERSE.length + MAJOR.length + 3;
const TRACKS = ['Tune', 'Bass', 'Chord 1', 'Chord 2', 'Chord 3', 'Chord 4', 'Strings 1', 'Strings 2', 'Strings 3', 'Bells'];
const [T_TUNE, T_BASS, T_CHORD, , , , T_STRINGS, , , T_BELLS] = TRACKS.keys();
const [REED, BASS, PIANO, STRINGS, BELLS] = [0, 1, 2, 3, 4];

export function gymnopedie(): Song {
  const sheet = emptyPattern(TRACKS.length, 2 * ONCE * BAR);

  /** One time through, from the bar where it starts. */
  const through = (start: number, ending: string[], tune: string, third: string) => {
    const bars = [...VERSE, ...ending].map((bar) => bar.split(' '));
    const row = (bar: number) => (start + bar) * BAR;
    bars.forEach(([low, ...chord], bar) => {
      play(sheet, T_BASS, BASS, `${low}/6`, { at: row(bar), vol: 0x60 });
      chord.forEach((note, voice) => play(sheet, T_CHORD + voice, PIANO, `${note}/4`, { at: row(bar) + 2, vol: 0x48 }));
      for (let t = T_CHORD; t < T_STRINGS; t++) if (sheet.cells[row(bar)][t].note < 0) off(sheet, row(bar), t);
    });
    // The last three bars: two chords that move up, and two that stay.
    const last = row(bars.length);
    play(sheet, T_BASS, BASS, 'E-2/2 B-2 E-3 | A-2/6 | D-2', { at: last, vol: 0x60 });
    ['./2 A-3 B-3 | G-3/6 | A-2', './2 D-4 D-4 | C-4/6 | D-4', `./4 G-4/2 | E-4/6 | ${third}`, './6 | A-4 | A-4']
      .forEach((line, voice) => play(sheet, T_CHORD + voice, PIANO, line, { at: last, vol: 0x48 }));
    play(sheet, T_TUNE, REED, `${TUNE} | ${tune}`, { at: row(0), vol: 0x60 });
    return bars;
  };

  through(0, MAJOR, TUNE_MAJOR, 'F#4');
  const bars = through(ONCE, MINOR, TUNE_MINOR, 'F-4');

  const second = ONCE * BAR;
  // One chord has only two notes, and gets its lowest one from the bass.
  const held = [...bars.map(([, ...chord]) => (chord.length < 3 ? ['E-3', ...chord] : chord.slice(-3))), ['B-3', 'D-4', 'G-4'], ['G-3', 'C-4', 'E-4'], ['A-3', 'D-4', 'F-4']];
  chords(sheet, [...Array.from({ length: ONCE }, () => []), ...held], BAR, STRINGS, T_STRINGS, 0x4c);
  play(sheet, T_BELLS, BELLS, `${TUNE} | ${TUNE_MINOR}`, { at: second, vol: 0x38, up: 1 });

  shape(sheet, [T_TUNE], [[0, 0.95], [16 * BAR, 1], [28 * BAR, 1.15], [35 * BAR, 0.9], [second, 0.95], [second + 28 * BAR, 1.2], [second + 38 * BAR, 0.8]]);
  shape(sheet, [T_STRINGS, T_STRINGS + 1, T_STRINGS + 2], [[second, 0.5], [second + 16 * BAR, 0.9], [second + 28 * BAR, 1.2], [second + 38 * BAR, 0.6]]);
  human([sheet], [T_TUNE, T_CHORD, T_CHORD + 1, T_CHORD + 2, T_CHORD + 3], 1888);

  return piece({
    title: 'Gymnopédie No. 1',
    bpm: 74,
    lpb: 2,
    tracks: TRACKS,
    instruments: [
      instrument('Low Reed', 0.5, { delaySend: 0.3, reverbSend: 0.55 }, { cutoff: 1100, cutoff2: 900, aA: 0.08, a2A: 0.12, fA: 0.12 }),
      instrument('Earth Sub', 0.8, { reverbSend: 0.1 }, { osc2Oct: 0, aA: 0.02, aD: 2.5, aS: 0.75, aR: 0.6 }),
      instrument('Felt Piano', 0.7, { delaySend: 0.18, reverbSend: 0.45 }, { cutoff: 800, aR: 1.4 }),
      instrument('Melancholy Strings', 0.4, { reverbSend: 0.6 }, { cutoff: 1500, aA: 1.1 }),
      instrument('Tin Bells', 0.7, { delaySend: 0.4, reverbSend: 0.6 }),
    ],
    sheet,
    parts: ([['Beginning', 12], ['Answer', 9], ['Dark', 10], ['Major', 8], ['Again', 12], ['Answer II', 9], ['Dark II', 10], ['Minor', 8]] as [string, number][])
      .map(([name, bars]) => [name, bars * BAR]),
    fx: { delayTime: 1.5, delayFeedback: 0.42, delayTone: 0.35, reverbSize: 0.9, reverbDecay: 6.5, reverbDamp: 0.55 },
  });
}
