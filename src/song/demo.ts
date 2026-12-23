import { parseNote } from './notes';
import { findPreset } from './presets';
import { instrumentFromPreset } from './song';
import { NOTE_OFF, defaultFx, emptyCell, emptyPattern, type Pattern, type Song } from './types';

// "First Light": the song the app opens with. Eight tracks of D minor, built here in
// code. Each pattern is four bars of sixteen rows.

const PAD = 0;
const BASS = 1;
const ARP = 2;
const BRASS = 3;
const DRUMS = 4;
const BELLS = 5;
const DRONE = 6;

const T_PAD = 0; // tracks 0..2
const T_BASS = 3;
const T_ARP = 4;
const T_LEAD = 5;
const T_KICK = 6;
const T_HAT = 7;
const T_BELL = 8;
const T_DRONE = 9;

const TRACKS = 10;

const K = parseNote('C-4'); // kick
const SN = parseNote('D-4');
const CLAP = parseNote('D#4');
const HAT = parseNote('E-4');
const TOM_L = parseNote('F-4');
const OHAT = parseNote('F#4');
const TOM_M = parseNote('G-4');
const SHAKER = parseNote('G#4');
const TOM_H = parseNote('A-4');
const CYM = parseNote('B-4');

/** The four chords: pad voicing, bass root and arpeggio tones. */
const CHORDS = [
  { pad: ['F-3', 'A-3', 'E-4'], bass: 'D-2', arp: ['D-4', 'F-4', 'A-4', 'E-5'] }, // Dm9
  { pad: ['F-3', 'A-3', 'D-4'], bass: 'A#1', arp: ['A#3', 'D-4', 'F-4', 'A-4'] }, // Bbmaj7
  { pad: ['G-3', 'A-3', 'C-4'], bass: 'F-2', arp: ['C-4', 'F-4', 'A-4', 'G-5'] }, // Fadd9
  { pad: ['G-3', 'C-4', 'D-4'], bass: 'C-2', arp: ['C-4', 'G-4', 'D-5', 'E-5'] }, // Csus2
];

const ARP_STEPS = [0, 2, 1, 3, 2, 1, 3, 2, 0, 2, 1, 3, 2, 3, 1, 2];

function put(p: Pattern, row: number, track: number, note: string | number | null, inst = -1, vol = -1, fx = '', param = 0) {
  const c = p.cells[row][track];
  if (note !== null) c.note = typeof note === 'number' ? note : parseNote(note);
  if (inst >= 0) c.inst = inst;
  if (vol >= 0) c.vol = vol;
  if (fx) {
    c.fx = fx;
    c.param = param;
  }
}

const off = (p: Pattern, row: number, track: number) => {
  p.cells[row][track].note = NOTE_OFF;
};

function pads(p: Pattern, vol = 0x58) {
  CHORDS.forEach((ch, bar) => ch.pad.forEach((n, v) => put(p, bar * 16, T_PAD + v, n, PAD, vol)));
}

function arp(p: Pattern, soft = 0, cutoffs?: number[]) {
  CHORDS.forEach((ch, bar) => {
    ARP_STEPS.forEach((s, i) => {
      const row = bar * 16 + i;
      const vol = (i % 4 === 0 ? 0x6c : i % 2 === 0 ? 0x54 : 0x46) - soft;
      put(p, row, T_ARP, ch.arp[s], ARP, Math.max(0x10, vol));
    });
    if (cutoffs) {
      const c = p.cells[bar * 16][T_ARP];
      c.fx = 'C';
      c.param = cutoffs[bar];
    }
  });
}

function bassWhole(p: Pattern, vol = 0x60) {
  CHORDS.forEach((ch, bar) => {
    put(p, bar * 16, T_BASS, ch.bass, BASS, vol);
    off(p, bar * 16 + 14, T_BASS);
  });
}

function bassDrive(p: Pattern) {
  CHORDS.forEach((ch, bar) => {
    const r = bar * 16;
    const root = parseNote(ch.bass);
    put(p, r, T_BASS, root, BASS, 0x74);
    off(p, r + 5, T_BASS);
    put(p, r + 6, T_BASS, root + 12, BASS, 0x50);
    put(p, r + 8, T_BASS, root, BASS, 0x68);
    off(p, r + 11, T_BASS);
    put(p, r + 12, T_BASS, root, BASS, 0x58);
    put(p, r + 14, T_BASS, root + 12, BASS, 0x5c, 'G', 2);
  });
}

function drumsHalf(p: Pattern) {
  for (let bar = 0; bar < 4; bar++) {
    const r = bar * 16;
    put(p, r, T_KICK, K, DRUMS, 0x7f);
    put(p, r + 10, T_KICK, K, DRUMS, 0x60);
    put(p, r + 8, T_KICK, SN, DRUMS, 0x70);
    for (let i = 0; i < 16; i += 2) put(p, r + i, T_HAT, HAT, DRUMS, i % 4 === 0 ? 0x50 : 0x34);
  }
}

function drumsFull(p: Pattern, fill: boolean) {
  for (let bar = 0; bar < 4; bar++) {
    const r = bar * 16;
    put(p, r, T_KICK, K, DRUMS, 0x7f);
    put(p, r + 4, T_KICK, SN, DRUMS, 0x6c);
    put(p, r + 6, T_KICK, K, DRUMS, 0x58);
    put(p, r + 10, T_KICK, K, DRUMS, 0x70);
    put(p, r + 12, T_KICK, CLAP, DRUMS, 0x74);
    for (let i = 0; i < 16; i++) {
      if (i === 14) put(p, r + i, T_HAT, OHAT, DRUMS, 0x48);
      else put(p, r + i, T_HAT, HAT, DRUMS, i % 4 === 0 ? 0x5a : i % 2 === 0 ? 0x40 : 0x2a);
    }
  }
  if (fill) {
    // A tom run across the last bar's second half.
    const toms = [TOM_H, TOM_H, TOM_M, TOM_M, TOM_L, TOM_M, TOM_L, TOM_L];
    for (let i = 0; i < 8; i++) {
      put(p, 56 + i, T_KICK, toms[i], DRUMS, 0x50 + i * 4);
      p.cells[56 + i][T_HAT] = emptyCell();
    }
    put(p, 60, T_HAT, SN, DRUMS, 0x60, 'R', 3);
  }
}

type Phrase = [row: number, note: string, len: number, fx?: string, param?: number][];

function melody(p: Pattern, phrase: Phrase, inst: number, track: number, vol = 0x70) {
  for (const [row, note, len, fx, param] of phrase) {
    put(p, row, track, note, inst, vol, fx ?? '', param ?? 0);
    const end = row + len;
    const next = phrase.find((x) => x[0] > row);
    if (end < 64 && (!next || next[0] > end)) off(p, end, track);
  }
}

const LEAD_A: Phrase = [
  [0, 'A-4', 8],
  [8, 'C-5', 4],
  [12, 'D-5', 4],
  [16, 'F-5', 10],
  [26, 'E-5', 2],
  [28, 'D-5', 4],
  [32, 'C-5', 8],
  [40, 'A-4', 4],
  [44, 'C-5', 4],
  [48, 'G-4', 12],
  [60, 'E-4', 4],
];

const LEAD_B: Phrase = [
  [0, 'D-5', 6],
  [6, 'E-5', 2, 'G', 2],
  [8, 'F-5', 8],
  [16, 'G-5', 4],
  [20, 'F-5', 4],
  [24, 'D-5', 8],
  [32, 'A-5', 12, 'G', 3],
  [44, 'G-5', 2],
  [46, 'F-5', 2],
  [48, 'E-5', 8],
  [56, 'D-5', 4],
  [60, 'C-5', 4],
];

const OUTRO_LEAD: Phrase = [
  [0, 'D-5', 24],
  [24, 'C-5', 8, 'G', 4],
  [32, 'A-4', 16],
  [48, 'D-5', 12],
];

const BELLS_A: Phrase = [
  [0, 'A-5', 12],
  [20, 'F-5', 10],
  [36, 'E-5', 10],
  [52, 'G-5', 10],
];

const BELLS_B: Phrase = [
  [4, 'E-6', 8],
  [12, 'D-6', 8],
  [24, 'A-5', 8],
  [40, 'C-6', 8],
  [48, 'G-5', 8],
  [56, 'D-6', 8],
];

export function demoSong(): Song {
  const pat = (name: string) => emptyPattern(TRACKS, 64, name);

  const dawn = pat('Dawn');
  put(dawn, 0, T_DRONE, 'D-3', DRONE, 0x60);
  pads(dawn, 0x48);
  melody(dawn, BELLS_A, BELLS, T_BELL, 0x50);

  const waking = pat('Waking');
  pads(waking);
  bassWhole(waking);
  arp(waking, 0x18, [0x48, 0x58, 0x68, 0x78]);
  for (let r = 0; r < 64; r += 2) put(waking, r, T_HAT, SHAKER, DRUMS, r % 4 === 0 ? 0x40 : 0x28);
  put(waking, 0, T_KICK, CYM, DRUMS, 0x30);

  const signal = pat('Signal');
  pads(signal);
  bassDrive(signal);
  arp(signal, 0, [0x80, 0x80, 0x88, 0x90]);
  drumsHalf(signal);
  melody(signal, BELLS_B, BELLS, T_BELL, 0x3c);

  const raid = pat('Raid');
  pads(raid, 0x50);
  bassDrive(raid);
  arp(raid, 0x08, [0x80, 0x80, 0x80, 0x80]);
  drumsFull(raid, false);
  put(raid, 0, T_HAT, CYM, DRUMS, 0x58);
  melody(raid, LEAD_A, BRASS, T_LEAD, 0x74);

  const raid2 = pat('Raid II');
  pads(raid2, 0x50);
  bassDrive(raid2);
  arp(raid2, 0x08, [0x80, 0x88, 0x90, 0x98]);
  drumsFull(raid2, true);
  melody(raid2, LEAD_B, BRASS, T_LEAD, 0x7a);
  melody(raid2, BELLS_A, BELLS, T_BELL, 0x34);

  const outro = pat('Afterglow');
  pads(outro, 0x4c);
  bassWhole(outro, 0x50);
  arp(outro, 0x20, [0x70, 0x60, 0x50, 0x40]);
  put(outro, 0, T_KICK, K, DRUMS, 0x70);
  put(outro, 0, T_HAT, CYM, DRUMS, 0x50);
  put(outro, 0, T_DRONE, 'D-3', DRONE, 0x58);
  melody(outro, BELLS_B, BELLS, T_BELL, 0x48);
  // A last, quiet reprise of the brass over soft half-time drums.
  melody(outro, OUTRO_LEAD, BRASS, T_LEAD, 0x5c);
  for (let bar = 0; bar < 3; bar++) {
    const r = bar * 16;
    if (bar > 0) put(outro, r, T_KICK, K, DRUMS, 0x68);
    put(outro, r + 8, T_KICK, SN, DRUMS, 0x50);
    for (let i = 4; i < 16; i += 4) put(outro, r + i, T_HAT, SHAKER, DRUMS, 0x30);
  }
  // Let everything ring out over the last bar.
  for (let t = 0; t < 3; t++) put(outro, 48, T_PAD + t, ['F-3', 'A-3', 'D-4'][t], PAD, 0x4c);
  put(outro, 48, T_BASS, 'D-2', BASS, 0x48);
  for (let t = 0; t < TRACKS; t++) if (t !== T_BELL) off(outro, 60, t);
  for (let r = 48; r < 64; r++) {
    outro.cells[r][T_ARP] = emptyCell();
  }
  off(outro, 48, T_ARP);

  const instruments = [
    instrumentFromPreset(findPreset('Haven Pad')),
    instrumentFromPreset(findPreset('Bedrock Bass')),
    instrumentFromPreset(findPreset('Horizon Arp')),
    instrumentFromPreset(findPreset('Rain City Brass')),
    instrumentFromPreset(findPreset('Deep Machine')),
    instrumentFromPreset(findPreset('Glass Cathedral')),
    instrumentFromPreset(findPreset('Arc Drone')),
  ];
  // The demo's own mix, balanced by measuring each instrument alone.
  const volumes = [0.38, 0.92, 0.83, 0.68, 0.59, 0.8, 0.36];
  volumes.forEach((v, i) => (instruments[i].volume = v));
  // The brass sits inside the mix rather than on top of it: quieter, darker, chorused.
  Object.assign(instruments[BRASS].patch, { cutoff: 650, filterEnv: 0.45, chorus: 2, chorusMix: 0.5 });
  instruments[BRASS].volume = 0.51;
  instruments[ARP].pan = -0.15;
  instruments[BELLS].pan = 0.25;

  const names = ['Pad 1', 'Pad 2', 'Pad 3', 'Bass', 'Arp', 'Lead', 'Drums', 'Hats', 'Bells', 'Drone'];
  return {
    version: 1,
    title: 'First Light',
    bpm: 88,
    lpb: 4,
    tpr: 6,
    tracks: names.map((name) => ({ name, mute: false, solo: false })),
    instruments,
    patterns: [dawn, waking, signal, raid, raid2, outro],
    order: [0, 1, 2, 3, 4, 3, 4, 5],
    fx: { ...defaultFx(), delayTime: 0.75, delayFeedback: 0.42, reverbDecay: 5.5, reverbSize: 0.8 },
  };
}
