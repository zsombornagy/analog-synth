import { CYM, K, RIM, SHAKER, SN, TOM_L, TOM_M, melody, off, put, type Phrase } from './compose';
import { parseNote } from './notes';
import { findPreset } from './presets';
import { instrumentFromPreset } from './song';
import { EMPTY, defaultFx, emptyPattern, type Instrument, type Pattern, type Song } from './types';

// Three pieces in D minor at 80 BPM that share one motif: A E D G. It leaps up a fifth,
// steps down, and falls a fifth. Each piece changes what the motif does:
//
//   Nobody's Frequency   A E  D G   it falls back to where it began
//   Something Moves      A Eb D G   the leap sours into a tritone
//   Leave a Light On     A E  D B   the last note climbs instead of falling (Dorian)
//
// Patterns are eight bars (128 rows, 24 seconds) with a chord every two bars, except the
// double-time middle of "Something Moves", where they are four bars.

type Four = [string, string, string, string];

/** Where each note of the motif starts and how long it lasts, in rows. */
type Rhythm = [at: number, len: number][];
const WALK: Rhythm = [[0, 6], [6, 10], [16, 8], [24, 18]];
const SLOW: Rhythm = [[0, 14], [14, 22], [36, 18], [54, 26]];
const VAST: Rhythm = [[0, 24], [24, 38], [62, 30], [92, 28]];
const RUN: Rhythm = [[0, 3], [3, 3], [6, 6], [12, 12]];

function motif(p: Pattern, at: number, notes: Four, rhythm: Rhythm, inst: number, track: number, vol: number) {
  const phrase = notes.map((n, i) => [at + rhythm[i][0], n, rhythm[i][1]]) as Phrase;
  // It leans on the leap and lets go of the last note.
  const lean = [-6, 6, 0, -10];
  melody(p, phrase, inst, track, vol);
  phrase.forEach(([row], i) => (p.cells[row][track].vol = Math.min(127, vol + lean[i])));
}

/** Holds chords on neighbouring tracks, one chord every `rows` rows. */
function chords(p: Pattern, voicings: string[][], rows: number, inst: number, track: number, vol: number) {
  voicings.forEach((v, i) => v.forEach((n, t) => {
    // A note shared with the last chord is held, not struck again.
    if (i === 0 || voicings[i - 1][t] !== n) put(p, i * rows, track + t, n, inst, vol);
  }));
}

/** An arpeggio whose cell is not a divisor of the bar, so its accent drifts against the beat. */
function drift(p: Pattern, cells: string[][], opts: { every: number; inst: number; track: number; vol: number; rest?: number[]; from?: number; to?: number }) {
  const per = p.rows / cells.length;
  let i = 0;
  for (let r = opts.from ?? 0; r < (opts.to ?? p.rows); r += opts.every, i++) {
    const cell = cells[Math.floor(r / per)];
    const k = i % cell.length;
    if (opts.rest?.includes(k)) continue;
    put(p, r, opts.track, cell[k], opts.inst, opts.vol + (k === 0 ? 0x14 : k % 2 ? -8 : 0));
  }
}

/** Releases what is still sounding from the pattern before, on tracks that start this one empty. */
function clear(p: Pattern, ...tracks: number[]) {
  for (const t of tracks) if (p.cells[0][t].note === EMPTY) off(p, 0, t);
}

/** Cutoff moves for an instrument, spread evenly over the pattern. */
function sweep(p: Pattern, track: number, inst: number, values: number[]) {
  const step = p.rows / values.length;
  values.forEach((v, i) => put(p, i * step, track, null, inst, -1, 'C', v));
}

/** Small, repeatable unevenness: loudness everywhere, and a tick of lateness on some tracks. */
function human(patterns: Pattern[], loose: number[], seed: number) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const p of patterns) for (const row of p.cells) row.forEach((c, t) => {
    if (c.note < 0 || c.vol === EMPTY) return;
    c.vol = Math.max(8, Math.min(127, Math.round(c.vol + (rnd() - 0.5) * 12)));
    if (loose.includes(t) && !c.fx && rnd() < 0.35) {
      c.fx = 'D';
      c.param = 1;
    }
  });
}

/** Irregular ticks, like a counter or a cooling engine. Density runs from a to b over the pattern. */
function ticks(p: Pattern, track: number, inst: number, a: number, b: number, vol: number, seed: number) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let r = 0; r < p.rows; r++) {
    const hit = rnd() < a + ((b - a) * r) / p.rows;
    const level = vol * (0.5 + rnd() * 0.5);
    if (hit && p.cells[r][track].note === EMPTY) put(p, r, track, rnd() < 0.7 ? RIM : SHAKER, inst, Math.round(level));
  }
}

function instrument(name: string, volume: number, changes: Partial<Instrument> = {}, patch: Record<string, number> = {}): Instrument {
  const inst = instrumentFromPreset(findPreset(name));
  return { ...inst, volume, ...changes, patch: { ...inst.patch, ...patch } };
}

function song(title: string, names: string[], instruments: Instrument[], patterns: Pattern[], order: number[], fx: Partial<Song['fx']>): Song {
  return {
    version: 1,
    title,
    bpm: 80,
    lpb: 4,
    tpr: 6,
    tracks: names.map((name) => ({ name, mute: false, solo: false })),
    instruments,
    patterns,
    order,
    // One long, dark hall for everything that is not bass or kick.
    fx: { ...defaultFx(), delayTime: 0.75, delayFeedback: 0.4, delayTone: 0.32, reverbSize: 0.85, reverbDecay: 5.6, reverbDamp: 0.6, tape: 0.38, age: 0.4, ...fx },
  };
}

// The three pieces share these tracks; "Leave a Light On" adds an organ.
const T_PAD = 0; // 0..2
const T_BASS = 3;
const T_PIANO = 4;
const T_LEFT = 5;
const T_REED = 6;
const T_METAL = 7;
const T_ARP = 8;
const T_KIT = 9;
const T_HITS = 10;
const T_AIR = 11;
const T_HUM = 12;
const T_ORGAN = 13; // 13..14
const TRACKS = ['Pad 1', 'Pad 2', 'Pad 3', 'Bass', 'Piano', 'Left hand', 'Reed', 'Metal', 'Clockwork', 'Drums', 'Hits', 'Air', 'Hum'];

const PAD = 0;
const BASS = 1;
const PIANO = 2;
const REED = 3;
const METAL = 4;
const ARP = 5;
const KIT = 6;
const SCRAP = 7;
const HUM = 8;
const AIR = 9;
const ORGAN = 10;

// ── Nobody's Frequency ─────────────────────────────────────────────────────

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
  sweep(walk, T_HUM, PAD, [0x68, 0x74, 0x80, 0x78]);
  bass(walk, 0x54);
  motif(walk, 4, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x5c);
  put(walk, 52, T_PIANO, 'F-4', PIANO, 0x3c);
  motif(walk, 68, ['D-4', 'A-4', 'G-4', 'C-4'], WALK, PIANO, T_PIANO, 0x5c);
  put(walk, 32, T_LEFT, 'A#2', PIANO, 0x40);
  put(walk, 96, T_LEFT, 'D-3', PIANO, 0x40);
  put(walk, 0, T_KIT, K, KIT, 0x50);
  put(walk, 64, T_KIT, K, KIT, 0x48);
  put(walk, 44, T_HITS, 'D-4', SCRAP, 0x2c);
  put(walk, 108, T_HITS, 'A-3', SCRAP, 0x34);

  // Old machines, still running.
  const machines = pat('Machines');
  chords(machines, LONELY, 32, PAD, T_PAD, 0x50);
  bass(machines, 0x5c);
  drift(machines, LONELY_ARP, { every: 2, inst: ARP, track: T_ARP, vol: 0x48 });
  sweep(machines, T_AIR, ARP, [0x60, 0x68, 0x70, 0x78, 0x80, 0x84, 0x80, 0x78]);
  motif(machines, 0, ['A-4', 'E-5', 'D-5', 'G-4'], VAST, METAL, T_METAL, 0x58);
  for (let bar = 0; bar < 8; bar++) if (bar % 2 === 0) {
    put(machines, bar * 16, T_KIT, K, KIT, 0x5c);
    put(machines, bar * 16 + 10, T_KIT, K, KIT, 0x3c);
  }
  put(machines, 24, T_HITS, 'D-4', SCRAP, 0x30);
  put(machines, 88, T_HITS, 'G-3', SCRAP, 0x38);
  ticks(machines, T_KIT, KIT, 0.05, 0.16, 0x34, 71);

  const heart = (p: Pattern, vol: number) => {
    for (let bar = 0; bar < 8; bar++) {
      const r = bar * 16;
      put(p, r, T_KIT, K, KIT, vol);
      if (bar % 2) put(p, r + 6, T_KIT, K, KIT, vol - 0x20);
      put(p, r + 8, T_KIT, SN - 12, KIT, vol - 0x18);
      if (bar % 4 === 3) put(p, r + 13, T_KIT, TOM_L - 12, KIT, vol - 0x20);
    }
  };

  const distance = pat('Distance');
  chords(distance, LONELY, 32, PAD, T_PAD, 0x58);
  sweep(distance, T_HUM, PAD, [0x84, 0x88, 0x90, 0x84]);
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
  sweep(answer, T_HUM, PAD, [0x84, 0x7c, 0x74, 0x68]);
  bass(answer, 0x5c, true);
  drift(answer, LONELY_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x3a, rest: [1, 3] });
  sweep(answer, T_AIR, ARP, [0x80, 0x78, 0x70, 0x68, 0x60, 0x58, 0x50, 0x48]);
  motif(answer, 0, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x60);
  motif(answer, 16, ['A-4', 'E-5', 'D-5', 'A-4'], WALK, METAL, T_METAL, 0x4c);
  motif(answer, 64, ['D-4', 'A-4', 'G-4', 'C-4'], WALK, PIANO, T_PIANO, 0x5c);
  motif(answer, 80, ['D-5', 'A-5', 'G-5', 'D-5'], WALK, METAL, T_METAL, 0x44);
  for (let bar = 0; bar < 6; bar += 1) put(answer, bar * 16, T_KIT, K, KIT, 0x5c - bar * 6);
  ticks(answer, T_KIT, KIT, 0.16, 0.02, 0x30, 4401);

  const nobody = pat('Nobody');
  put(nobody, 0, T_AIR, 'C-4', AIR, 0x48);
  put(nobody, 0, T_HUM, 'D-2', HUM, 0x50);
  chords(nobody, [['D-3', 'A-3', 'E-4']], 32, PAD, T_PAD, 0x40);
  for (let t = 0; t < 3; t++) off(nobody, 56, T_PAD + t);
  put(nobody, 0, T_BASS, 'D-2', BASS, 0x4c);
  off(nobody, 40, T_BASS);
  put(nobody, 0, T_KIT, K, KIT, 0x48);
  motif(nobody, 24, ['A-3', 'E-4', 'D-4', 'G-3'], SLOW, PIANO, T_PIANO, 0x50);
  off(nobody, 92, T_AIR);
  off(nobody, 88, T_HUM);

  for (const p of [room, nobody]) clear(p, T_ARP, T_REED, T_METAL);
  const patterns = [room, walk, machines, distance, answer, nobody];
  human(patterns, [T_PIANO, T_LEFT, T_REED, T_HITS], 17);
  return song(
    "Nobody's Frequency",
    TRACKS,
    [
      instrument('Night Pad', 0.285),
      instrument('Earth Sub', 0.86, {}, { cutoff: 380 }),
      instrument('Felt Piano', 0.9, { pan: -0.08 }),
      instrument('Low Reed', 0.5, { pan: 0.12 }),
      instrument('Bowed Metal', 0.54, { pan: 0.25 }),
      instrument('Clockwork', 0.78, { pan: -0.25 }),
      instrument('Tunnel Kit', 0.6),
      instrument('Scrap Metal', 0.75, { pan: 0.35 }),
      instrument('Arc Drone', 0.36, {}, { cutoff: 260 }),
      instrument('Radio Static', 0.36, { pan: -0.3 }),
    ],
    patterns,
    [0, 1, 2, 3, 4, 5],
    {},
  );
}

// ── Something Moves ────────────────────────────────────────────────────────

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
    put(listen, r, T_KIT, K, KIT, v);
  }
  put(listen, 64, T_HITS, 'G#3', SCRAP, 0x34);
  put(listen, 116, T_HITS, 'D-4', SCRAP, 0x3c);
  ticks(listen, T_KIT, KIT, 0.03, 0.2, 0x38, 333);

  const pulse = (p: Pattern, from: number, to: number, v0: number, v1: number, note = 'D-2') => {
    for (let r = from; r < to; r += 2) {
      const v = v0 + ((v1 - v0) * (r - from)) / (to - from);
      put(p, r, T_BASS, note, BASS, Math.round(v + (r % 8 === 0 ? 12 : r % 4 === 0 ? 0 : -10)), 'K', 5);
    }
  };

  const closer = pat('Closer');
  put(closer, 0, T_HUM, 'D-2', HUM, 0x50);
  chords(closer, [['D-3', 'A-3'], ['D#3', 'A#3'], ['D-3', 'A-3'], ['D#3', 'A#3']], 32, PAD, T_PAD, 0x54);
  pulse(closer, 0, 128, 0x38, 0x64);
  drift(closer, [THREAT_ARP[0], THREAT_ARP[1], THREAT_ARP[2], THREAT_ARP[1]], { every: 1, inst: ARP, track: T_ARP, vol: 0x3c, rest: [1], from: 32 });
  sweep(closer, T_AIR, ARP, [0x40, 0x48, 0x50, 0x58, 0x64, 0x70, 0x7c, 0x88]);
  motif(closer, 16, ['A-2', 'D#3', 'D-3', 'G-2'], WALK, PIANO, T_PIANO, 0x60);
  motif(closer, 80, ['A-2', 'D#3', 'D-3', 'G-2'], WALK, PIANO, T_PIANO, 0x6c);
  motif(closer, 80, ['A-3', 'D#4', 'D-4', 'G-3'], WALK, REED, T_REED, 0x54);
  for (let bar = 0; bar < 8; bar++) {
    put(closer, bar * 16, T_KIT, K, KIT, 0x50 + bar * 3);
    put(closer, bar * 16 + 3, T_KIT, K, KIT, 0x34 + bar * 3);
    if (bar >= 4) put(closer, bar * 16 + 8, T_KIT, TOM_L - 12, KIT, 0x40 + bar * 3);
  }
  [120, 122, 124, 125, 126, 127].forEach((r, i) => put(closer, r, T_KIT, i % 2 ? TOM_M - 12 : TOM_L - 12, KIT, 0x48 + i * 7));
  put(closer, 60, T_HITS, 'G#3', SCRAP, 0x3c);
  put(closer, 124, T_HITS, 'D-3', SCRAP, 0x58);
  ticks(closer, T_KIT, KIT, 0.15, 0.3, 0x38, 808);

  // Double time: every half bar is a bar of 160.
  const fight = (name: string, o: { drums: number; motif: boolean; high?: boolean; fill?: boolean }) => {
    const p = pat(name, 64);
    chords(p, THREAT, 16, PAD, T_PAD, 0x5c);
    for (let h = 0; h < 8; h++) {
      const r = h * 8;
      const steps: [number, string, number][] = [[0, 'D-2', 0x70], [2, 'D-2', 0x50], [3, 'D-3', 0x48], [5, 'D-2', 0x5c], [6, 'D-2', 0x50]];
      for (const [i, n, v] of steps) put(p, r + i, T_BASS, h === 7 && i > 3 ? 'C-2' : n, BASS, v, 'K', 5);
      put(p, r, T_KIT, K, KIT, o.drums);
      put(p, r + 4, T_KIT, SN - 12, KIT, o.drums - 0x10);
      if (h % 2) put(p, r + 3, T_KIT, K, KIT, o.drums - 0x1c);
      else put(p, r + 6, T_KIT, K, KIT, o.drums - 0x20);
    }
    drift(p, THREAT_ARP, { every: 1, inst: ARP, track: T_ARP, vol: 0x44 });
    sweep(p, T_AIR, ARP, [0x80, 0x88, 0x84, 0x90]);
    if (o.motif) {
      motif(p, 0, ['A-3', 'D#4', 'D-4', 'G-3'], RUN, REED, T_REED, 0x70);
      motif(p, 32, ['A-3', 'E-4', 'D-4', 'G-3'], RUN, REED, T_REED, 0x70);
      motif(p, 32, ['A-2', 'E-3', 'D-3', 'G-2'], RUN, PIANO, T_PIANO, 0x64);
    }
    if (o.high) motif(p, 0, ['A-4', 'D#5', 'D-5', 'G-4'], [[0, 12], [12, 20], [32, 14], [46, 14]], METAL, T_METAL, 0x64);
    put(p, 16, T_HITS, 'D-3', SCRAP, 0x54);
    put(p, 44, T_HITS, 'G#3', SCRAP, 0x44);
    if (o.fill) [56, 57, 58, 60, 61, 62, 63].forEach((r, i) => put(p, r, T_KIT, i % 3 ? TOM_L - 12 : TOM_M - 12, KIT, 0x50 + i * 5));
    ticks(p, T_KIT, KIT, 0.6, 0.6, 0x34, 55 + name.length);
    return p;
  };
  const contact = fight('Contact', { drums: 0x6c, motif: false });
  const contact2 = fight('Contact II', { drums: 0x70, motif: true });
  const contact3 = fight('Contact III', { drums: 0x74, motif: true, high: true, fill: true });
  put(contact, 0, T_HITS, CYM - 12, KIT, 0x40);

  // Behind cover: nearly everything stops, and the motif is itself for a moment.
  const cover = pat('Cover', 64);
  put(cover, 0, T_HUM, 'D-2', HUM, 0x64);
  chords(cover, [['D-3', 'A-3', 'E-4'], ['D#3', 'A#3', 'G-4']], 32, PAD, T_PAD, 0x48);
  motif(cover, 4, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x60);
  for (let r = 0; r < 64; r += 16) {
    put(cover, r, T_KIT, K, KIT, 0x54);
    put(cover, r + 3, T_KIT, K, KIT, 0x38);
  }
  pulse(cover, 32, 64, 0x30, 0x68);
  drift(cover, [THREAT_ARP[0], THREAT_ARP[1]], { every: 1, inst: ARP, track: T_ARP, vol: 0x3c, from: 32 });
  sweep(cover, T_AIR, ARP, [0x40, 0x40, 0x58, 0x74]);
  [58, 60, 61, 62, 63].forEach((r, i) => put(cover, r, T_KIT, TOM_L - 12, KIT, 0x44 + i * 8));
  ticks(cover, T_KIT, KIT, 0.08, 0.3, 0x34, 77);

  const gone = pat('Gone');
  put(gone, 0, T_HUM, 'D-2', HUM, 0x60);
  put(gone, 0, T_AIR, 'C-4', AIR, 0x48);
  put(gone, 0, T_KIT, K, KIT, 0x70);
  put(gone, 0, T_HITS, 'D-3', SCRAP, 0x5c);
  chords(gone, [['D-3', 'A-3', 'D-4'], ['D#3', 'A#3', 'D-4'], ['D-3', 'A-3', 'E-4']], 32, PAD, T_PAD, 0x48);
  sweep(gone, T_BASS, PAD, [0x78, 0x70, 0x68, 0x60]);
  motif(gone, 20, ['A-4', 'D#5', 'D-5', 'G-4'], WALK, METAL, T_METAL, 0x44);
  motif(gone, 68, ['A-3', 'E-4', 'D-4', 'G-3'], WALK, PIANO, T_PIANO, 0x54);
  put(gone, 32, T_KIT, K, KIT, 0x48);
  put(gone, 35, T_KIT, K, KIT, 0x30);
  for (let t = 0; t < 3; t++) off(gone, 104, T_PAD + t);
  off(gone, 96, T_HUM);
  off(gone, 88, T_AIR);
  ticks(gone, T_KIT, KIT, 0.16, 0, 0x30, 1207);

  for (const p of [listen, cover, gone]) clear(p, T_ARP, T_REED, T_METAL, T_BASS);
  const patterns = [listen, closer, contact, contact2, cover, contact3, gone];
  human(patterns, [T_PIANO, T_HITS], 23);
  return song(
    'Something Moves',
    TRACKS,
    [
      instrument('Night Pad', 0.285),
      instrument('Raider Pulse', 0.88, { delaySend: 0, reverbSend: 0 }, { cutoff: 300, filterEnv: 0.5, resonance: 0.3 }),
      instrument('Felt Piano', 0.9, { pan: -0.08 }),
      instrument('Low Reed', 0.43, { pan: 0.1 }, { cutoff: 640, drive: 0.55 }),
      instrument('Bowed Metal', 0.5, { pan: 0.25 }, { xmod: 0.42 }),
      instrument('Clockwork', 0.72, { pan: -0.25 }),
      instrument('Tunnel Kit', 0.66),
      instrument('Scrap Metal', 0.78, { pan: 0.35 }),
      instrument('Arc Drone', 0.42, {}, { cutoff: 240 }),
      instrument('Radio Static', 0.34, { pan: -0.3 }),
    ],
    patterns,
    [0, 1, 2, 3, 4, 3, 5, 6],
    { reverbDecay: 4.8, delayFeedback: 0.34 },
  );
}

// ── Leave a Light On ───────────────────────────────────────────────────────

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
  put(window, 0, T_KIT, K, KIT, 0x44);
  put(window, 64, T_KIT, K, KIT, 0x44);

  const drums = (p: Pattern, vol: number, busy: boolean) => {
    for (let bar = 0; bar < 8; bar++) {
      const r = bar * 16;
      put(p, r, T_KIT, K, KIT, vol);
      put(p, r + 8, T_KIT, SN - 12, KIT, vol - 0x18);
      if (busy || bar % 2) put(p, r + 10, T_KIT, K, KIT, vol - 0x18);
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
  put(left, 0, T_KIT, K, KIT, 0x58);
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
  clear(left, T_ARP, T_REED, T_METAL);
  const patterns = [table, window, home, lit, lit2, left];
  human(patterns, [T_PIANO, T_LEFT, T_REED], 41);
  return song(
    'Leave a Light On',
    names,
    [
      instrument('Night Pad', 0.285, {}, { cutoff: 950 }),
      instrument('Earth Sub', 0.84, {}, { cutoff: 400 }),
      instrument('Felt Piano', 0.9, { pan: -0.08 }),
      instrument('Low Reed', 0.48, { pan: 0.12 }),
      instrument('Bowed Metal', 0.54, { pan: 0.2 }, { xmod: 0.22 }),
      instrument('Clockwork', 0.72, { pan: -0.25 }),
      instrument('Tunnel Kit', 0.6),
      instrument('Scrap Metal', 0.66, { pan: 0.35 }),
      instrument('Arc Drone', 0.3, {}, { cutoff: 260 }),
      instrument('Radio Static', 0.32, { pan: -0.3 }),
      instrument('Rust Reed', 0.44, { pan: 0.15 }),
    ],
    patterns,
    [0, 1, 2, 3, 4, 5],
    { delayFeedback: 0.44, reverbDamp: 0.52 },
  );
}
