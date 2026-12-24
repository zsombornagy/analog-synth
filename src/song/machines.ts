import { MODELS, normalisePatch, type InstrumentKind } from './params';
import type { Instrument, Sound } from './types';

/** An instrument you can put on the synth page: one of the six synths, or the drum machine. */
export interface Machine {
  id: string;
  name: string;
  goodFor: string;
  mood: string;
  color: string;
  kind: InstrumentKind;
  /** Which synth, by its place in MODELS. */
  model?: number;
}

const DRUM_MACHINE: Machine = { id: 'heartbeat', name: 'Heartbeat', goodFor: 'Drums and beats', mood: 'Round, dusty, a little uneven', color: '#d9534f', kind: 'drums' };

export const MACHINES: Machine[] = [...MODELS.map((m, model) => ({ ...m, kind: 'synth' as const, model })), DRUM_MACHINE];

/** The machine that an instrument, or a preset, is for. */
export const machineOf = ({ kind, patch }: Pick<Instrument, 'kind' | 'patch'>): Machine => (kind === 'drums' ? DRUM_MACHINE : MACHINES[patch.model]);

/**
 * Plays an instrument's notes on another machine. The machine comes back with the sound it had here before, or starts
 * with `first`. The notes and the mixer strip stay as they are.
 */
export function switchMachine(inst: Instrument, to: Machine, first: Sound) {
  const from = machineOf(inst);
  if (from.id === to.id) return;
  const { [to.id]: before, ...shelf } = inst.shelf ?? {};
  const { name, patch } = before ?? first;
  shelf[from.id] = { name: inst.name, patch: inst.patch };
  Object.assign(inst, { kind: to.kind, name, patch: { ...patch }, shelf });
}

/** The sound that waits on another machine, unless it is only the `first` one, which was there without anyone choosing it. */
export function keptSound(inst: Instrument, on: Machine, first: Sound): Sound | null {
  const kept = inst.shelf?.[on.id];
  if (!kept) return null;
  const untouched = kept.name === first.name && Object.entries(kept.patch).every(([id, value]) => value === first.patch[id]);
  return untouched ? null : kept;
}

/** The same song without the sounds kept for other machines. */
export const withoutShelves = <S extends { instruments: Instrument[] }>(song: S): S => ({ ...song, instruments: song.instruments.map(({ shelf, ...inst }) => inst) });

/** Checks the sounds kept for other machines, from storage or a file. Returns null if there are none. */
export function cleanShelf(data: unknown, current: Machine): Instrument['shelf'] | null {
  if (!data || typeof data !== 'object') return null;
  const shelf: Record<string, Sound> = {};
  for (const machine of MACHINES) {
    const sound = (data as Record<string, Partial<Sound> | undefined>)[machine.id];
    if (!sound || typeof sound !== 'object' || machine.id === current.id) continue;
    const patch = normalisePatch(machine.kind, sound.patch);
    if (machine.model !== undefined) patch.model = machine.model;
    shelf[machine.id] = { name: typeof sound.name === 'string' ? sound.name.slice(0, 40) : machine.name, patch };
  }
  return Object.keys(shelf).length ? shelf : null;
}
