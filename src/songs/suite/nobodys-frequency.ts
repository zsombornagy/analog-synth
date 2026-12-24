// "Nobody's Frequency": lonely and worn. The motif, A E D G, falls back to where it began.

import { drumSounds } from '../../song/drum-sounds';
import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { KICK, SNARE, TOM_L, melody, off, put } from '../compose';
import { instrument, suiteSong, T_PAD, T_BASS, T_PIANO, T_LEFT, T_REED, T_METAL, T_ARP, T_KIT, T_HITS, T_AIR, T_HUM, TRACKS, PAD, BASS, PIANO, REED, METAL, ARP, KIT, SCRAP, HUM, AIR } from './band';
import { WALK, SLOW, VAST, motif, chords, drift, clear, sweep, human, ticks } from './technique';

/** Dm, Bb, Gm, Dm: the low D never moves in the pad, only the voices above it. */
const LONELY = [
  ['D-3', 'A-3', 'F-4'],
  ['D-3', 'A#3', 'F-4'],
  ['D-3', 'A#3', 'G-4'],
  ['D-3', 'A-3', 'E-4'],
];

const LONELY_ARP = [
  ['D-4', 'A-4', 'F-4', 'E-4', 'A-3'],
  ['D-4', 'A#4', 'F-4', 'C-4', 'A#3'],
  ['D-4', 'A#4', 'G-4', 'A-4', 'A#3'],
  ['D-4', 'A-4', 'E-4', 'G-4', 'A-3'],
];

export function nobodysFrequency(): Song {
  const pat = (name: string) => emptyPattern(TRACKS.length, 128, name);
  const bass = (p: Pattern, vol: number, pulse = false) =>
    ['D-2', 'A#1', 'G-1', 'D-2'].forEach((n, i) => {
      const r = i * 32;
      put(p, r, T_BASS, n, BASS, vol);
      if (pulse) {
        off(p, r + 13, T_BASS);
        put(p, r + 16, T_BASS, n, BASS, vol - 12);
        put(p, r + 26, T_BASS, n, BASS, vol - 24);
      }
      off(p, r + 30, T_BASS);
    });

  // The motif by itself: a piano in an empty room, with a radio left on.
  const room = pat('Empty Room');
  put(room, 0, T_AIR, 'C-4', AIR, 0x50);
  put(room, 0, T_HUM, 'D-2', HUM, 0x54);
  motif(room, 12, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x58);
  put(room, 64, T_LEFT, 'D-2', PIANO, 0x40);
  motif(room, 72, ['A-3', 'E-4', 'D-4', 'D-3'], WALK, PIANO, T_PIANO, 0x54);
  put(room, 104, T_LEFT, 'A-2', PIANO, 0x34);
  off(room, 120, T_AIR);

  const walk = pat('Walking');
  chords(walk, LONELY, 32, PAD, T_PAD, 0x54);
  put(walk, 0, T_HUM, 'D-2', HUM, 0x50);
  sweep(walk, T_PAD, PAD, [0x68, 0x74, 0x80, 0x78]);
  bass(walk, 0x54);
  motif(walk, 4, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x5c);
  put(walk, 52, T_PIANO, 'F-4', PIANO, 0x3c);
  motif(walk, 68, ['D-4', 'A-4', 'G-4', 'C-4'], WALK, PIANO, T_PIANO, 0x5c);
  put(walk, 32, T_LEFT, 'A#2', PIANO, 0x40);
  put(walk, 96, T_LEFT, 'D-3', PIANO, 0x40);
  put(walk, 0, T_KIT, KICK, KIT, 0x50);
  put(walk, 64, T_KIT, KICK, KIT, 0x48);
  put(walk, 44, T_HITS, 'D-4', SCRAP, 0x2c);
  put(walk, 108, T_HITS, 'A-3', SCRAP, 0x34);

  // Old machines, still running.
  const machines = pat('Machines');
  put(machines, 0, T_HUM, 'D-2', HUM, 0x50);
  chords(machines, LONELY, 32, PAD, T_PAD, 0x50);
  bass(machines, 0x5c);
  drift(machines, LONELY_ARP, { every: 2, inst: ARP, track: T_ARP, vol: 0x48 });
  sweep(machines, T_AIR, ARP, [0x60, 0x68, 0x70, 0x78, 0x80, 0x84, 0x80, 0x78]);
  motif(machines, 0, ['A-4', 'E-5', 'D-5', 'G-4'], VAST, METAL, T_METAL, 0x58);
  for (let bar = 0; bar < 8; bar++) if (bar % 2 === 0) {
    put(machines, bar * 16, T_KIT, KICK, KIT, 0x5c);
    put(machines, bar * 16 + 10, T_KIT, KICK, KIT, 0x3c);
  }
  put(machines, 24, T_HITS, 'D-4', SCRAP, 0x30);
  put(machines, 88, T_HITS, 'G-3', SCRAP, 0x38);
  ticks(machines, T_KIT, KIT, 0.05, 0.16, 0x34, 71);

  const heart = (p: Pattern, vol: number) => {
    for (let bar = 0; bar < 8; bar++) {
      const r = bar * 16;
      put(p, r, T_KIT, KICK, KIT, vol);
      if (bar % 2) put(p, r + 6, T_KIT, KICK, KIT, vol - 0x20);
      put(p, r + 8, T_KIT, SNARE - 12, KIT, vol - 0x18);
      if (bar % 4 === 3) put(p, r + 13, T_KIT, TOM_L - 12, KIT, vol - 0x20);
    }
  };

  const distance = pat('Distance');
  chords(distance, LONELY, 32, PAD, T_PAD, 0x58);
  put(distance, 0, T_HUM, 'D-2', HUM, 0x50);
  sweep(distance, T_PAD, PAD, [0x84, 0x88, 0x90, 0x84]);
  bass(distance, 0x64, true);
  drift(distance, LONELY_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x40, rest: [3] });
  sweep(distance, T_AIR, ARP, [0x74, 0x78, 0x80, 0x84, 0x88, 0x8c, 0x84, 0x7c]);
  heart(distance, 0x68);
  motif(distance, 0, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, REED, T_REED, 0x60);
  motif(distance, 64, ['D-4', 'A-4', 'G-4', 'C-4'], WALK, REED, T_REED, 0x68);
  melody(distance, [[108, 'A-3', 16]], REED, T_REED, 0x50);
  melody(distance, [[44, 'A-4', 6], [50, 'F-4', 12], [112, 'E-5', 12]], PIANO, T_PIANO, 0x48);
  put(distance, 56, T_HITS, 'D-4', SCRAP, 0x38);
  put(distance, 120, T_HITS, 'A-3', SCRAP, 0x40);
  ticks(distance, T_KIT, KIT, 0.12, 0.2, 0x34, 912);

  // The motif gets an answer, but only its own echo a bar later.
  const answer = pat('Echo');
  chords(answer, LONELY, 32, PAD, T_PAD, 0x58);
  put(answer, 0, T_HUM, 'D-2', HUM, 0x50);
  sweep(answer, T_PAD, PAD, [0x84, 0x7c, 0x74, 0x68]);
  bass(answer, 0x5c, true);
  drift(answer, LONELY_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x3a, rest: [1, 3] });
  sweep(answer, T_AIR, ARP, [0x80, 0x78, 0x70, 0x68, 0x60, 0x58, 0x50, 0x48]);
  motif(answer, 0, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x60);
  motif(answer, 16, ['A-4', 'E-5', 'D-5', 'A-4'], WALK, METAL, T_METAL, 0x4c);
  motif(answer, 64, ['D-4', 'A-4', 'G-4', 'C-4'], WALK, PIANO, T_PIANO, 0x5c);
  motif(answer, 80, ['D-5', 'A-5', 'G-5', 'D-5'], WALK, METAL, T_METAL, 0x44);
  for (let bar = 0; bar < 6; bar += 1) put(answer, bar * 16, T_KIT, KICK, KIT, 0x5c - bar * 6);
  ticks(answer, T_KIT, KIT, 0.16, 0.02, 0x30, 4401);

  const nobody = pat('Nobody');
  put(nobody, 0, T_AIR, 'C-4', AIR, 0x48);
  put(nobody, 0, T_HUM, 'D-2', HUM, 0x50);
  chords(nobody, [['D-3', 'A-3', 'E-4']], 32, PAD, T_PAD, 0x40);
  for (let t = 0; t < 3; t++) off(nobody, 56, T_PAD + t);
  put(nobody, 0, T_BASS, 'D-2', BASS, 0x4c);
  off(nobody, 40, T_BASS);
  put(nobody, 0, T_KIT, KICK, KIT, 0x48);
  motif(nobody, 24, ['A-3', 'E-4', 'D-4', 'G-3'], SLOW, PIANO, T_PIANO, 0x50);
  off(nobody, 92, T_AIR);
  off(nobody, 88, T_HUM);

  for (const p of [room, nobody]) clear(p, T_ARP, T_REED, T_METAL);
  const patterns = [room, walk, machines, distance, answer, nobody];
  human(patterns, [T_PIANO, T_LEFT, T_REED, T_HITS], 17);
  return suiteSong(
    "Nobody's Frequency",
    TRACKS,
    [
      instrument('Night Pad', 0.285),
      instrument('Earth Sub', 0.86, {}, { cutoff: 380 }),
      instrument('Felt Piano', 0.82, { pan: -0.08 }),
      instrument('Low Reed', 0.47, { pan: 0.12 }),
      instrument('Bowed Metal', 0.54, { pan: 0.25 }),
      instrument('Clockwork', 0.73, { pan: -0.25 }),
      // Knocks, sand and a brush: somebody was here once.
      instrument('Tunnel Kit', 0.6, {}, { ...drumSounds({ snareSound: 'Brush', rimSound: 'Knuckle', tomSound: 'Depth', shakerSound: 'Sand' }), snareLevel: 0.85 }),
      instrument('Scrap Metal', 0.75, { pan: 0.35 }),
      instrument('Arc Drone', 0.36, {}, { cutoff: 260 }),
      instrument('Radio Static', 0.34),
    ],
    patterns,
    [0, 1, 2, 3, 4, 5],
    {},
  );
}
