// "Leave a Light On": D Dorian. The motif's last note climbs to B instead of falling to G.

import { drumSounds } from '../../song/drum-sounds';
import { parseNote } from '../../song/notes';
import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { KICK, SHAKER, SNARE, TOM_L, melody, off, put, type Phrase } from '../compose';
import { instrument, suiteSong, T_PAD, T_BASS, T_PIANO, T_LEFT, T_REED, T_METAL, T_ARP, T_KIT, T_HITS, T_AIR, T_HUM, T_ORGAN, TRACKS, PAD, BASS, PIANO, REED, METAL, ARP, KIT, SCRAP, HUM, AIR, ORGAN } from './band';
import { WALK, motif, chords, drift, clear, sweep, human, type Four } from './technique';

/** Dm, F, C, G. The B natural in the last chord is the light. */
const HOPE = [
  ['A-3', 'D-4', 'F-4'],
  ['A-3', 'C-4', 'F-4'],
  ['G-3', 'C-4', 'E-4'],
  ['G-3', 'B-3', 'D-4'],
];

const HOPE_ARP = [
  ['D-4', 'A-4', 'E-4', 'F-4', 'A-3', 'C-5'],
  ['F-4', 'A-4', 'C-4', 'G-4', 'A-3', 'C-5'],
  ['E-4', 'G-4', 'C-4', 'D-4', 'G-3', 'C-5'],
  ['D-4', 'G-4', 'B-3', 'A-4', 'G-3', 'B-4'],
];

const HOPE_BASS = ['D-2', 'F-2', 'C-2', 'G-1'];

export function leaveALightOn(): Song {
  const names = [...TRACKS, 'Organ 1', 'Organ 2'];
  const pat = (name: string) => emptyPattern(names.length, 128, name);
  const bass = (p: Pattern, vol: number, moving = false) =>
    HOPE_BASS.forEach((n, i) => {
      const r = i * 32;
      put(p, r, T_BASS, n, BASS, vol);
      if (moving) {
        off(p, r + 12, T_BASS);
        put(p, r + 16, T_BASS, n, BASS, vol - 10);
        put(p, r + 22, T_BASS, parseNote(n) + 7, BASS, vol - 20);
      }
      off(p, r + 30, T_BASS);
    });
  const organ = (p: Pattern, vol: number) => {
    chords(p, [['D-3', 'A-3'], ['C-3', 'A-3'], ['C-3', 'G-3'], ['B-2', 'G-3']], 32, ORGAN, T_ORGAN, vol);
  };
  /** The phrase the piece is built on: the motif falls, twice, and then it climbs. */
  const phrase = (p: Pattern, inst: number, track: number, vol: number, up = 0) => {
    const at = (n: string) => {
      const m = parseNote(n) + up * 12;
      return `${n.slice(0, 2)}${Math.floor(m / 12) - 1}`;
    };
    motif(p, 0, ['A-3', 'E-4', 'D-4', 'G-3'].map(at) as Four, WALK, inst, track, vol);
    melody(p, [[44, at('A-3'), 6], [50, at('C-4'), 14]], inst, track, vol - 10);
    motif(p, 64, ['G-3', 'D-4', 'C-4', 'E-4'].map(at) as Four, [[0, 6], [6, 10], [16, 8], [24, 8]], inst, track, vol);
    motif(p, 96, ['D-4', 'A-4', 'G-4', 'B-4'].map(at) as Four, [[0, 6], [6, 6], [12, 6], [18, 14]], inst, track, vol + 6);
  };

  const table = pat('Kitchen Table');
  put(table, 0, T_AIR, 'C-4', AIR, 0x38);
  phrase(table, PIANO, T_PIANO, 0x58);
  ['D-2', 'F-2', 'C-2', 'G-2'].forEach((n, i) => {
    put(table, i * 32, T_LEFT, n, PIANO, 0x44);
    put(table, i * 32 + 12, T_LEFT, parseNote(n) + 7, PIANO, 0x34);
  });
  chords(table, [[], [], HOPE[2], HOPE[3]], 32, PAD, T_PAD, 0x30);

  const window = pat('Window');
  chords(window, HOPE, 32, PAD, T_PAD, 0x4c);
  sweep(window, T_HUM, PAD, [0x68, 0x70, 0x78, 0x84]);
  organ(window, 0x48);
  bass(window, 0x54);
  drift(window, HOPE_ARP, { every: 2, inst: ARP, track: T_ARP, vol: 0x40, from: 32 });
  sweep(window, T_AIR, ARP, [0x60, 0x68, 0x70, 0x80]);
  motif(window, 4, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x58);
  motif(window, 96, ['D-4', 'A-4', 'G-4', 'B-4'], [[0, 6], [6, 6], [12, 6], [18, 14]], PIANO, T_PIANO, 0x5c);
  melody(window, [[50, 'C-5', 12], [82, 'E-4', 12]], PIANO, T_PIANO, 0x3c);
  put(window, 0, T_KIT, KICK, KIT, 0x44);
  put(window, 64, T_KIT, KICK, KIT, 0x44);

  const drums = (p: Pattern, vol: number, busy: boolean) => {
    for (let bar = 0; bar < 8; bar++) {
      const r = bar * 16;
      put(p, r, T_KIT, KICK, KIT, vol);
      put(p, r + 8, T_KIT, SNARE - 12, KIT, vol - 0x18);
      if (busy || bar % 2) put(p, r + 10, T_KIT, KICK, KIT, vol - 0x18);
      if (busy && bar % 4 === 3) put(p, r + 14, T_KIT, TOM_L - 12, KIT, vol - 0x1c);
      for (let i = 2; i < 16; i += 4) put(p, r + i, T_HITS, SHAKER - 12, KIT, busy ? 0x34 : 0x28);
    }
  };

  const home = pat('Walking Home');
  chords(home, HOPE, 32, PAD, T_PAD, 0x54);
  sweep(home, T_HUM, PAD, [0x80, 0x84, 0x88, 0x90]);
  bass(home, 0x60, true);
  drift(home, HOPE_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x3c, rest: [4] });
  sweep(home, T_AIR, ARP, [0x74, 0x78, 0x7c, 0x80, 0x84, 0x88, 0x8c, 0x90]);
  phrase(home, REED, T_REED, 0x5c);
  drums(home, 0x5c, false);
  put(home, 40, T_HITS, 'D-4', SCRAP, 0x30);
  put(home, 104, T_HITS, 'G-3', SCRAP, 0x38);
  melody(home, [[28, 'F-5', 12], [60, 'E-5', 12], [92, 'D-5', 12]], PIANO, T_PIANO, 0x3c);

  // The climb: the same leap, starting higher each time.
  const CLIMB: Phrase = [
    [0, 'A-4', 6], [6, 'E-5', 10], [16, 'D-5', 14],
    [32, 'C-5', 6], [38, 'G-5', 10], [48, 'F-5', 14],
    [64, 'G-4', 6], [70, 'D-5', 10], [80, 'E-5', 14],
    [96, 'D-5', 6], [102, 'A-5', 10], [112, 'G-5', 4], [116, 'B-4', 12],
  ];
  const light = (name: string, full: boolean) => {
    const p = pat(name);
    chords(p, HOPE, 32, PAD, T_PAD, 0x60);
    sweep(p, T_HUM, PAD, full ? [0x90, 0x94, 0x98, 0xa0] : [0x88, 0x8c, 0x90, 0x94]);
    organ(p, full ? 0x54 : 0x48);
    bass(p, 0x68, true);
    drift(p, HOPE_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x40, rest: full ? [] : [4] });
    sweep(p, T_AIR, ARP, [0x84, 0x88, 0x8c, 0x90, 0x94, 0x94, 0x98, 0x9c]);
    drums(p, 0x68, true);
    melody(p, CLIMB, METAL, T_METAL, full ? 0x64 : 0x58);
    if (full) phrase(p, REED, T_REED, 0x5c);
    else melody(p, [[28, 'A-3', 12], [60, 'C-4', 12], [92, 'G-3', 12]], REED, T_REED, 0x50);
    melody(p, [[24, 'F-4', 8], [56, 'A-4', 8], [88, 'G-4', 8]], PIANO, T_PIANO, 0x4c);
    return p;
  };
  const lit = light('Light', false);
  const lit2 = light('Light II', true);

  const left = pat('Left On');
  put(left, 0, T_KIT, KICK, KIT, 0x58);
  chords(left, [HOPE[0], HOPE[3], ['A-3', 'D-4', 'E-4']], 32, PAD, T_PAD, 0x44);
  sweep(left, T_METAL, PAD, [0x80, 0x74, 0x68, 0x60]);
  put(left, 0, T_BASS, 'D-2', BASS, 0x54);
  put(left, 32, T_BASS, 'G-1', BASS, 0x4c);
  put(left, 64, T_BASS, 'D-2', BASS, 0x48);
  off(left, 92, T_BASS);
  motif(left, 4, ['A-3', 'E-4', 'D-4', 'B-3'], WALK, PIANO, T_PIANO, 0x58);
  motif(left, 66, ['A-3', 'E-4', 'D-4', 'A-4'], [[0, 7], [7, 11], [18, 10], [28, 26]], PIANO, T_PIANO, 0x4c);
  put(left, 64, T_LEFT, 'D-2', PIANO, 0x40);
  put(left, 72, T_LEFT, 'A-2', PIANO, 0x34);
  put(left, 64, T_HUM, 'D-2', HUM, 0x44);
  off(left, 108, T_HUM);
  put(left, 0, T_ORGAN, 'D-3', ORGAN, 0x40);
  put(left, 0, T_ORGAN + 1, 'A-3', ORGAN, 0x40);
  put(left, 32, T_ORGAN + 1, 'G-3', ORGAN, 0x3c);
  off(left, 60, T_ORGAN);
  off(left, 60, T_ORGAN + 1);
  for (let t = 0; t < 3; t++) off(left, 100, T_PAD + t);

  clear(table, T_ARP, T_REED, T_METAL, T_BASS);
  clear(window, T_AIR, T_LEFT);
  clear(home, T_ORGAN, T_ORGAN + 1);
  clear(lit, T_REED);
  clear(left, T_ARP, T_REED, T_METAL);
  const patterns = [table, window, home, lit, lit2, left];
  human(patterns, [T_PIANO, T_LEFT, T_REED], 41);
  return suiteSong(
    'Leave a Light On',
    names,
    [
      instrument('Night Pad', 0.285, {}, { cutoff: 950 }),
      instrument('Earth Sub', 0.84, {}, { cutoff: 400 }),
      instrument('Felt Piano', 0.82, { pan: -0.08 }),
      instrument('Low Reed', 0.46, { pan: 0.12 }),
      instrument('Bowed Metal', 0.54, { pan: 0.2 }, { xmod: 0.22 }),
      instrument('Clockwork', 0.68, { pan: -0.25 }),
      // The softest kit of the three.
      instrument('Tunnel Kit', 0.6, {}, { ...drumSounds({ snareSound: 'Brush', tomSound: 'Skin', shakerSound: 'Sand' }), snareLevel: 0.85 }),
      instrument('Scrap Metal', 0.66, { pan: 0.35 }),
      instrument('Arc Drone', 0.3, {}, { cutoff: 260 }),
      instrument('Radio Static', 0.31),
      instrument('Rust Reed', 0.41, { pan: 0.15 }),
    ],
    patterns,
    [0, 1, 2, 3, 4, 5],
    { delayFeedback: 0.44, reverbDamp: 0.52 },
  );
}
