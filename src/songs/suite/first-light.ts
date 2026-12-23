// "First Light": the suite's opening, and the song the app starts with. The motif, A E D A, lands where it began.

import { parseNote } from '../../song/notes';
import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { CYMBAL, KICK, TOM_L, melody, off, put, type Phrase } from '../compose';
import { instrument, suiteSong, T_PAD, T_BASS, T_PIANO, T_LEFT, T_REED, T_METAL, T_ARP, T_KIT, T_HITS, T_AIR, T_HUM, T_ORGAN, TRACKS, PAD, BASS, PIANO, REED, METAL, ARP, KIT, SCRAP, HUM, AIR, ORGAN } from './band';
import { debris, skip, stutter, tear } from './glitch';
import { WALK, motif, chords, drift, clear, sweep, human, type Four } from './technique';

// Brass takes the reed's place in the band.
const BRASS = REED;
const T_BRASS = T_REED;
const T_BRASS_LOW = T_ORGAN; // Shared with the organ, two tracks.
const T_GLITCH = 15;
const TORN = 11;

/** Where the kick lands in two bars, where it comes late, and where everything gets stuck and for how long. */
const STUMBLES = [
  { kicks: [0, 6, 16, 24], late: 13, stuck: 9, long: 3 },
  { kicks: [0, 6, 19], late: 21, stuck: 27, long: 2 },
  { kicks: [0, 16, 22], late: 11, stuck: 17, long: 4 },
  { kicks: [0, 3, 14, 20], late: 23, stuck: 7, long: 3 },
  { kicks: [2, 6, 17], late: 9, stuck: 20, long: 5 },
];

/** The drums and the noise, as the glitch helpers want them. */
const BROKEN = { kit: KIT, kitTrack: T_KIT, hitsTrack: T_HITS, noise: TORN, noiseTrack: T_GLITCH };

/** Dm, Bb, F, C: each one opens a little wider. */
const DAYLIGHT = [
  ['A-3', 'D-4', 'F-4'],
  ['A#3', 'D-4', 'F-4'],
  ['A-3', 'C-4', 'F-4'],
  ['G-3', 'C-4', 'E-4'],
];

const DAYLIGHT_ARP = [
  ['D-4', 'A-4', 'F-4', 'D-5', 'A-3', 'E-5'],
  ['D-4', 'A#4', 'F-4', 'D-5', 'A#3', 'C-5'],
  ['C-4', 'A-4', 'F-4', 'C-5', 'A-3', 'G-4'],
  ['C-4', 'G-4', 'E-4', 'C-5', 'G-3', 'D-5'],
];

const ROOTS = ['D-2', 'A#1', 'F-2', 'C-2'];

/** The motif over each chord. It always comes back to its first note, but that note keeps rising. */
const CALLS: Four[] = [
  ['A-3', 'E-4', 'D-4', 'A-3'],
  ['D-4', 'A-4', 'G-4', 'D-4'],
  ['F-4', 'C-5', 'A#4', 'F-4'],
  ['G-4', 'D-5', 'C-5', 'G-4'],
];
const HOME = CALLS[0];

const shift = (notes: Four, octaves: number) => notes.map((n) => n.slice(0, -1) + (Number(n.at(-1)) + octaves)) as Four;

export function firstLight(): Song {
  const names = [...TRACKS, 'Organ 1', 'Organ 2', 'Glitch'];
  names[T_BRASS] = 'Brass';
  const pat = (name: string) => emptyPattern(names.length, 128, name);

  const organ = (p: Pattern, vol: number, from = 0) =>
    [['D-3', 'A-3'], ['D-3', 'A#3'], ['C-3', 'A-3'], ['C-3', 'G-3']].forEach((v, i) => {
      if (i >= from) v.forEach((n, t) => put(p, i * 32, T_ORGAN + t, n, ORGAN, vol));
    });
  /** A bass line that pushes into every other beat. */
  const drive = (p: Pattern, vol: number, from = 0) =>
    ROOTS.forEach((n, i) => {
      if (i < from) return;
      const root = parseNote(n);
      for (let r = i * 32; r < (i + 1) * 32; r += 16) {
        for (const [at, up, less] of [[0, 0, 0], [3, 0, 26], [6, 12, 30], [8, 0, 10], [11, 0, 26], [14, 7, 24]]) {
          put(p, r + at, T_BASS, root + up, BASS, vol - less);
        }
      }
    });
  const crash = (p: Pattern, row: number, vol: number) => {
    put(p, row, T_HITS, CYMBAL, KIT, vol);
    put(p, row, T_LEFT, 'D-3', SCRAP, vol - 0x10);
  };

  /** No beat: the kick lands with some of the tune's notes, never the same ones twice running, and the rest is damaged. */
  const broken = (p: Pattern, vol: number, seed: number, { from = 0, density = 0.5 } = {}) => {
    for (let i = from; i < 4; i++) {
      const at = i * 32;
      const { kicks, late, stuck, long } = STUMBLES[(i + seed) % STUMBLES.length];
      kicks.forEach((row, k) => put(p, at + row, T_KIT, KICK, KIT, vol - (k ? 0x0a : 0)));
      put(p, at + late, T_KIT, KICK, KIT, vol - 0x1a, 'D', 3);
      stutter(p, BROKEN, at + stuck, long, vol - 0x14, i % 2 ? 'rise' : 'fall');
      skip(p, T_ARP, at + stuck, long);
    }
    debris(p, BROKEN, { from: from * 32, to: 120, vol, density, seed });
  };

  // The whole band at once, on the first row. The first two calls are played as blows, with the band
  // landing on every note; under the other two the song starts to run.
  const flare = pat('Flare');
  chords(flare, DAYLIGHT, 32, PAD, T_PAD, 0x68);
  sweep(flare, T_AIR, PAD, [0xa8, 0x98, 0x90, 0x98]);
  put(flare, 0, T_HUM, 'D-2', HUM, 0x70);
  CALLS.forEach((notes, i) => {
    motif(flare, i * 32, notes, WALK, BRASS, T_BRASS, 0x74);
    motif(flare, i * 32, shift(notes, 1), WALK, METAL, T_METAL, 0x5c);
  });
  [['D-3', 'F-3'], ['A#2', 'F-3']].forEach((low, i) => low.forEach((n, t) => {
    put(flare, i * 32, T_BRASS_LOW + t, n, BRASS, 0x70);
    off(flare, i * 32 + 24, T_BRASS_LOW + t);
  }));
  organ(flare, 0x54, 2);
  for (const [half, root] of [[0, 'D-2'], [32, 'A#1']] as const) {
    crash(flare, half, 0x7c);
    WALK.forEach(([at], i) => {
      put(flare, half + at, T_KIT, KICK, KIT, i % 2 ? 0x78 : 0x7f);
      put(flare, half + at, T_BASS, root, BASS, 0x78 - i * 4);
      if (i) put(flare, half + at, T_HITS, TOM_L - 12, KIT, 0x70);
    });
  }
  // What breaks off between the blows.
  stutter(flare, BROKEN, 10, 3, 0x58, 'fall');
  stutter(flare, BROKEN, 27, 3, 0x5c, 'rise');
  stutter(flare, BROKEN, 43, 3, 0x5c, 'fall');
  debris(flare, BROKEN, { from: 2, to: 56, vol: 0x54, density: 0.35, seed: 17 });
  drift(flare, DAYLIGHT_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x48, from: 8 });
  put(flare, 0, T_ARP, null, ARP, -1, 'C', 0x60);
  tear(flare, BROKEN, 56, 0x5c);
  crash(flare, 64, 0x64);
  drive(flare, 0x6c, 2);
  broken(flare, 0x74, 29, { from: 2 });
  tear(flare, BROKEN, 120, 0x5c);

  // The tune: metal carries it, and brass answers in the gaps.
  const TUNE: Phrase = [
    [0, 'A-4', 6], [6, 'E-5', 10], [16, 'D-5', 6], [22, 'F-5', 10],
    [32, 'D-5', 6], [38, 'A-5', 10], [48, 'G-5', 6], [54, 'F-5', 10],
    [64, 'C-5', 6], [70, 'G-5', 10], [80, 'F-5', 6], [86, 'A-5', 10],
    [96, 'G-5', 12], [108, 'E-5', 6], [114, 'D-5', 6], [120, 'C-5', 8],
  ];
  const ANSWER: Phrase = [
    [22, 'A-3', 4], [26, 'C-4', 6], [54, 'A#3', 4], [58, 'D-4', 6],
    [86, 'C-4', 4], [90, 'F-4', 6], [112, 'G-3', 4], [116, 'C-4', 4], [120, 'E-4', 8],
  ];
  const run = (name: string, vol: number, seed: number, density: number) => {
    const p = pat(name);
    crash(p, 0, vol);
    chords(p, DAYLIGHT, 32, PAD, T_PAD, 0x5c);
    organ(p, 0x50);
    drive(p, vol);
    drift(p, DAYLIGHT_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x44 });
    broken(p, vol + 4, seed, { density });
    tear(p, BROKEN, 120, 0x58);
    return p;
  };
  const daybreak = run('Daybreak', 0x6c, 101, 0.5);
  put(daybreak, 0, T_HUM, 'D-2', HUM, 0x60);
  sweep(daybreak, T_PAD, PAD, [0x88, 0x8c, 0x90, 0x94]);
  sweep(daybreak, T_AIR, ARP, [0x80, 0x84, 0x88, 0x8c, 0x90, 0x94, 0x98, 0x9c]);
  melody(daybreak, TUNE, METAL, T_METAL, 0x60);
  melody(daybreak, ANSWER, BRASS, T_BRASS, 0x60);

  // Everything stops, and the motif is a piano in a room: where the next song begins.
  const still = pat('Still');
  put(still, 0, T_KIT, KICK, KIT, 0x70);
  put(still, 0, T_HUM, 'D-2', HUM, 0x58);
  put(still, 0, T_AIR, 'C-4', AIR, 0x40);
  chords(still, DAYLIGHT, 32, PAD, T_PAD, 0x4c);
  sweep(still, T_METAL, PAD, [0x70, 0x68, 0x6c, 0x78]);
  motif(still, 4, HOME, WALK, PIANO, T_PIANO, 0x60);
  melody(still, [[48, 'C-4', 6], [54, 'F-4', 10]], PIANO, T_PIANO, 0x44);
  motif(still, 68, CALLS[1], WALK, PIANO, T_PIANO, 0x5c);
  melody(still, [[112, 'C-4', 6], [118, 'E-4', 10]], PIANO, T_PIANO, 0x48);
  ROOTS.forEach((n, i) => put(still, i * 32, T_LEFT, parseNote(n) + 12, PIANO, 0x44));
  drift(still, DAYLIGHT_ARP, { every: 2, inst: ARP, track: T_ARP, vol: 0x38, from: 64, rest: [4] });
  put(still, 64, T_ARP, null, ARP, -1, 'C', 0x58);
  debris(still, BROKEN, { from: 20, to: 128, vol: 0x30, density: 0.08, seed: 9 });
  put(still, 40, T_HITS, 'D-4', SCRAP, 0x30);
  put(still, 104, T_HITS, 'G-3', SCRAP, 0x34);

  // It gathers: a pulse, the motif low in the brass, and toms closing in.
  const rising = pat('Rising');
  chords(rising, DAYLIGHT, 32, PAD, T_PAD, 0x54);
  sweep(rising, T_HUM, PAD, [0x74, 0x7c, 0x88, 0x98]);
  organ(rising, 0x48, 2);
  for (let r = 0; r < 128; r += 2) {
    put(rising, r, T_BASS, ROOTS[r >> 5], BASS, Math.round(0x44 + (r / 128) * 0x20 + (r % 8 ? -8 : 10)), 'K', 5);
  }
  drift(rising, DAYLIGHT_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x40, rest: [4] });
  sweep(rising, T_AIR, ARP, [0x60, 0x68, 0x70, 0x78, 0x80, 0x8c, 0x98, 0xa4]);
  motif(rising, 0, HOME, WALK, BRASS, T_BRASS, 0x54);
  motif(rising, 32, HOME, WALK, BRASS, T_BRASS, 0x5c);
  motif(rising, 64, CALLS[1], WALK, BRASS, T_BRASS, 0x64);
  melody(rising, [[96, 'G-4', 8], [104, 'A-4', 8], [112, 'C-5', 16]], BRASS, T_BRASS, 0x6c);
  for (let i = 0; i < 4; i++) {
    WALK.slice(0, i + 1).forEach(([row]) => put(rising, i * 32 + row, T_KIT, KICK, KIT, 0x54 + i * 7));
    if (i) stutter(rising, BROKEN, i * 32 + [0, 28, 11, 9][i], i + 1, 0x3c + i * 8, 'rise');
  }
  debris(rising, BROKEN, { from: 16, to: 112, vol: 0x50, density: 0.15, until: 0.75, seed: 77 });
  tear(rising, BROKEN, 112, 0x48);
  tear(rising, BROKEN, 120, 0x60);

  // All four calls again, over the full band, with the tune on top.
  const sun = run('Full Sun', 0x74, 1348, 0.75);
  sweep(sun, T_HUM, PAD, [0x94, 0x98, 0xa0, 0xa8]);
  sweep(sun, T_AIR, ARP, [0x90, 0x94, 0x98, 0x9c, 0xa0, 0xa0, 0xa4, 0xa8]);
  crash(sun, 64, 0x60);
  CALLS.forEach((notes, i) => motif(sun, i * 32, notes, WALK, BRASS, T_BRASS, 0x74));
  melody(sun, TUNE, METAL, T_METAL, 0x5c);
  CALLS.forEach((notes, i) => motif(sun, i * 32, shift(notes, -1), WALK, PIANO, T_PIANO, 0x3c));

  // The last time round the motif stops a note short. "Nobody's Frequency" finishes it, a step lower.
  const after = pat('Afterglow');
  crash(after, 0, 0x5c);
  put(after, 0, T_KIT, KICK, KIT, 0x74);
  chords(after, [DAYLIGHT[0], DAYLIGHT[1], ['A-3', 'D-4', 'E-4']], 32, PAD, T_PAD, 0x4c);
  sweep(after, T_METAL, PAD, [0x90, 0x7c, 0x6c, 0x60]);
  put(after, 0, T_BASS, 'D-2', BASS, 0x5c);
  off(after, 28, T_BASS);
  put(after, 32, T_BASS, 'A#1', BASS, 0x50);
  off(after, 60, T_BASS);
  put(after, 64, T_HUM, 'D-2', HUM, 0x4c);
  put(after, 32, T_KIT, KICK, KIT, 0x50);
  drift(after, DAYLIGHT_ARP, { every: 2, inst: ARP, track: T_ARP, vol: 0x3c, to: 64, rest: [4] });
  put(after, 0, T_ARP, null, ARP, -1, 'C', 0x78);
  put(after, 32, T_ARP, null, ARP, -1, 'C', 0x60);
  motif(after, 4, HOME, WALK, PIANO, T_PIANO, 0x60);
  melody(after, [[68, 'A-3', 8], [76, 'E-4', 14], [90, 'D-4', 30]], PIANO, T_PIANO, 0x50);
  debris(after, BROKEN, { from: 1, to: 96, vol: 0x48, density: 0.45, until: 0, seed: 63 });
  put(after, 64, T_LEFT, 'D-2', PIANO, 0x40);
  put(after, 64, T_AIR, 'C-4', AIR, 0x3c);
  for (let t = 0; t < 3; t++) off(after, 104, T_PAD + t);
  off(after, 108, T_HUM);
  off(after, 112, T_AIR);

  clear(daybreak, T_PIANO, T_LEFT, T_BRASS);
  clear(still, T_BASS, T_ARP, T_BRASS, T_METAL, T_ORGAN, T_ORGAN + 1);
  clear(rising, T_GLITCH, T_PIANO, T_LEFT, T_HUM, T_AIR);
  clear(after, T_BRASS, T_METAL, T_ORGAN, T_ORGAN + 1);
  const patterns = [flare, daybreak, still, rising, sun, after];
  human(patterns, [T_PIANO, T_LEFT, T_HITS], 5);
  return suiteSong(
    'First Light',
    names,
    [
      instrument('Night Pad', 0.285, {}, { cutoff: 950 }),
      instrument('Bedrock Bass', 0.84),
      instrument('Felt Piano', 0.9, { pan: -0.08 }),
      // Darker than the preset: it sits inside the band rather than on top of it.
      instrument('Rain City Brass', 0.5, { pan: 0.08 }, { cutoff: 520, filterEnv: 0.4, chorus: 2, chorusMix: 0.45 }),
      instrument('Bowed Metal', 0.54, { pan: 0.2 }, { xmod: 0.22, aA: 0.3 }),
      instrument('Clockwork', 0.72, { pan: -0.25 }),
      // Driven and opened up, so the stutters tear.
      instrument('Tunnel Kit', 0.66, {}, { drumDrive: 0.6, drumTone: 0.42, hatLevel: 0.5, snareSnappy: 0.8, kickDecay: 0.4 }),
      instrument('Scrap Metal', 0.7, { pan: 0.35 }),
      instrument('Arc Drone', 0.34, {}, { cutoff: 260 }),
      instrument('Radio Static', 0.31),
      instrument('Rust Reed', 0.44, { pan: 0.15 }),
      instrument('Torn Signal', 0.95),
    ],
    patterns,
    [0, 1, 2, 3, 4, 5],
    { delayFeedback: 0.42, reverbDamp: 0.52 },
  );
}
