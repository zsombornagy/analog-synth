import { normalisePatch } from './params';
import { findPreset, type Preset } from './presets';
import {
  EFFECT_KEYS,
  EMPTY,
  MAX_INSTRUMENTS,
  MAX_PATTERNS,
  MAX_ROWS,
  MAX_TRACKS,
  NOTE_OFF,
  defaultFx,
  emptyCell,
  emptyPattern,
  type Cell,
  type Instrument,
  type Pattern,
  type Song,
} from './types';

export function instrumentFromPreset(preset: Preset, name = preset.name): Instrument {
  return {
    name,
    kind: preset.kind,
    patch: { ...preset.patch },
    volume: preset.mix?.volume ?? 0.6,
    pan: 0,
    delaySend: preset.mix?.delaySend ?? 0,
    reverbSend: preset.mix?.reverbSend ?? 0.2,
  };
}

export function newSong(): Song {
  const tracks = 8;
  return {
    version: 1,
    title: 'Untitled',
    bpm: 100,
    lpb: 4,
    tpr: 6,
    tracks: Array.from({ length: tracks }, (_, i) => ({ name: `Track ${i + 1}`, mute: false, solo: false })),
    instruments: [
      instrumentFromPreset(findPreset('Haven Pad')),
      instrumentFromPreset(findPreset('Bedrock Bass')),
      instrumentFromPreset(findPreset('Horizon Arp')),
      instrumentFromPreset(findPreset('Rhythm 78')),
    ],
    patterns: [emptyPattern(tracks, 64)],
    order: [0],
    fx: defaultFx(),
  };
}

export const cloneSong = (s: Song): Song => structuredClone(s);

const num = (v: unknown, lo: number, hi: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;

function cleanCell(c: unknown, instruments: number): Cell {
  const out = emptyCell();
  if (!c || typeof c !== 'object') return out;
  const x = c as Partial<Cell>;
  const note = num(x.note, -2, 127, EMPTY) | 0;
  out.note = note === NOTE_OFF || note === EMPTY || note >= 0 ? note : EMPTY;
  const inst = num(x.inst, -1, MAX_INSTRUMENTS - 1, EMPTY) | 0;
  out.inst = inst < instruments ? inst : EMPTY;
  out.vol = num(x.vol, -1, 127, EMPTY) | 0;
  out.fx = typeof x.fx === 'string' && EFFECT_KEYS.has(x.fx) ? x.fx : '';
  out.param = num(x.param, 0, 255, 0) | 0;
  return out;
}

/** Checks and repairs a song loaded from storage or a file, so the app never trips over bad data. */
export function validateSong(data: unknown): Song {
  if (!data || typeof data !== 'object') throw new Error('Not a song file');
  const d = data as Partial<Song>;
  if (!Array.isArray(d.patterns) || !Array.isArray(d.instruments)) throw new Error('Not a song file');
  const instruments: Instrument[] = d.instruments.slice(0, MAX_INSTRUMENTS).map((i, k) => {
    const kind = i?.kind === 'drums' ? 'drums' : 'synth';
    return {
      name: typeof i?.name === 'string' ? i.name.slice(0, 40) : `Instrument ${k + 1}`,
      kind,
      patch: normalisePatch(kind, i?.patch),
      volume: num(i?.volume, 0, 1, 0.6),
      pan: num(i?.pan, -1, 1, 0),
      delaySend: num(i?.delaySend, 0, 1, 0),
      reverbSend: num(i?.reverbSend, 0, 1, 0.2),
    };
  });
  if (instruments.length === 0) instruments.push(instrumentFromPreset(findPreset('Haven Pad')));
  const trackCount = Math.max(1, Math.min(MAX_TRACKS, Array.isArray(d.tracks) ? d.tracks.length : 8));
  const tracks = Array.from({ length: trackCount }, (_, i) => {
    const t = d.tracks?.[i];
    return {
      name: typeof t?.name === 'string' ? t.name.slice(0, 24) : `Track ${i + 1}`,
      mute: !!t?.mute,
      solo: !!t?.solo,
    };
  });
  const patterns: Pattern[] = d.patterns.slice(0, MAX_PATTERNS).map((p) => {
    const rows = Math.round(num(p?.rows, 1, MAX_ROWS, 64));
    return {
      name: typeof p?.name === 'string' ? p.name.slice(0, 24) : '',
      rows,
      cells: Array.from({ length: rows }, (_, r) =>
        Array.from({ length: trackCount }, (_, t) => cleanCell(p?.cells?.[r]?.[t], instruments.length)),
      ),
    };
  });
  if (patterns.length === 0) patterns.push(emptyPattern(trackCount));
  const order = (Array.isArray(d.order) ? d.order : [0])
    .map((o) => Math.round(num(o, 0, patterns.length - 1, 0)))
    .slice(0, 256);
  const fxIn = (d.fx ?? {}) as Partial<Song['fx']>;
  const def = defaultFx();
  const fx = { ...def };
  for (const k of Object.keys(def) as (keyof typeof def)[]) fx[k] = num(fxIn[k], 0, k === 'reverbDecay' ? 20 : k === 'delayTime' ? 4 : 1, def[k]);
  return {
    version: 1,
    title: typeof d.title === 'string' ? d.title.slice(0, 60) : 'Untitled',
    bpm: Math.round(num(d.bpm, 32, 255, 100)),
    lpb: Math.round(num(d.lpb, 1, 16, 4)),
    tpr: Math.round(num(d.tpr, 1, 16, 6)),
    tracks,
    instruments,
    patterns,
    order: order.length ? order : [0],
    fx,
  };
}

/** Length of the song in seconds, playing the order list once (tempo changes ignored). */
export function songSeconds(song: Song): number {
  const rows = song.order.reduce((a, p) => a + (song.patterns[p]?.rows ?? 0), 0);
  return (rows * 60) / (song.bpm * song.lpb);
}
