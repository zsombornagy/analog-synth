import { cleanShelf, machineOf } from './machines';
import { defaultPatch, normalisePatch } from './params';
import {
  EFFECT_KEYS,
  EMPTY,
  MAX_INSTRUMENTS,
  MAX_PATTERNS,
  MAX_ROWS,
  MAX_SLOTS,
  MAX_TRACKS,
  MIN_BPM,
  NOTE_OFF,
  defaultFx,
  emptyCell,
  emptyPattern,
  type Cell,
  type Instrument,
  type Pattern,
  type Recipe,
  type Song,
} from './types';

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

const MAX_LABEL = 12;
/** Each one is gone through again, so a made-up number in a file must not keep the page busy. */
const MAX_ROLLS = 9999;

function cleanRecipe(data: unknown): Recipe | null {
  if (!data || typeof data !== 'object') return null;
  const { version, seed, rolls } = data as Partial<Recipe>;
  if (!Number.isSafeInteger(version) || !Number.isSafeInteger(seed)) return null;
  const counts = Object.entries(rolls && typeof rolls === 'object' ? rolls : {})
    .filter(([part, n]) => part.length <= MAX_LABEL && Number.isSafeInteger(n) && n > 0)
    .slice(0, 16)
    .map(([part, n]) => [part, Math.min(n, MAX_ROLLS)]);
  return { version: version!, seed: seed!, rolls: Object.fromEntries(counts) };
}

/** Checks and repairs a song loaded from storage or a file, so the app never trips over bad data. */
export function validateSong(data: unknown): Song {
  if (!data || typeof data !== 'object') throw new Error('Not a song file');
  const d = data as Partial<Song>;
  if (!Array.isArray(d.patterns) || !Array.isArray(d.instruments)) throw new Error('Not a song file');
  const instruments: Instrument[] = d.instruments.slice(0, MAX_INSTRUMENTS).map((i, k) => {
    const kind = i?.kind === 'drums' ? 'drums' : 'synth';
    const patch = normalisePatch(kind, i?.patch);
    const shelf = cleanShelf(i?.shelf, machineOf({ kind, patch }));
    return {
      name: typeof i?.name === 'string' ? i.name.slice(0, 40) : `Instrument ${k + 1}`,
      kind,
      patch,
      volume: num(i?.volume, 0, 1, 0.6),
      pan: num(i?.pan, -1, 1, 0),
      delaySend: num(i?.delaySend, 0, 1, 0),
      reverbSend: num(i?.reverbSend, 0, 1, 0.2),
      ...(i?.mute && { mute: true }),
      ...(i?.solo && { solo: true }),
      ...(typeof i?.role === 'string' && i.role && { role: i.role.slice(0, MAX_LABEL) }),
      ...(shelf && { shelf }),
    };
  });
  if (instruments.length === 0) instruments.push({ name: 'Instrument 1', kind: 'synth', patch: defaultPatch('synth'), volume: 0.6, pan: 0, delaySend: 0, reverbSend: 0.2 });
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
      ...(Number.isSafeInteger(p?.section) && { section: p.section }),
    };
  });
  if (patterns.length === 0) patterns.push(emptyPattern(trackCount));
  const order = (Array.isArray(d.order) ? d.order : [0])
    .map((o) => Math.round(num(o, 0, patterns.length - 1, 0)))
    .slice(0, MAX_SLOTS);
  const fxIn = (d.fx ?? {}) as Partial<Song['fx']>;
  const def = defaultFx();
  const fx = { ...def };
  for (const k of Object.keys(def) as (keyof typeof def)[]) fx[k] = num(fxIn[k], k === 'delayTime' ? 0.25 : 0, k === 'reverbDecay' ? 20 : k === 'delayTime' ? 4 : 1, def[k]);
  const recipe = cleanRecipe(d.recipe);
  return {
    version: 1,
    title: typeof d.title === 'string' ? d.title.slice(0, 60) : 'Untitled',
    bpm: Math.round(num(d.bpm, MIN_BPM, 255, 100)),
    lpb: Math.round(num(d.lpb, 1, 16, 4)),
    tpr: Math.round(num(d.tpr, 1, 16, 6)),
    tracks,
    instruments,
    patterns,
    order: order.length ? order : [0],
    fx,
    ...(recipe && { recipe }),
  };
}

/** Not muted, and soloed if any of them is. */
function isHeard(all: { mute?: boolean; solo?: boolean }[], index: number): boolean {
  const one = all[index];
  return !!one && !one.mute && (!!one.solo || !all.some((x) => x.solo));
}

/** Whether a track's notes are played. */
export const isAudible = (song: Song, track: number) => isHeard(song.tracks, track);

/** Whether the mixer lets an instrument through. */
export const isInstrumentAudible = (song: Song, instrument: number) => isHeard(song.instruments, instrument);

/** Whether a cell changes the tempo. Its parameter is the new one. */
export const setsTempo = (c: Cell) => c.fx === 'F' && c.param >= MIN_BPM;

/** Length of the song in seconds, playing the order list once and following its tempo changes. */
export function songSeconds(song: Song): number {
  const heard = song.tracks.map((_, t) => isAudible(song, t));
  let { bpm } = song;
  let seconds = 0;
  for (const p of song.order) for (const row of song.patterns[p]?.cells ?? []) {
    row.forEach((c, t) => {
      if (heard[t] && setsTempo(c)) bpm = c.param;
    });
    seconds += 60 / (bpm * song.lpb);
  }
  return seconds;
}
