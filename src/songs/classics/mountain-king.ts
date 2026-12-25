// Edvard Grieg, In the Hall of the Mountain King, 1875. All 88 bars, after his version for piano.
//
// One tune of four bars comes eighteen times, and each time it is a little faster and louder. It goes through three
// rounds of six: twice in B minor, twice in F sharp, twice in B minor again. In the first round it sneaks along on two
// basses, in the second the drums join in, and in the third everybody plays.

import { parseNote } from '../../song/notes';
import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { CYMBAL, HAT, KICK, OPEN_HAT, RIM, SHAKER, SNARE, TOM_H, TOM_L, TOM_M, instrument, off, put } from '../compose';
import { piece, play, shape } from './score';

/** Four rows per beat. */
const BAR = 16;
const PHRASE = 4 * BAR;

const TRACKS = ['Tune', 'Octave', 'Bass', 'Chug', 'Chord 1', 'Chord 2', 'Chord 3', 'Kick', 'Snare', 'Hats'];
const [T_TUNE, T_OCTAVE, T_BASS, T_CHUG, T_CHORD, , , T_KICK, T_SNARE, T_HATS] = TRACKS.keys();
const [SNEAK, PULSE, CLOCK, BRASS, LEAD, STABS, KIT] = [0, 1, 2, 3, 4, 5, 6];

/** The tune, as low as it gets here. */
const HOME = 'B-2/2 C#3 D-3 E-3 F#3 D-3 F#3/4 | F-3/2 C#3 F-3/4 E-3/2 C-3 E-3/4 | B-2/2 C#3 D-3 E-3 F#3 D-3 F#3 B-3 | A-3 F#3 D-3 F#3 A-3/8';
/** The end of the second and third round goes down instead of up. */
const CLOSE = 'B-2/2 C#3 D-3 E-3 F#3 D-3 F#3/4 | F-3/2 C#3 F-3/4 E-3/2 C-3 E-3/4 | B-2/2 C#3 D-3 E-3 F#3 D-3 F#3 B-3 | F#3 D-3 F#3 B-3 B-2/8';
const AWAY = 'F#3/2 G#3 A#3 B-3 C#4 A#3 C#4/4 | D-4/2 A#3 D-4/4 C#4/2 A#3 C#4/4 | F#3/2 G#3 A#3 B-3 C#4 A#3 C#4/4 | D-4/2 A#3 D-4/4 C#4/8';
/** The same in major, once near the end. */
const BRIGHT = AWAY.replaceAll('D-4', 'D#4');

/** The bass on two notes, for the first round. */
const STEPS = {
  home: 'B-1/4 F#2 B-1 F#2 | B-1 F#2 B-1 F#2 | B-1 F#2 B-1 F#2 | D-2 A-2 D-2 A-2',
  homeDown: 'B-1/4 F#2 B-1 F#2 | B-1 F#2 B-1 F#2 | B-1 B-2 A-2 G-2 | F#2 E-2 C#2 B-1',
  away: 'F#2/4 C#3 F#2 C#3 | D-2 A#2 F#2 C#3 | F#2 C#3 F#2 C#3 | D-2 A#2 F#2 C#3',
};
/** On the first and third beat, for the second round. The small figure on the other two is the chug. */
const BEATS = {
  home: 'B-1/4 . B-1 . | B-1 . B-1 . | B-1 . B-1 . | D-2 . D-2 .',
  homeDown: 'B-1/4 . B-1 . | B-1 . B-1 . | B-1 B-2 A-2 G-2 | F#2 E-2 D-2 C#2',
  away: 'F#2/4 . F#2 . | D-2 . F#2 . | F#2 . F#2 . | D-2 . F#2 .',
};
const B_CHUG = './4 F#3/1 F-3 F#3/2';
const D_CHUG = './4 A-3/1 G#3 A-3/2';
const F_CHUG = './4 C#4/1 C-4 C#4/2';
const LOW_CHUG = './4 D-4/1 C#4 D-4/2';
const twice = (x: string) => `${x} ${x}`;
const CHUG = {
  home: [B_CHUG, B_CHUG, B_CHUG, D_CHUG].map(twice).join(' '),
  homeDown: [B_CHUG, B_CHUG].map(twice).join(' '),
  away: [twice(F_CHUG), LOW_CHUG, F_CHUG, twice(F_CHUG), LOW_CHUG, F_CHUG].join(' '),
};
/** Down the scale in every bar, for the third round. */
const RUN = {
  home: `${twice('B-1/2 A-2 G-2 F#2')} ${twice('B-1 A-2 G-2 F#2')} ${twice('B-1 A-2 G-2 F#2')} ${twice('D-2 C#3 B-2 A-2')}`,
  homeDown: twice(twice(twice('B-1/2 A-2 G-2 F#2'))),
  away: twice(`${twice('F#2/2 E-3 D-3 C#3')} D-2 C#3 D-3 E-3 F#2 E-3 D-3 C#3`),
  bright: twice(`${twice('F#2/2 F-3 D#3 C#3')} D#2 C#3 D#3 F-3 F#2 F-3 D#3 C#3`),
};

const B_MINOR = ['F#3', 'B-3', 'D-4'];
const D_MAJOR = ['F#3', 'A-3', 'D-4'];
const F_SHARP = ['F#3', 'A#3', 'C#4'];
/** Two chords per bar, on the second and fourth beat. */
const STABS_AT = {
  home: [B_MINOR, B_MINOR, ['F-3', 'B-3', 'C#4'], ['E-3', 'B-3', 'C-4'], B_MINOR, B_MINOR, D_MAJOR, D_MAJOR],
  homeDown: [B_MINOR, B_MINOR, ['F-3', 'B-3', 'C#4'], ['E-3', 'B-3', 'C-4'], B_MINOR, B_MINOR, B_MINOR, B_MINOR],
  away: [F_SHARP, F_SHARP, ['F#3', 'A#3', 'D-4'], F_SHARP, F_SHARP, F_SHARP, ['F#3', 'A#3', 'D-4'], F_SHARP],
  bright: [F_SHARP, F_SHARP, ['F#3', 'A#3', 'D#4'], F_SHARP, F_SHARP, F_SHARP, ['F#3', 'A#3', 'D#4'], F_SHARP],
};
const DIMINISHED = ['F-3', 'G#3', 'B-3'];

type Kind = keyof typeof RUN;

const stab = (sheet: Pattern, row: number, chord: string[], vol: number) => chord.forEach((note, voice) => play(sheet, T_CHORD + voice, STABS, `${note}/2`, { at: row, vol }));

/** The short slide up into a B that the piano plays as three quick notes. */
function scream(sheet: Pattern, row: number, vol: number, up = 0) {
  for (const [track, inst, octave] of [[T_TUNE, BRASS, up], [T_OCTAVE, LEAD, up - 1]]) {
    put(sheet, row - 1, track, parseNote('G#5') + octave * 12, inst, vol - 12, '1', 8);
    put(sheet, row, track, parseNote('B-5') + octave * 12, inst, vol);
    off(sheet, row + 2, track);
  }
}

/** One phrase of drums. `size` goes from 0, hardly anything, to 5. */
function drums(sheet: Pattern, at: number, size: number, isLast: boolean) {
  const hit = (row: number, track: number, drum: number, vol: number) => put(sheet, at + row, track, drum, KIT, vol);
  for (let row = 0; row < PHRASE; row++) {
    const beat = row % BAR;
    if (size >= 4 ? beat % 4 === 0 : size >= 1 && beat % 8 === 0) hit(row, T_KICK, KICK, 0x48 + size * 8);
    if (size >= 4 && beat === 14) hit(row, T_KICK, KICK, 0x50);
    if (beat % 8 === 4) {
      if (size < 2) hit(row, T_SNARE, RIM, 0x24 + size * 8);
      else hit(row, T_SNARE, SNARE, 0x34 + size * 9);
    }
    if (size >= 2 && row % 4 === 2) hit(row, T_HATS, size >= 4 ? OPEN_HAT : HAT, 0x30 + size * 5);
    else if (size >= 3 && row % 2 === 0) hit(row, T_HATS, HAT, 0x2c + size * 4);
    else if (size >= 1 && size < 2 && row % 2 === 0) hit(row, T_HATS, SHAKER, row % 4 === 2 ? 0x34 : 0x22);
  }
  if (size >= 4) hit(0, T_HATS, CYMBAL, 0x54);
  if (!isLast) return;
  // The last bar rolls into the next round.
  [SNARE, SNARE, TOM_H, TOM_H, TOM_M, TOM_M, TOM_L, TOM_L].forEach((drum, i) => hit(PHRASE - 8 + i, T_SNARE, drum, 0x44 + size * 5 + i * 3));
}

export function mountainKing(): Song {
  const intro = BAR;
  const coda = intro + 18 * PHRASE;
  const sheet = emptyPattern(TRACKS.length, coda + 4 * PHRASE);

  // One long note, as if someone listened into the hall first.
  play(sheet, T_TUNE, LEAD, 'F#3/14 .', { vol: 0x48 });
  play(sheet, T_OCTAVE, PULSE, 'F#4/14 .', { vol: 0x40 });
  put(sheet, 0, T_BASS, 'F#2', SNEAK, 0x50);
  off(sheet, 14, T_BASS);

  for (let n = 0; n < 18; n++) {
    const at = intro + n * PHRASE;
    const round = Math.floor(n / 6);
    const place = n % 6;
    const isAway = place === 2 || place === 3;
    const isHigh = place % 2;
    const isLast = place === 5;
    const kind: Kind = isAway ? (n === 15 ? 'bright' : 'away') : isLast ? 'homeDown' : 'home';
    const tune = isAway ? (n === 15 ? BRIGHT : AWAY) : isLast && round > 0 ? CLOSE : HOME;
    const grow = place * 2;
    if (round === 0) {
      // The two basses take turns, the second one an octave higher.
      play(sheet, T_TUNE, isHigh ? PULSE : SNEAK, tune, { at, vol: 0x50 + grow, up: isHigh, hold: 0.5 });
      play(sheet, T_BASS, SNEAK, STEPS[kind as keyof typeof STEPS], { at, vol: 0x44 + grow, hold: 0.5 });
    } else if (round === 1) {
      play(sheet, T_TUNE, CLOCK, tune, { at, vol: 0x58 + grow, up: 1 + isHigh, hold: 0.75 });
      if (place > 1) play(sheet, T_OCTAVE, PULSE, tune, { at, vol: 0x48 + grow, up: isHigh, hold: 0.5 });
      play(sheet, T_BASS, SNEAK, BEATS[kind as keyof typeof BEATS], { at, vol: 0x58 + grow, hold: 0.75 });
      play(sheet, T_CHUG, PULSE, CHUG[kind as keyof typeof CHUG], { at, vol: 0x40 + grow });
      if (place > 3) STABS_AT[kind].forEach((chord, i) => stab(sheet, at + i * 8 + 4, chord, 0x40 + grow));
    } else {
      play(sheet, T_TUNE, BRASS, tune, { at, vol: 0x60 + grow, up: 2, hold: 0.8 });
      play(sheet, T_OCTAVE, LEAD, tune, { at, vol: 0x58 + grow, up: 1, hold: 0.8 });
      play(sheet, T_BASS, SNEAK, RUN[kind], { at, vol: 0x64 + grow, hold: 0.8 });
      STABS_AT[kind].forEach((chord, i) => stab(sheet, at + i * 8 + 4, chord, 0x54 + grow));
    }
    drums(sheet, at, [0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 4, 5, 5][n], isLast || n === 9 || n === 15);
  }

  // The end: the same two blows again and again, and a short run between them.
  const at = (bar: number) => coda + bar * BAR;
  const blow = (row: number, chord = DIMINISHED, vol = 0x6c) => {
    stab(sheet, row, chord, vol);
    put(sheet, row, T_KICK, KICK, KIT, 0x74);
    put(sheet, row, T_SNARE, SNARE, KIT, 0x68);
  };
  const low = (row: number, note: string) => {
    play(sheet, T_BASS, SNEAK, `${note}/3 ./1`, { at: row, vol: 0x70 });
    put(sheet, row, T_KICK, KICK, KIT, 0x74);
  };
  for (const bar of [0, 1, 4, 5, 8, 9]) {
    low(at(bar), 'B-1');
    blow(at(bar) + 4);
    scream(sheet, at(bar) + 4, 0x70);
    if (bar % 4 === 0) put(sheet, at(bar), T_HATS, CYMBAL, KIT, 0x58);
  }
  for (const [bar, up] of [[2, 0], [6, 1]]) {
    const run = 'B-3/2 C#4 D-4 E-4 F#4 D-4 F#4 B-4 | A#4 F#4 A#4 C#5 B-4/8';
    play(sheet, T_TUNE, BRASS, run, { at: at(bar), vol: 0x6c, up: up + 1, hold: 0.8 });
    play(sheet, T_OCTAVE, LEAD, run, { at: at(bar), vol: 0x64, up, hold: 0.8 });
    ['G-2', 'F#2', 'F#2', 'B-1'].forEach((note, i) => low(at(bar) + i * 8, note));
    [['G-3', 'B-3', 'D-4'], B_MINOR, F_SHARP, B_MINOR].forEach((chord, i) => blow(at(bar) + i * 8 + 4, chord, 0x60));
  }
  // Seven blows without a pause, then silence, a roll, and the last two.
  low(at(10), 'B-1');
  for (let i = 1; i < 8; i++) {
    blow(at(10) + i * 4, DIMINISHED, 0x54 + i * 4);
    scream(sheet, at(10) + i * 4, 0x54 + i * 4);
  }
  for (let i = 0; i < 24; i++) {
    put(sheet, at(12) + 8 + i, T_SNARE, i < 16 ? SNARE : [TOM_H, TOM_H, TOM_M, TOM_M, TOM_L, TOM_L, SNARE, SNARE][i - 16], KIT, 0x28 + i * 3);
    put(sheet, at(12) + 8 + i, T_BASS, i % 2 ? 'B-2' : 'B-1', SNEAK, 0x30 + i * 3);
  }
  off(sheet, at(14), T_CHUG);
  low(at(14), 'B-1');
  put(sheet, at(14), T_HATS, CYMBAL, KIT, 0x70);
  blow(at(14) + 4, B_MINOR, 0x78);
  scream(sheet, at(14) + 4, 0x78);

  put(sheet, 0, T_BASS, null, -1, -1, 'F', 80);
  // Faster with every bar. The bass has a note at the start of each one.
  for (let bar = 1; bar < 73; bar++) put(sheet, bar * BAR, T_BASS, null, -1, -1, 'F', Math.round(112 + 100 * ((bar - 1) / 72) ** 1.25));
  put(sheet, at(10), T_BASS, null, -1, -1, 'F', 224);

  shape(sheet, [T_TUNE, T_BASS], [[0, 0.85], [intro + 6 * PHRASE, 1]]);

  const names = ['One', 'Two', 'Away', 'Away II', 'Back', 'Back II'];
  return piece({
    title: 'In the Hall of the Mountain King',
    bpm: 112,
    lpb: 4,
    tracks: TRACKS,
    instruments: [
      instrument('Bedrock Bass', 0.95, { reverbSend: 0.16 }, { osc2Oct: 0, glide: 0, cutoff: 420, fD: 0.22, fS: 0.15 }),
      instrument('Raider Pulse', 0.72, { pan: 0.2, delaySend: 0.1, reverbSend: 0.2 }, { cutoff: 480 }),
      instrument('Clockwork', 0.95, { pan: -0.15, delaySend: 0.12, reverbSend: 0.25 }, { cutoff: 1300 }),
      instrument('Arena Brass', 0.46, { reverbSend: 0.25 }),
      instrument('Bedrock Lead', 0.8, { delaySend: 0.08, reverbSend: 0.2 }, { glide: 0, lfoPitch: 0 }),
      instrument('Neon Brass', 0.44, { reverbSend: 0.25 }, { fA: 0.02, aA: 0.005 }),
      instrument('Rhythm 78', 0.52, { reverbSend: 0.12 }),
    ],
    sheet,
    parts: [['The hall', BAR], ...['Sneak', 'March', 'Chase'].flatMap((round) => names.map((name): [string, number] => [`${round}: ${name}`, PHRASE])),
      ['Blows', PHRASE], ['Blows II', PHRASE], ['Blows III', PHRASE], ['The end', PHRASE]],
    fx: { delayTime: 0.5, delayFeedback: 0.25, reverbSize: 0.7, reverbDecay: 2.8 },
  });
}
