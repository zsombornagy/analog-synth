// Who plays. Each role has sounds that suit it, each with the volume that puts it where the role belongs in the mix.
// The volumes were set by measuring, like the mix of the written songs: `npm run balance-sounds`.

import { drumSounds } from '../../song/drum-sounds';
import { normalisePatch } from '../../song/params';
import type { Instrument } from '../../song/types';
import { instrument } from '../suite/band';
import type { Dice } from './dice';

interface Sound {
  preset: string;
  volume: number;
  changes?: Partial<Instrument>;
  patch?: Record<string, number>;
  /** Octaves to move what it plays, for sounds that are at home lower down. */
  octave?: number;
  /** What it is called, if it is made for a part it was not meant for. */
  name?: string;
  /** Plays only in the styles that ask for it. */
  guest?: true;
}

export const ROLES = ['pad', 'bass', 'arp', 'lead', 'keys', 'bells', 'drone', 'air', 'kit'] as const;
export type Role = (typeof ROLES)[number];

export const SOUNDS: Record<Role, Sound[]> = {
  pad: [
    { preset: 'Haven Pad', volume: 0.31 },
    { preset: 'Night Pad', volume: 0.33 },
    { preset: 'Melancholy Strings', volume: 0.42 },
    { preset: 'Dust Choir', volume: 0.46 },
    { preset: 'Cinema Strings', volume: 0.4 },
    { preset: 'Horizon Glow', volume: 0.39 },
    { preset: 'Silver Strings', volume: 0.4 },
    { preset: 'Slow Avalanche', volume: 0.33 },
  ],
  bass: [
    { preset: 'Bedrock Bass', volume: 0.93 },
    { preset: 'Earth Sub', volume: 0.85 },
    { preset: 'Reverie Bass', volume: 0.98 },
    { preset: 'Mudslide', volume: 0.95 },
    { preset: 'Raider Pulse', volume: 1 },
    { preset: 'Rubber Bass', volume: 0.84, guest: true },
  ],
  arp: [
    { preset: 'Horizon Arp', volume: 0.74, changes: { pan: -0.15 } },
    { preset: 'Clockwork', volume: 0.74, changes: { pan: -0.25 } },
    { preset: 'Dream Pluck', volume: 0.65, changes: { pan: -0.2 } },
    { preset: 'Copper Pluck', volume: 0.87, changes: { pan: -0.2 }, patch: { cutoff: 900, resonance: 0.4, aD: 0.8, fD: 0.26 } },
    { preset: 'Tin Bells', volume: 0.63, changes: { pan: -0.2, reverbSend: 0.35 } },
    { preset: 'Stadium Pluck', volume: 0.67, changes: { pan: -0.15, delaySend: 0.25 }, patch: { cutoff: 1500 }, guest: true },
    { preset: 'Island Sequence', volume: 0.57, changes: { pan: -0.2 }, patch: { cutoff: 3000 }, guest: true },
    { preset: 'Jungle Pluck', volume: 0.87, changes: { pan: -0.2, delaySend: 0.35 }, guest: true },
  ],
  lead: [
    // As in "First Light": inside the mix rather than on top of it.
    { preset: 'Rain City Brass', volume: 0.51, patch: { cutoff: 650, filterEnv: 0.45, cutoff2: 480, filterEnv2: 0.48, chorus: 2, chorusMix: 0.5 } },
    { preset: 'Heirloom Horns', volume: 0.58, patch: { cutoff: 750 }, octave: -1 },
    { preset: 'Low Reed', volume: 0.46, changes: { pan: 0.1 }, octave: -1 },
    { preset: 'Sunset Lead', volume: 0.45, patch: { cutoff: 1100, cutoff2: 950 } },
    { preset: 'Rust Reed', volume: 0.62, changes: { pan: 0.1 }, octave: -1 },
    // Louder characters, held back a little by the filter.
    { preset: 'Bedrock Lead', volume: 0.64, patch: { cutoff: 900, resonance: 0.3 }, octave: -1 },
    { preset: 'Sync Signal', volume: 0.69, patch: { cutoff: 1500, envPitch: 0.45 }, octave: -1 },
    { preset: 'All Hands', volume: 0.34, patch: { cutoff: 1000 }, octave: -1 },
    { preset: 'Double Wide', volume: 0.48, octave: -1 },
    { preset: 'Slow Motion', volume: 0.59, octave: -1, guest: true },
    { preset: 'Neon Brass', volume: 0.49, patch: { cutoff: 1100, cutoff2: 1200 }, octave: -1, guest: true },
    { preset: 'Fjord Lead', volume: 0.72, patch: { cutoff: 2200, aA: 0.02, aR: 0.5 }, guest: true },
    // Pads that start quickly enough to carry a tune.
    { preset: 'Dust Choir', volume: 0.66, patch: { aA: 0.14, aR: 1, lfoPitch: 0.045 }, guest: true },
    { preset: 'Cinema Strings', volume: 0.5, patch: { aA: 0.16, a2A: 0.2, aR: 0.9, a2R: 1 }, guest: true },
    { preset: 'Silver Strings', name: 'Far Strings', volume: 0.56, patch: { aA: 0.2, aR: 1.2 }, guest: true },
  ],
  keys: [
    { preset: 'Felt Piano', volume: 0.73, changes: { pan: -0.08 } },
    { preset: 'Hearth Keys', volume: 0.65, changes: { pan: -0.1 } },
    { preset: 'Solar Keys', volume: 0.75, changes: { pan: -0.1 } },
    { preset: 'Dream Pluck', volume: 0.95, changes: { pan: -0.1, delaySend: 0.2 } },
  ],
  bells: [
    { preset: 'Glass Cathedral', volume: 0.82, changes: { pan: 0.25 } },
    { preset: 'Bowed Metal', volume: 0.6, changes: { pan: 0.25 }, patch: { xmod: 0.22 } },
    { preset: 'Solar Keys', volume: 0.92, changes: { pan: 0.25, delaySend: 0.35, reverbSend: 0.6 } },
    { preset: 'Tin Bells', volume: 1, changes: { pan: 0.25, reverbSend: 0.6 } },
    { preset: 'Signal Beacon', volume: 0.92, changes: { pan: 0.25 }, patch: { xmod: 0.3, osc2Semi: 0 } },
    { preset: 'Dream Pluck', volume: 0.9, changes: { pan: 0.3, delaySend: 0.45 }, guest: true },
    { preset: 'Dust Choir', name: 'Far Choir', volume: 0.62, changes: { pan: 0.2, reverbSend: 0.7 }, patch: { aA: 0.2, aR: 1.4 }, guest: true },
    { preset: 'Silver Strings', name: 'Far Strings', volume: 0.55, changes: { pan: 0.2, reverbSend: 0.65 }, patch: { aA: 0.25, aR: 1.4 }, guest: true },
  ],
  kit: [
    // Two of these are the kits of the written songs.
    { preset: 'Deep Machine', volume: 0.53, patch: { ...drumSounds({ snareSound: 'Gate', clapSound: 'Hall', tomSound: 'Skin', shakerSound: 'Sand', cymbalSound: 'Wash' }), percLevel: 0.8 } },
    { preset: 'Tunnel Kit', volume: 0.63, patch: { ...drumSounds({ snareSound: 'Brush', rimSound: 'Knuckle', tomSound: 'Skin', shakerSound: 'Sand', cymbalSound: 'Wash' }), snareLevel: 0.85 } },
    { preset: 'Dusty Tape Kit', volume: 0.67, patch: drumSounds({ snareSound: 'Dust', clapSound: 'Slap', rimSound: 'Stick', tomSound: 'Carton', shakerSound: 'Seeds', cymbalSound: 'Wash' }) },
    { preset: 'Felt Room', volume: 0.63 },
    { preset: 'Dust Road', volume: 0.59 },
    { preset: 'The Cellar', volume: 0.57 },
    { preset: 'Night Broadcast', volume: 0.63 },
    { preset: 'Dry Leaves', volume: 0.62 },
    { preset: 'Rhythm 78', volume: 0.76, guest: true },
    { preset: 'Rhythm 78', name: 'Small Box', volume: 0.82, patch: { ...drumSounds({ hatSound: 'Tick', shakerSound: 'Sand', rimSound: 'Stick' }), drumTone: 0.45, drumRoom: 0.3 }, guest: true },
    { preset: 'Deep Machine', name: 'Far Timpani', volume: 0.62, changes: { reverbSend: 0.55 }, patch: { ...drumSounds({ tomSound: 'Skin', cymbalSound: 'Wash' }), tomTune: 78, tomDecay: 1.1 }, guest: true },
    { preset: 'The Cellar', name: 'Cellar Timpani', volume: 0.57, changes: { reverbSend: 0.5 }, patch: { ...drumSounds({ tomSound: 'Depth', cymbalSound: 'Swell' }), tomTune: 86, tomDecay: 1 }, guest: true },
  ],
  drone: [
    { preset: 'Arc Drone', volume: 0.35, patch: { cutoff: 260 } },
    { preset: 'Low Orbit', volume: 0.5 },
    { preset: 'Second Sunrise', volume: 0.53 },
  ],
  air: [{ preset: 'Radio Static', volume: 0.33 }, { preset: 'Rust Wind', volume: 0.23 }],
};

export type Band = Record<Role, Sound>;

export const nameOf = ({ name, preset }: Sound) => name ?? preset;

/** Picks a sound for every role from those a style allows, none of them the one it has in `before` if there is another. */
export function chooseBand(dice: Dice, players: Partial<Record<Role, string[]>> = {}, before?: Band): Band {
  const band = {} as Band;
  const taken = new Set<string>();
  for (const role of ROLES) {
    const wanted = players[role];
    const fitting = SOUNDS[role].filter((s) => (wanted ? wanted.includes(nameOf(s)) : !s.guest));
    // The same sound on two parts would blur them together, which is worse than one that stays.
    const free = fitting.filter((s) => !taken.has(s.preset));
    const others = free.filter((s) => s !== before?.[role]);
    band[role] = dice.pick(others.length ? others : free);
    taken.add(band[role].preset);
  }
  return band;
}

/** How far a knob may wander from its preset, up or down: enough to hear, too little to spoil it. */
const WANDER: Record<string, number> = { cutoff: 0.12, fD: 0.2, aR: 0.15, lfoRate: 0.15, osc2Detune: 0.2, vintage: 0.2 };

/** A car or a big loudspeaker makes the kick louder than it is here, and it plays for minutes. */
const KICK_LEVEL = 0.8;

export function instruments(band: Band, drums: boolean, dice: Dice): Instrument[] {
  return ROLES.filter((role) => drums || role !== 'kit').map((role) => {
    const { preset, volume, changes, patch } = band[role];
    const made = { ...instrument(preset, volume, changes, patch), name: nameOf(band[role]) };
    if (role === 'kit') made.patch.kickLevel *= KICK_LEVEL;
    if (made.kind === 'synth') {
      for (const [knob, share] of Object.entries(WANDER)) made.patch[knob] *= dice.between(1 - share, 1 + share);
      made.patch = normalisePatch('synth', made.patch);
    }
    return { ...made, role };
  });
}
