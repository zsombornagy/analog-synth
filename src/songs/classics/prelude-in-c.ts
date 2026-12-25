// Johann Sebastian Bach, Prelude in C major, BWV 846, 1722. All 35 bars, with every note of the score.
//
// Each bar is one chord of five notes, played from the bottom to the top. That is an arpeggio, and a synth
// can do what a piano can not: the filter opens slowly until the long low G near the end, and closes again.

import { emptyPattern, type Song } from '../../song/types';
import { instrument, put } from '../compose';
import { chords, human, sweep } from '../suite/technique';
import { byBars, piece, play, shape } from '../score';

const CHORDS = `
  C-4 E-4 G-4 C-5 E-5 | C-4 D-4 A-4 D-5 F-5 | B-3 D-4 G-4 D-5 F-5 | C-4 E-4 G-4 C-5 E-5
  C-4 E-4 A-4 E-5 A-5 | C-4 D-4 F#4 A-4 D-5 | B-3 D-4 G-4 D-5 G-5 | B-3 C-4 E-4 G-4 C-5
  A-3 C-4 E-4 G-4 C-5 | D-3 A-3 D-4 F#4 C-5 | G-3 B-3 D-4 G-4 B-4 | G-3 A#3 E-4 G-4 C#5
  F-3 A-3 D-4 A-4 D-5 | F-3 G#3 D-4 F-4 B-4 | E-3 G-3 C-4 G-4 C-5 | E-3 F-3 A-3 C-4 F-4
  D-3 F-3 A-3 C-4 F-4 | G-2 D-3 G-3 B-3 F-4 | C-3 E-3 G-3 C-4 E-4 | C-3 G-3 A#3 C-4 E-4
  F-2 F-3 A-3 C-4 E-4 | F#2 C-3 A-3 C-4 D#4 | G#2 F-3 B-3 C-4 D-4 | G-2 F-3 G-3 B-3 D-4
  G-2 E-3 G-3 C-4 E-4 | G-2 D-3 G-3 C-4 F-4 | G-2 D-3 G-3 B-3 F-4 | G-2 D#3 A-3 C-4 F#4
  G-2 E-3 G-3 C-4 G-4 | G-2 D-3 G-3 C-4 F-4 | G-2 D-3 G-3 B-3 F-4 | C-2 C-3 G-3 A#3 E-4
`.trim().split(/\s*[|\n]\s*/).map((bar) => bar.split(' '));

const BAR = 16;
const BARS = 35;
const TRACKS = ['Bass', 'Second', 'Arpeggio', 'Deep', 'Strings 1', 'Strings 2', 'Strings 3', 'Glass'];
const [T_BASS, T_SECOND, T_ARP, T_DEEP, T_STRINGS, , , T_GLASS] = TRACKS.keys();
const [ARP, DEEP, STRINGS, GLASS] = [0, 1, 2, 3];

export function preludeInC(): Song {
  const sheet = emptyPattern(TRACKS.length, BARS * BAR);
  CHORDS.forEach(([bass, second, ...top], bar) => {
    const at = bar * BAR;
    for (const half of [at, at + BAR / 2]) {
      play(sheet, T_BASS, ARP, `${bass}/8`, { at: half, vol: 0x60 });
      play(sheet, T_SECOND, ARP, `${second}/7`, { at: half + 1, vol: 0x52 });
      play(sheet, T_ARP, ARP, [...top, ...top].join(' '), { at: half + 2, vol: 0x58 });
    }
    // An octave below the lowest note, where that is not too low to hear.
    if (bar >= 8) play(sheet, T_DEEP, DEEP, `${bass}/16`, { at, vol: 0x58, up: bar < CHORDS.length - 1 ? -1 : 0 });
    if (bar >= 16) play(sheet, T_GLASS, GLASS, `${top[2]}/8 ${top[1]}`, { at: at + 4, vol: 0x40, up: 1 });
  });

  // The last three bars leave the pattern: one long line down, one up, and the chord.
  play(sheet, T_BASS, ARP, 'C-2/16 | C-2 | C-2', { at: 32 * BAR, vol: 0x60 });
  play(sheet, T_SECOND, ARP, './1 C-3/15 | ./1 B-2/15 | C-3/16', { at: 32 * BAR, vol: 0x52 });
  play(sheet, T_ARP, ARP, `./2 F-3/1 A-3 C-4 F-4 C-4 A-3 C-4 A-3 F-3 A-3 F-3 D-3 F-3 D-3
    | ./2 G-4/1 B-4 D-5 F-5 D-5 B-4 D-5 B-4 G-4 B-4 D-4 F-4 E-4 D-4 | E-4/16`, { at: 32 * BAR, vol: 0x58 });
  play(sheet, T_GLASS, GLASS, 'C-6/16', { at: 34 * BAR, vol: 0x40 });
  play(sheet, T_DEEP, DEEP, 'C-2/16 | C-2 | C-2', { at: 32 * BAR, vol: 0x58 });

  // The strings hold what the arpeggio plays.
  const held = [...CHORDS.map(([, second, low, middle]) => [second, low, middle]), ['A-3', 'C-4', 'F-4'], ['B-3', 'D-4', 'F-4'], ['G-3', 'C-4', 'E-4']];
  chords(sheet, held.map((c, bar) => (bar < 4 ? [] : c)), BAR, STRINGS, T_STRINGS, 0x50);

  sweep(sheet, T_ARP, ARP, held.map((_, bar) => Math.round(bar < 24 ? 0x5c + bar * 3 : bar < 31 ? 0xa4 : 0xa4 - (bar - 30) * 0x10)));
  // Slower and slower into the last chord. The bass has a note at the start of each bar.
  [[32, 62], [33, 54], [34, 46]].forEach(([bar, bpm]) => put(sheet, bar * BAR, T_BASS, null, -1, -1, 'F', bpm));

  shape(sheet, [T_BASS, T_SECOND, T_ARP, T_DEEP, T_GLASS], [[0, 0.75], [8 * BAR, 0.95], [16 * BAR, 0.85], [28 * BAR, 1.25], [32 * BAR, 1], [34 * BAR, 0.75]]);
  shape(sheet, [T_STRINGS, T_STRINGS + 1, T_STRINGS + 2], [[4 * BAR, 0.45], [16 * BAR, 0.75], [28 * BAR, 1.25], [34 * BAR, 0.7]]);
  human([sheet], [], 1722);

  return piece({
    title: 'Prelude in C',
    bpm: 68,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      instrument('Horizon Arp', 0.92, { delaySend: 0.3, reverbSend: 0.4 }, { cutoff: 1300, resonance: 0.3, aD: 0.9, aS: 0.25, aR: 0.7, fD: 0.35, fR: 0.6 }),
      instrument('Earth Sub', 0.78, { reverbSend: 0.05 }, { osc2Oct: 0, aA: 0.03, aR: 0.4 }),
      instrument('Silver Strings', 0.52, { reverbSend: 0.55 }, { aA: 0.9, aR: 2.2 }),
      instrument('Glass Cathedral', 0.7, { delaySend: 0.35, reverbSend: 0.6 }),
    ],
    sheet,
    parts: byBars(BARS, 4, BAR),
    fx: { delayTime: 0.75, delayFeedback: 0.32, reverbSize: 0.8, reverbDecay: 4.8 },
  });
}
