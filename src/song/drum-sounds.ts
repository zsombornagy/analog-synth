import { CLAP, COWBELL, CYMBAL, HAT, KICK, OPEN_HAT, RIM, SHAKER, SNARE, TOM_H, TOM_L, TOM_M } from './drum-map';

export type DrumSoundId = 'kickSound' | 'snareSound' | 'clapSound' | 'rimSound' | 'hatSound' | 'tomSound' | 'shakerSound' | 'bellSound' | 'cymbalSound';

export interface DrumSoundChoice {
  id: DrumSoundId;
  label: string;
  /** Songs save a sound by its place in this list, so new ones go at the end. */
  names: string[];
  /** The drums it changes. The first is the one to play when trying a sound. */
  drums: number[];
}

/** The sounds each drum can have. "Machine" is the original drum machine; the others are in the engine's recipes. */
export const DRUM_SOUNDS: DrumSoundChoice[] = [
  { id: 'kickSound', label: 'Kick', names: ['Machine', 'Felt', 'Boulder', 'Door', 'Dirt'], drums: [KICK] },
  { id: 'snareSound', label: 'Snare', names: ['Machine', 'Brush', 'Dust', 'Cellar', 'Canvas', 'Gate', 'Scrap'], drums: [SNARE] },
  { id: 'clapSound', label: 'Clap', names: ['Machine', 'Hands', 'Slap', 'Hall', 'Embers', 'Boards'], drums: [CLAP] },
  { id: 'rimSound', label: 'Rim', names: ['Machine', 'Stick', 'Pebble', 'Pipe', 'Knuckle', 'Spark'], drums: [RIM] },
  { id: 'hatSound', label: 'Hats', names: ['Machine', 'Dust', 'Paper', 'Rust', 'Tick', 'Breath'], drums: [HAT, OPEN_HAT] },
  { id: 'tomSound', label: 'Toms', names: ['Machine', 'Skin', 'Barrel', 'Log', 'Depth', 'Carton'], drums: [TOM_M, TOM_L, TOM_H] },
  { id: 'shakerSound', label: 'Shaker', names: ['Machine', 'Sand', 'Seeds', 'Chain', 'Leaves', 'Tide'], drums: [SHAKER] },
  { id: 'bellSound', label: 'Cowbell', names: ['Machine', 'Bottle', 'Rail', 'Bowl', 'Plank', 'Can'], drums: [COWBELL] },
  { id: 'cymbalSound', label: 'Cymbal', names: ['Machine', 'Wash', 'Gong', 'Steam', 'Sheet', 'Swell'], drums: [CYMBAL] },
];

/** The settings for a kit, by name: `drumSounds({ snareSound: 'Brush' })`. Drums left out keep the machine's sound. */
export function drumSounds(names: Partial<Record<DrumSoundId, string>>): Record<string, number> {
  return Object.fromEntries(DRUM_SOUNDS.map(({ id, names: known }) => {
    const index = known.indexOf(names[id] ?? 'Machine');
    if (index < 0) throw new Error(`No ${id} called ${names[id]}`);
    return [id, index];
  }));
}
