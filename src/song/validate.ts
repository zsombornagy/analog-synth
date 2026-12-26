// Checks and repairs a song from storage, a file or a link, so the app never trips over bad data.

import { cleanKnobs } from './knobs';
import { cleanShelf, machineOf } from './machines';
import { METERS } from './meter';
import { normalisePatch } from './params';
import { tuningKind, type Tuning } from './tuning';
import {
  EFFECT_KEYS,
  EMPTY,
  MAX_INSTRUMENTS,
  MAX_PATTERNS,
  MAX_ROWS,
  MAX_SLOTS,
  MAX_TRACKS,
  MIN_BPM,
  defaultFx,
  emptyCell,
  emptyPattern,
  type Cell,
  type GlobalFx,
  type Instrument,
  type Pattern,
  type Recipe,
  type Song,
  type Track,
} from './types';

const MAX_LABEL = 12;
/** Each one is gone through again, so a made-up number in a file must not keep the page busy. */
const MAX_ROLLS = 9999;

/** `v` if it is a number, kept between lo and hi, and otherwise `def`. */
const num = (v: unknown, lo: number, hi: number, def: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : def;

const whole = (v: unknown, lo: number, hi: number, def: number) => Math.round(num(v, lo, hi, def));

const text = (v: unknown, length: number, def: string) => (typeof v === 'string' ? v.slice(0, length) : def);

export function validateSong(data: unknown): Song {
  if (!data || typeof data !== 'object') throw new Error('Not a song file');
  const d = data as Partial<Song>;
  if (!Array.isArray(d.patterns) || !Array.isArray(d.instruments)) throw new Error('Not a song file');
  // A song has at least one of everything.
  const instruments = d.instruments.slice(0, MAX_INSTRUMENTS).map(cleanInstrument);
  if (instruments.length === 0) instruments.push(cleanInstrument({}, 0));
  const trackCount = Math.max(1, Math.min(MAX_TRACKS, Array.isArray(d.tracks) ? d.tracks.length : 8));
  const patterns = d.patterns.slice(0, MAX_PATTERNS).map((p) => cleanPattern(p, trackCount, instruments.length));
  if (patterns.length === 0) patterns.push(emptyPattern(trackCount));
  const order = (Array.isArray(d.order) ? d.order : []).slice(0, MAX_SLOTS).map((p) => whole(p, 0, patterns.length - 1, 0));
  const recipe = cleanRecipe(d.recipe);
  // What is the usual is left out.
  const meter = METERS.slice(1).find(({ id }) => id === d.meter)?.id;
  const tuning = cleanTuning(d.tuning);
  return {
    version: 1,
    title: text(d.title, 60, 'Untitled'),
    bpm: whole(d.bpm, MIN_BPM, 255, 100),
    lpb: whole(d.lpb, 1, 16, 4),
    tpr: whole(d.tpr, 1, 16, 6),
    ...(meter && { meter }),
    ...(tuning && { tuning }),
    tracks: Array.from({ length: trackCount }, (_, i) => cleanTrack(d.tracks?.[i], i)),
    instruments,
    patterns,
    order: order.length ? order : [0],
    fx: cleanFx(d.fx),
    ...(recipe && { recipe }),
  };
}

function cleanInstrument(i: Partial<Instrument> | undefined, index: number): Instrument {
  const kind = i?.kind === 'drums' ? 'drums' : 'synth';
  const patch = normalisePatch(kind, i?.patch);
  const shelf = cleanShelf(i?.shelf, machineOf({ kind, patch }));
  const knobs = cleanKnobs(i?.knobs);
  return {
    name: text(i?.name, 40, `Instrument ${index + 1}`),
    kind,
    patch,
    volume: num(i?.volume, 0, 1, 0.6),
    pan: num(i?.pan, -1, 1, 0),
    delaySend: num(i?.delaySend, 0, 1, 0),
    reverbSend: num(i?.reverbSend, 0, 1, 0.2),
    ...(i?.mute && { mute: true }),
    ...(i?.solo && { solo: true }),
    ...(typeof i?.role === 'string' && i.role && { role: i.role.slice(0, MAX_LABEL) }),
    ...(knobs && { knobs }),
    ...(shelf && { shelf }),
  };
}

const cleanTrack = (t: Partial<Track> | undefined, index: number): Track => ({ name: text(t?.name, 24, `Track ${index + 1}`), mute: !!t?.mute, solo: !!t?.solo });

function cleanPattern(p: Partial<Pattern> | undefined, tracks: number, instruments: number): Pattern {
  const rows = whole(p?.rows, 1, MAX_ROWS, 64);
  return {
    name: text(p?.name, 24, ''),
    rows,
    cells: Array.from({ length: rows }, (_, r) => Array.from({ length: tracks }, (_, t) => cleanCell(p?.cells?.[r]?.[t], instruments))),
    ...(Number.isSafeInteger(p?.section) && { section: p!.section }),
  };
}

function cleanCell(c: Partial<Cell> | undefined, instruments: number): Cell {
  if (!c || typeof c !== 'object') return emptyCell();
  // From -2: NOTE_OFF, EMPTY, and then the notes.
  const note = num(c.note, -2, 127, EMPTY) | 0;
  const inst = num(c.inst, -1, MAX_INSTRUMENTS - 1, EMPTY) | 0;
  return {
    note,
    inst: inst < instruments ? inst : EMPTY,
    vol: num(c.vol, -1, 127, EMPTY) | 0,
    fx: typeof c.fx === 'string' && EFFECT_KEYS.has(c.fx) ? c.fx : '',
    param: num(c.param, 0, 255, 0) | 0,
  };
}

/** What each effect may be, if not from 0 to 1. */
const FX_RANGES: Partial<Record<keyof GlobalFx, [number, number]>> = { delayTime: [0.25, 4], reverbDecay: [0, 20] };

function cleanFx(data: unknown): GlobalFx {
  const given = (data ?? {}) as Partial<GlobalFx>;
  const fx = defaultFx();
  for (const id of Object.keys(fx) as (keyof GlobalFx)[]) {
    const [lo, hi] = FX_RANGES[id] ?? [0, 1];
    fx[id] = num(given[id], lo, hi, fx[id]);
  }
  return fx;
}

function cleanTuning(data: unknown): Tuning | null {
  if (!data || typeof data !== 'object') return null;
  const { id, key } = data as Partial<Tuning>;
  const kind = tuningKind({ id: String(id), key: 0 });
  return kind ? { id: kind.id, key: whole(key, 0, 11, 0) } : null;
}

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
