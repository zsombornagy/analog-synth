import type { Region } from './edit';
import { knobFor } from './knobs';
import { machineOf } from './machines';
import { DELAY_BEATS, FX_PARAMS, FX_SECTIONS, STRIP_PARAMS, type StripParam } from './mix-params';
import { meterOf } from './meter';
import { hex2, keyName, noteName } from './notes';
import { movedSlot } from './order';
import { SPECS, sectionWith, specIn } from './panels';
import { formatValue, labelOf, type ParamSpec } from './param-spec';
import { tuningKind } from './tuning';
import { EMPTY, KNOB_COMMANDS, type Cell, type GlobalFx, type Instrument, type Pattern, type Song } from './types';

export type Page = 'tracker' | 'synth' | 'mixer';

/** What a change did to a song, for telling someone about it, and where it can be seen. */
export interface Change {
  text: string;
  /** The pages that show it. None if it shows everywhere, or in too many places to go to. */
  pages: Page[];
  pattern?: number;
  /** The cells that changed, in that pattern. */
  region?: Region;
  instrument?: number;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The first place where two lists differ: where an item was put in or taken out. */
const firstDifference = (a: unknown[], b: unknown[]) => {
  const i = a.findIndex((item, at) => !same(item, b[at]));
  return i < 0 ? a.length : i;
};

const patternName = (song: Song, i: number) => song.patterns[i].name || `pattern ${hex2(i)}`;
const trackName = (song: Song, i: number) => song.tracks[i].name || `track ${i + 1}`;

/** Finds out what was changed between two states of a song. */
export function compareSongs(before: Song, after: Song): Change {
  return structure(before, after) ?? contents(before, after);
}

/** Something was added or deleted. That moves other things too, which need no mention. */
function structure(before: Song, after: Song): Change | null {
  const added = (n: number) => (n > 0 ? 'added' : 'deleted');
  const instruments = after.instruments.length - before.instruments.length;
  if (instruments) {
    const [less, more] = instruments > 0 ? [before, after] : [after, before];
    return { text: `instrument ${more.instruments[firstDifference(less.instruments, more.instruments)].name} ${added(instruments)}`, pages: [] };
  }
  const tracks = after.tracks.length - before.tracks.length;
  if (tracks) return { text: `a track ${added(tracks)}`, pages: ['tracker'] };
  const patterns = after.patterns.length - before.patterns.length;
  if (patterns) {
    const [less, more] = patterns > 0 ? [before, after] : [after, before];
    const pattern = firstDifference(less.patterns, more.patterns);
    return { text: `${patternName(more, pattern)} ${added(patterns)}`, pages: ['tracker'], pattern };
  }
  return null;
}

/** Things have changed, but are all in their places. */
function contents(before: Song, after: Song): Change {
  const changes: Change[] = [];
  const patterns = after.patterns.flatMap((p, i) => (same(p, before.patterns[i]) ? [] : [i]));
  if (patterns.length === 1) changes.push(patternChange(before, after, patterns[0]));
  else if (patterns.length) changes.push({ text: `notes in ${patterns.length} patterns`, pages: [] });

  const instruments = after.instruments.flatMap((inst, i) => (same(inst, before.instruments[i]) ? [] : [i]));
  if (instruments.length === 1) changes.push(instrumentChange(before.instruments[instruments[0]], after.instruments[instruments[0]], instruments[0]));
  else if (instruments.length) changes.push({ text: `${instruments.length} instruments`, pages: [] });

  const track = after.tracks.findIndex((t, i) => !same(t, before.tracks[i]));
  if (track >= 0) changes.push({ text: trackChange(before, after, track), pages: ['tracker'] });
  if (!same(before.order, after.order)) changes.push({ text: orderChange(before, after), pages: [] });
  if (before.title !== after.title) changes.push({ text: `the title, ${before.title} → ${after.title}`, pages: [] });
  if (before.bpm !== after.bpm) changes.push({ text: `the tempo, ${before.bpm} → ${after.bpm}`, pages: [] });
  if (before.lpb !== after.lpb) changes.push({ text: `rows per beat, ${before.lpb} → ${after.lpb}`, pages: ['mixer'] });
  if (before.meter !== after.meter) changes.push({ text: `the time signature, ${meterOf(before).id} → ${meterOf(after).id}`, pages: ['mixer'] });
  if (!same(before.tuning, after.tuning)) changes.push({ text: `the tuning, ${tuningName(before)} → ${tuningName(after)}`, pages: ['mixer'] });
  const fx = (Object.keys(FX_PARAMS) as (keyof GlobalFx)[]).filter((id) => before.fx[id] !== after.fx[id]);
  if (fx.length) changes.push({ text: fx.map((id) => fxChange(id, before.fx[id], after.fx[id])).join(', '), pages: ['mixer'] });

  if (changes.length === 1) return changes[0];
  return { text: changes.map(({ text }) => text).join(', and ') || 'a change without any effect', pages: [] };
}

const tuningName = ({ tuning }: Song) => (tuning ? `${tuningKind(tuning)?.name} on ${keyName(tuning.key)}` : 'like a piano');

function orderChange(before: Song, after: Song) {
  const move = movedSlot(before.order, after.order);
  return move ? `${patternName(after, after.order[move.to])} moved from slot ${hex2(move.from)} to ${hex2(move.to)}` : 'the song order';
}

function patternChange(before: Song, after: Song, pattern: number): Change {
  const [a, b] = [before.patterns[pattern], after.patterns[pattern]];
  const name = patternName(after, pattern);
  const place = { pages: ['tracker' as const], pattern };
  if (a.rows !== b.rows) return { text: `the length of ${name}, ${a.rows} → ${b.rows} rows`, ...place };
  if (a.name !== b.name) return { text: `a pattern's name, ${patternName(before, pattern)} → ${name}`, ...place };
  const cells = changedCells(a, b);
  if (!cells.length) return { text: name, ...place };
  const rows = cells.map(([row]) => row);
  const tracks = cells.map(([, track]) => track);
  const region = { r0: Math.min(...rows), t0: Math.min(...tracks), r1: Math.max(...rows), t1: Math.max(...tracks) };
  const where = region.t0 === region.t1 ? `${trackName(after, region.t0)} in ${name}` : name;
  if (cells.length > 1) return { text: `${cells.length} cells of ${where}`, ...place, region };
  const [row, track] = cells[0];
  return { text: `${where}, row ${hex2(row)}: ${cellText(a.cells[row][track])} → ${cellText(b.cells[row][track])}`, ...place, region };
}

const changedCells = (a: Pattern, b: Pattern) => b.cells.flatMap((cells, row) => cells.flatMap((c, track) => (same(c, a.cells[row][track]) ? [] : [[row, track] as const])));

/** As in the tracker, but without what is empty. */
const cellText = (c: Cell) =>
  [c.note === EMPTY ? '' : noteName(c.note), c.inst < 0 ? '' : hex2(c.inst), c.vol < 0 ? '' : hex2(c.vol), c.fx && c.fx + hex2(c.param)].filter(Boolean).join(' ') || 'empty';

function trackChange(before: Song, after: Song, track: number) {
  const [a, b] = [trackName(before, track), trackName(after, track)];
  return a === b ? `mute or solo of ${b}` : `a track's name, ${a} → ${b}`;
}

function instrumentChange(a: Instrument, b: Instrument, instrument: number): Change {
  const [from, to] = [machineOf(a), machineOf(b)];
  if (from !== to) return { text: `${a.name} from ${from.name} to ${to.name}`, pages: ['synth'], instrument };
  const sound = Object.keys(b.patch).filter((id) => a.patch[id] !== b.patch[id]);
  const strip = (Object.keys(STRIP_PARAMS) as StripParam[]).filter((id) => a[id] !== b[id]);
  if (sound.length === 1 && a.name === b.name) return { text: `${a.name}${soundChange(to.id, sound[0], a.patch[sound[0]], b.patch[sound[0]])}`, pages: ['synth'], instrument };
  if (a.name !== b.name) return { text: `instrument ${a.name} → ${b.name}`, pages: ['synth'], instrument };
  if (sound.length) return { text: `the sound of ${a.name}`, pages: ['synth'], instrument };
  if (strip.length === 1) return { text: `${a.name}: ${valueChange(STRIP_PARAMS[strip[0]], a[strip[0]], b[strip[0]])}`, pages: ['mixer', 'synth'], instrument };
  const commands = KNOB_COMMANDS.filter((command) => a.knobs?.[command] !== b.knobs?.[command]);
  if (commands.length) {
    const turns = (inst: Instrument) => {
      const knob = knobFor(inst, commands[0]);
      return knob ? labelOf(knob.spec) : 'nothing';
    };
    return { text: `${a.name}: ${commands[0]} turns ${turns(a)} → ${turns(b)}`, pages: ['synth'], instrument };
  }
  return { text: `mute or solo of ${a.name}`, pages: ['mixer'], instrument };
}

/** A control with the names that it has on the panel of the machine. */
function soundChange(machine: string, id: string, from: number, to: number) {
  const section = sectionWith(machine, id);
  return section ? `, ${section.title}: ${valueChange(specIn(section, id), from, to)}` : `: ${valueChange(SPECS[id], from, to)}`;
}

const valueChange = (spec: ParamSpec, from: number, to: number) => `${labelOf(spec)} ${formatValue(spec, from)} → ${formatValue(spec, to)}`;

function fxChange(id: keyof GlobalFx, from: number, to: number) {
  const { title } = FX_SECTIONS.find(({ ids }) => ids.includes(id))!;
  // The song stores the echo time in beats, and the switch shows its place in a list.
  const place = (v: number) => (id === 'delayTime' ? DELAY_BEATS.indexOf(v) : v);
  return `${title}: ${valueChange(FX_PARAMS[id], place(from), place(to))}`;
}
