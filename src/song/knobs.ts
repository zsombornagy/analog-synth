// Effect commands that turn a knob of one's own choice, for each instrument.

import { machineOf } from './machines';
import { STRIP_PARAMS } from './mix-params';
import { PANELS, moreSections, specIn } from './panels';
import { fromNorm, type ParamSpec } from './param-spec';
import { DRUM_PARAMS, SYNTH_PARAMS, type Patch } from './params';
import { KNOB_COMMANDS, type Instrument, type KnobCommand } from './types';

/** The mixer's controls that a command can turn. Pan has the P effect. */
const STRIP_IDS = ['volume', 'delaySend', 'reverbSend'] as const;
export type TurnedStrip = Pick<Instrument, (typeof STRIP_IDS)[number]>;

export interface KnobGroup {
  title: string;
  specs: ParamSpec[];
}

/** A switch would jump, and some of them end the notes that sound. */
const canTurn = (s: ParamSpec) => !s.options && s.curve !== 'int';

const ALL_KNOBS = new Set<string>([...[...SYNTH_PARAMS, ...DRUM_PARAMS].filter(canTurn).map(({ id }) => id), ...STRIP_IDS]);

/** Read only when a note starts, or a time: a jump of these does not click, and a note on the same row needs them at once. */
const AT_ONCE = ['spread', 'vintage', 'arpGate'];

/** The knobs of the machines that have to move without a jump, since it would click in the notes that sound. */
export const GLIDING = new Map<string, ParamSpec>(
  [
    ...SYNTH_PARAMS.filter((s) => canTurn(s) && s.unit !== 's' && !AT_ONCE.includes(s.id)),
    // The rest of a drum is settled when it is struck.
    ...DRUM_PARAMS.filter(({ id }) => ['drumTone', 'drumDrive', 'drumRoom'].includes(id)),
  ].map((s) => [s.id, s]),
);

const groups = new Map<string, KnobGroup[]>();

/** The knobs that a command can turn on this instrument, in the order of its panel. */
export function knobsOf(inst: Pick<Instrument, 'kind' | 'patch'>): KnobGroup[] {
  const { id, kind } = machineOf(inst);
  const known = groups.get(id);
  if (known) return known;
  const sections = [...PANELS[id], ...(kind === 'synth' ? moreSections(id) : [])];
  const made = [
    ...sections.map((section) => ({ title: section.title, specs: section.ids.map((knob) => specIn(section, knob)).filter(canTurn) })),
    { title: 'Output', specs: STRIP_IDS.map((knob) => STRIP_PARAMS[knob]) },
  ].filter(({ specs }) => specs.length > 0);
  groups.set(id, made);
  return made;
}

/** The knob that a command turns, with its section. None was chosen, or it is on another machine. */
export function knobFor(inst: Instrument, command: KnobCommand): { title: string; spec: ParamSpec } | null {
  const id = inst.knobs?.[command];
  if (!id) return null;
  for (const { title, specs } of knobsOf(inst)) {
    const spec = specs.find((s) => s.id === id);
    if (spec) return { title, spec };
  }
  return null;
}

/** Where the knob for a command was set by hand. */
export function setByHand(inst: Instrument, command: KnobCommand): number | undefined {
  const id = inst.knobs?.[command];
  if (!id) return undefined;
  return id in STRIP_PARAMS ? inst[id as keyof TurnedStrip] : inst.patch[id];
}

/** How far each command has turned its knob, from 0 to 1. The one that came last is at the end. */
export type Turned = Partial<Record<KnobCommand, number>>;

/** What an instrument is set to after the commands: its sound, and what changes in the mixer. */
export function turnKnobs(inst: Instrument, turned: Turned): { patch: Patch; strip: Partial<TurnedStrip> } {
  const patch = { ...inst.patch };
  const strip: Partial<TurnedStrip> = {};
  for (const [command, at] of Object.entries(turned) as [KnobCommand, number][]) {
    const spec = knobFor(inst, command)?.spec;
    if (!spec) continue;
    if (spec.id in STRIP_PARAMS) strip[spec.id as keyof TurnedStrip] = fromNorm(spec, at);
    else patch[spec.id] = fromNorm(spec, at);
  }
  return { patch, strip };
}

/** Checks the choice of knobs from storage, a file or a link. They may be of any machine it could be switched to. */
export function cleanKnobs(data: unknown): Instrument['knobs'] | null {
  if (!data || typeof data !== 'object') return null;
  const given = data as Record<string, unknown>;
  const knobs = KNOB_COMMANDS.flatMap((command) => {
    const id = given[command];
    return typeof id === 'string' && ALL_KNOBS.has(id) ? [[command, id]] : [];
  });
  return knobs.length ? Object.fromEntries(knobs) : null;
}
