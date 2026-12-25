// "Something Moves": the leap sours into a tritone, A Eb D G, and the middle runs in double time.

import { drumSounds } from '../../song/drum-sounds';
import { emptyPattern, type Pattern, type Song } from '../../song/types';
import { CYMBAL, KICK, SNARE, TOM_L, TOM_M, instrument, off, put } from '../compose';
import { suiteSong, T_PAD, T_BASS, T_PIANO, T_REED, T_METAL, T_ARP, T_KIT, T_HITS, T_AIR, T_HUM, TRACKS, PAD, BASS, PIANO, REED, METAL, ARP, KIT, SCRAP, HUM, AIR } from './band';
import { WALK, SLOW, RUN, motif, chords, drift, clear, sweep, human, ticks } from './technique';

/** Everything over a D that never moves. */
const THREAT = [
  ['D-3', 'A-3', 'F-4'],
  ['D#3', 'A#3', 'G-4'],
  ['D-3', 'A-3', 'F-4'],
  ['C-3', 'G-3', 'E-4'],
];

const THREAT_ARP = [
  ['D-4', 'A-3', 'F-4', 'D-4', 'E-4', 'A-4'],
  ['D#4', 'A#3', 'G-4', 'D#4', 'D-4', 'A#4'],
  ['D-4', 'A-3', 'F-4', 'D-4', 'E-4', 'A-4'],
  ['C-4', 'G-3', 'E-4', 'C-4', 'D-4', 'G-4'],
];

/** The fight is thick with ticks, and a pebble cuts through more than its size. */
const SOFT_RIM = 0.6;

export function somethingMoves(): Song {
  const pat = (name: string, rows = 128) => emptyPattern(TRACKS.length, rows, name);

  // The drone holds D; E flat comes and goes above it.
  const listen = pat('Listening');
  put(listen, 0, T_HUM, 'D-2', HUM, 0x60);
  put(listen, 0, T_AIR, 'C-4', AIR, 0x50);
  chords(listen, [['D-3', 'A-3'], ['D#3', 'A#3'], ['D-3', 'A-3'], ['D#3', 'G-3']], 32, PAD, T_PAD, 0x4c);
  sweep(listen, T_BASS, PAD, [0x60, 0x70, 0x68, 0x7c]);
  motif(listen, 24, ['A-4', 'D#5', 'D-5', 'G-4'], SLOW, METAL, T_METAL, 0x54);
  for (const [r, v] of [[0, 0x4c], [3, 0x34], [48, 0x4c], [51, 0x34], [80, 0x50], [83, 0x38], [104, 0x54], [107, 0x3c], [120, 0x58], [123, 0x40]]) {
    put(listen, r, T_KIT, KICK, KIT, v);
  }
  put(listen, 64, T_HITS, 'G#3', SCRAP, 0x34);
  put(listen, 116, T_HITS, 'D-4', SCRAP, 0x3c);
  ticks(listen, T_KIT, KIT, 0.03, 0.2, 0x38, 333, SOFT_RIM);

  const pulse = (p: Pattern, from: number, to: number, v0: number, v1: number, note = 'D-2') => {
    for (let r = from; r < to; r += 2) {
      const v = v0 + ((v1 - v0) * (r - from)) / (to - from);
      put(p, r, T_BASS, note, BASS, Math.round(v + (r % 8 === 0 ? 12 : r % 4 === 0 ? 0 : -10)), 'K', 5);
    }
  };

  const closer = pat('Closer');
  put(closer, 0, T_HUM, 'D-2', HUM, 0x50);
  put(closer, 0, T_AIR, 'C-4', AIR, 0x48);
  chords(closer, [['D-3', 'A-3'], ['D#3', 'A#3'], ['D-3', 'A-3'], ['D#3', 'A#3']], 32, PAD, T_PAD, 0x54);
  pulse(closer, 0, 128, 0x38, 0x64);
  drift(closer, [THREAT_ARP[0], THREAT_ARP[1], THREAT_ARP[2], THREAT_ARP[1]], { every: 1, inst: ARP, track: T_ARP, vol: 0x3c, rest: [1], from: 32 });
  sweep(closer, T_ARP, ARP, [0x40, 0x48, 0x50, 0x58, 0x64, 0x70, 0x7c, 0x88]);
  motif(closer, 16, ['A-2', 'D#3', 'D-3', 'G-2'], WALK, PIANO, T_PIANO, 0x60);
  motif(closer, 80, ['A-2', 'D#3', 'D-3', 'G-2'], WALK, PIANO, T_PIANO, 0x6c);
  motif(closer, 80, ['A-3', 'D#4', 'D-4', 'G-3'], WALK, REED, T_REED, 0x54);
  for (let bar = 0; bar < 8; bar++) {
    put(closer, bar * 16, T_KIT, KICK, KIT, 0x50 + bar * 3);
    put(closer, bar * 16 + 3, T_KIT, KICK, KIT, 0x34 + bar * 3);
    if (bar >= 4) put(closer, bar * 16 + 8, T_KIT, TOM_L - 12, KIT, 0x40 + bar * 3);
  }
  [120, 122, 124, 125, 126, 127].forEach((r, i) => put(closer, r, T_KIT, i % 2 ? TOM_M - 12 : TOM_L - 12, KIT, 0x48 + i * 7));
  put(closer, 60, T_HITS, 'G#3', SCRAP, 0x3c);
  put(closer, 124, T_HITS, 'D-3', SCRAP, 0x58);
  ticks(closer, T_KIT, KIT, 0.15, 0.3, 0x38, 808, SOFT_RIM);

  // Double time: every half bar is a bar of 160.
  const fight = (name: string, o: { drums: number; motif: boolean; high?: boolean; fill?: boolean }) => {
    const p = pat(name, 64);
    chords(p, THREAT, 16, PAD, T_PAD, 0x5c);
    for (let h = 0; h < 8; h++) {
      const r = h * 8;
      const steps: [number, string, number][] = [[0, 'D-2', 0x70], [2, 'D-2', 0x50], [3, 'D-3', 0x48], [5, 'D-2', 0x5c], [6, 'D-2', 0x50]];
      for (const [i, n, v] of steps) put(p, r + i, T_BASS, h === 7 && i > 3 ? 'C-2' : n, BASS, v, 'K', 5);
      put(p, r, T_KIT, KICK, KIT, o.drums);
      put(p, r + 4, T_KIT, SNARE - 12, KIT, o.drums - 0x10);
      if (h % 2) put(p, r + 3, T_KIT, KICK, KIT, o.drums - 0x1c);
      else put(p, r + 6, T_KIT, KICK, KIT, o.drums - 0x20);
    }
    drift(p, THREAT_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x44 });
    // No room for static in here.
    off(p, 0, T_AIR);
    put(p, 0, T_HUM, 'D-2', HUM, 0x54);
    sweep(p, T_ARP, ARP, [0x80, 0x88, 0x84, 0x90]);
    if (o.motif) {
      motif(p, 0, ['A-3', 'D#4', 'D-4', 'G-3'], RUN, REED, T_REED, 0x70);
      motif(p, 32, ['A-3', 'E-4', 'D-4', 'G-3'], RUN, REED, T_REED, 0x70);
      motif(p, 32, ['A-2', 'E-3', 'D-3', 'G-2'], RUN, PIANO, T_PIANO, 0x64);
    }
    if (o.high) motif(p, 0, ['A-4', 'D#5', 'D-5', 'G-4'], [[0, 12], [12, 20], [32, 14], [46, 14]], METAL, T_METAL, 0x64);
    put(p, 16, T_HITS, 'D-3', SCRAP, 0x54);
    put(p, 44, T_HITS, 'G#3', SCRAP, 0x44);
    if (o.fill) [56, 57, 58, 60, 61, 62, 63].forEach((r, i) => put(p, r, T_KIT, i % 3 ? TOM_L - 12 : TOM_M - 12, KIT, 0x50 + i * 5));
    ticks(p, T_KIT, KIT, 0.6, 0.6, 0x34, 55 + name.length, SOFT_RIM);
    return p;
  };
  const contact = fight('Contact', { drums: 0x6c, motif: false });
  const contact2 = fight('Contact II', { drums: 0x70, motif: true });
  const contact3 = fight('Contact III', { drums: 0x74, motif: true, high: true, fill: true });
  put(contact, 0, T_HITS, CYMBAL - 12, KIT, 0x40);

  // Behind cover: nearly everything stops, and the motif is itself for a moment.
  const cover = pat('Cover', 64);
  put(cover, 0, T_HUM, 'D-2', HUM, 0x64);
  put(cover, 0, T_AIR, 'C-4', AIR, 0x44);
  chords(cover, [['D-3', 'A-3', 'E-4'], ['D#3', 'A#3', 'G-4']], 32, PAD, T_PAD, 0x48);
  motif(cover, 4, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x60);
  for (let r = 0; r < 64; r += 16) {
    put(cover, r, T_KIT, KICK, KIT, 0x54);
    put(cover, r + 3, T_KIT, KICK, KIT, 0x38);
  }
  pulse(cover, 32, 64, 0x30, 0x68);
  drift(cover, [THREAT_ARP[0], THREAT_ARP[1]], { every: 1, inst: ARP, track: T_ARP, vol: 0x3c, from: 32 });
  sweep(cover, T_ARP, ARP, [0x40, 0x40, 0x58, 0x74]);
  [58, 60, 61, 62, 63].forEach((r, i) => put(cover, r, T_KIT, TOM_L - 12, KIT, 0x44 + i * 8));
  ticks(cover, T_KIT, KIT, 0.08, 0.3, 0x34, 77, SOFT_RIM);

  const gone = pat('Gone');
  put(gone, 0, T_HUM, 'D-2', HUM, 0x60);
  put(gone, 0, T_AIR, 'C-4', AIR, 0x48);
  put(gone, 0, T_KIT, KICK, KIT, 0x70);
  put(gone, 0, T_HITS, 'D-3', SCRAP, 0x5c);
  chords(gone, [['D-3', 'A-3', 'D-4'], ['D#3', 'A#3', 'D-4'], ['D-3', 'A-3', 'E-4']], 32, PAD, T_PAD, 0x48);
  sweep(gone, T_BASS, PAD, [0x78, 0x70, 0x68, 0x60]);
  motif(gone, 20, ['A-4', 'D#5', 'D-5', 'G-4'], WALK, METAL, T_METAL, 0x44);
  motif(gone, 68, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x54);
  put(gone, 32, T_KIT, KICK, KIT, 0x48);
  put(gone, 35, T_KIT, KICK, KIT, 0x30);
  for (let t = 0; t < 3; t++) off(gone, 104, T_PAD + t);
  off(gone, 96, T_HUM);
  off(gone, 88, T_AIR);
  ticks(gone, T_KIT, KIT, 0.16, 0, 0x30, 1207, SOFT_RIM);

  for (const p of [listen, cover, gone]) clear(p, T_ARP, T_REED, T_METAL, T_BASS);
  const patterns = [listen, closer, contact, contact2, cover, contact3, gone];
  human(patterns, [T_PIANO, T_HITS], 23);
  return suiteSong(
    'Something Moves',
    TRACKS,
    [
      instrument('Night Pad', 0.285),
      instrument('Raider Pulse', 0.8, { delaySend: 0, reverbSend: 0 }, { cutoff: 300, filterEnv: 0.5, resonance: 0.3 }),
      instrument('Felt Piano', 0.87, { pan: -0.08 }),
      instrument('Low Reed', 0.41, { pan: 0.1 }, { cutoff: 640, cutoff2: 570, drive: 0.55 }),
      instrument('Bowed Metal', 0.5, { pan: 0.25 }, { xmod: 0.42 }),
      instrument('Clockwork', 0.68, { pan: -0.25 }),
      // Stones, scrap and oil drums.
      instrument('Tunnel Kit', 0.66, {}, { ...drumSounds({ snareSound: 'Scrap', rimSound: 'Pebble', tomSound: 'Barrel', shakerSound: 'Seeds', cymbalSound: 'Gong' }) }),
      instrument('Scrap Metal', 0.78, { pan: 0.35 }),
      instrument('Arc Drone', 0.42, {}, { cutoff: 240 }),
      instrument('Radio Static', 0.32),
    ],
    patterns,
    [0, 1, 2, 3, 4, 3, 5, 6],
    { reverbDecay: 4.8, delayFeedback: 0.34 },
  );
}
