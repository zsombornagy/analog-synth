import type { DrumSoundId } from '../../../song/drum-sounds';

// How each drum sound is made, apart from the "Machine" ones, which are in drum-voice.ts.
// A hit is a body that rings (skin, wood, metal, glass) and layers of noise (sticks, dust, air).

/** One ringing tone of the body: its pitch as a multiple of `hz`, the seconds it takes to fall 40 dB, and its level. */
export type Mode = [ratio: number, seconds: number, level: number];

export interface Noise {
  pass: 'low' | 'band' | 'high';
  hz: number;
  /** Where the filter ends up, for noise that darkens or opens. */
  to?: number;
  q?: number;
  attack?: number;
  /** Seconds at full level before the decay. */
  hold?: number;
  /** Seconds to fall 40 dB. */
  decay: number;
  level: number;
  /** Several strikes in a row, in milliseconds. The last one rings out. */
  strikes?: number[];
  /** Single grains a second, instead of steady hiss: sand, seeds, sparks. */
  grains?: number;
}

export interface Recipe {
  gain: number;
  hz?: number;
  modes?: Mode[];
  /** How far above its pitch the body starts, in octaves, and how many seconds it takes to settle. */
  drop?: [octaves: number, seconds: number];
  noise?: Noise[];
  drive?: number;
}

/** In the order of the names in song/drum-sounds.ts, after "Machine". */
export const RECIPES: Record<DrumSoundId, Recipe[]> = {
  kickSound: [
    // Felt: a soft beater, no click.
    { gain: 1.5, hz: 50, modes: [[1, 0.5, 1], [2.1, 0.12, 0.25]], drop: [1.2, 0.02], noise: [{ pass: 'low', hz: 900, decay: 0.03, level: 0.3 }] },
    // Boulder: a heavy thing landing on a hollow floor.
    { gain: 2, hz: 38, modes: [[1, 0.9, 1], [1.52, 0.35, 0.5], [2.3, 0.2, 0.25]], drop: [1, 0.035], drive: 0.5,
      noise: [{ pass: 'band', hz: 260, to: 90, decay: 0.5, level: 0.7 }, { pass: 'low', hz: 1500, decay: 0.02, level: 0.3 }] },
    // Door: a thick door, struck once.
    { gain: 1.7, hz: 62, modes: [[1, 0.25, 1], [1.7, 0.14, 0.6], [2.9, 0.08, 0.35], [4.6, 0.05, 0.2]], drop: [0.4, 0.015],
      noise: [{ pass: 'band', hz: 700, decay: 0.04, level: 0.5 }] },
    // Dirt: driven hard, with grit falling after it.
    { gain: 2.2, hz: 46, modes: [[1, 0.45, 1]], drop: [2.2, 0.018], drive: 1,
      noise: [{ pass: 'low', hz: 3000, to: 300, decay: 0.12, level: 0.5 }, { pass: 'band', hz: 1200, decay: 0.25, level: 0.5, grains: 500 }] },
  ],
  snareSound: [
    // Brush: wires dragged over a skin.
    { gain: 1.3, hz: 185, modes: [[1, 0.12, 0.25], [1.6, 0.08, 0.15]],
      noise: [{ pass: 'band', hz: 3200, to: 1800, q: 0.6, attack: 0.012, decay: 0.3, level: 1 }, { pass: 'band', hz: 6500, attack: 0.004, decay: 0.1, level: 0.35 }] },
    // Dust: a dead, dry snare on worn tape.
    { gain: 1.1, hz: 170, modes: [[1, 0.14, 0.8], [1.59, 0.1, 0.4], [2.14, 0.07, 0.25]], drop: [0.3, 0.015], drive: 0.4,
      noise: [{ pass: 'low', hz: 4200, to: 1400, decay: 0.18, level: 0.7 }, { pass: 'band', hz: 2500, decay: 0.3, level: 0.6, grains: 900 }] },
    // Cellar: low and wide, with the room after it.
    { gain: 0.87, hz: 130, modes: [[1, 0.25, 1], [1.47, 0.2, 0.6], [2.09, 0.13, 0.35], [2.56, 0.1, 0.2]], drop: [0.25, 0.02], drive: 0.5,
      noise: [{ pass: 'low', hz: 2600, to: 500, decay: 0.4, level: 0.8 }, { pass: 'band', hz: 600, to: 350, attack: 0.02, decay: 0.9, level: 0.5 }] },
    // Canvas: slack cloth, slapped.
    { gain: 1.4, hz: 155, modes: [[1, 0.09, 0.7], [1.5, 0.06, 0.4]],
      noise: [{ pass: 'band', hz: 1600, to: 1100, q: 0.8, decay: 0.14, level: 1, strikes: [0, 13] }, { pass: 'low', hz: 900, decay: 0.06, level: 0.6 }] },
    // Gate: a big room, cut off short.
    { gain: 0.78, hz: 175, modes: [[1, 0.18, 1], [1.59, 0.12, 0.5]], drop: [0.4, 0.02], drive: 0.4,
      noise: [{ pass: 'low', hz: 4800, to: 2600, hold: 0.16, decay: 0.05, level: 0.6 }, { pass: 'band', hz: 1100, hold: 0.18, decay: 0.05, level: 0.4 }] },
    // Scrap: a plate of metal in place of a skin.
    { gain: 1.1, hz: 320, modes: [[1, 0.2, 0.5], [1.83, 0.3, 0.4], [2.71, 0.18, 0.35], [4.13, 0.25, 0.25], [5.9, 0.12, 0.15]], drive: 0.3,
      noise: [{ pass: 'band', hz: 3400, to: 1800, decay: 0.12, level: 0.8 }] },
  ],
  clapSound: [
    // Hands: a few people, not quite together.
    { gain: 1.6, noise: [{ pass: 'band', hz: 1250, q: 1.1, decay: 0.13, level: 1, strikes: [0, 9, 17, 31] }, { pass: 'band', hz: 2300, q: 0.9, decay: 0.09, level: 0.6, strikes: [4, 13, 26] }] },
    // Slap: one palm, close by.
    { gain: 2.5, hz: 210, modes: [[1, 0.05, 0.6], [2.2, 0.03, 0.3]], noise: [{ pass: 'band', hz: 950, to: 600, decay: 0.06, level: 1 }, { pass: 'high', hz: 3000, decay: 0.015, level: 0.25 }] },
    // Hall: the same hands, far away in a large place.
    { gain: 1.9, noise: [{ pass: 'band', hz: 1050, q: 1, decay: 0.12, level: 1, strikes: [0, 11, 24, 38] }, { pass: 'band', hz: 1000, to: 450, q: 0.6, attack: 0.04, decay: 1.3, level: 0.5 }] },
    // Embers: a clap made of sparks.
    { gain: 2.3, noise: [{ pass: 'band', hz: 1800, decay: 0.28, level: 1, grains: 1300, strikes: [0, 24] }, { pass: 'low', hz: 800, decay: 0.05, level: 0.5 }] },
    // Boards: two planks.
    { gain: 1.2, hz: 620, modes: [[1, 0.06, 1], [1.42, 0.05, 0.7], [2.8, 0.03, 0.35]], noise: [{ pass: 'band', hz: 1500, decay: 0.05, level: 0.7, strikes: [0, 7] }] },
  ],
  rimSound: [
    // Stick: wood on wood.
    { gain: 1.4, hz: 820, modes: [[1, 0.045, 1], [2.3, 0.03, 0.5], [3.9, 0.02, 0.2]], noise: [{ pass: 'band', hz: 2800, decay: 0.008, level: 0.4 }] },
    // Pebble: two small stones.
    { gain: 1.4, hz: 1450, modes: [[1, 0.03, 1], [1.71, 0.025, 0.6]], noise: [{ pass: 'band', hz: 2600, decay: 0.015, level: 0.5, strikes: [0, 5] }] },
    // Pipe: a length of steel tube.
    { gain: 0.67, hz: 610, modes: [[1, 0.4, 0.7], [2.76, 0.25, 0.45], [5.4, 0.12, 0.2]], noise: [{ pass: 'band', hz: 2200, decay: 0.008, level: 0.3 }] },
    // Knuckle: a knock on a table.
    { gain: 1.3, hz: 330, modes: [[1, 0.06, 1], [1.9, 0.04, 0.5], [3.1, 0.025, 0.25]], noise: [{ pass: 'low', hz: 1200, decay: 0.02, level: 0.5 }] },
    // Spark: a loose wire.
    { gain: 1.6, noise: [{ pass: 'band', hz: 3600, q: 1.5, decay: 0.09, level: 1, grains: 900 }, { pass: 'band', hz: 1500, decay: 0.01, level: 0.6 }] },
  ],
  hatSound: [
    // Dust: soft and dry, with grains in it.
    { gain: 0.54, noise: [{ pass: 'band', hz: 5200, q: 0.5, attack: 0.003, decay: 0.07, level: 0.8 }, { pass: 'band', hz: 3800, decay: 0.09, level: 0.8, grains: 2500 }] },
    // Paper: a page, flicked.
    { gain: 0.54, noise: [{ pass: 'band', hz: 3600, to: 2600, q: 0.7, attack: 0.006, decay: 0.06, level: 1 }] },
    // Rust: thin plates that no longer fit together.
    { gain: 0.42, hz: 2140, modes: [[1, 0.07, 0.3], [1.34, 0.06, 0.25], [1.83, 0.08, 0.25], [2.47, 0.05, 0.2], [2.91, 0.06, 0.15], [3.62, 0.04, 0.1]],
      noise: [{ pass: 'band', hz: 6500, decay: 0.04, level: 0.6 }] },
    // Tick: a watch.
    { gain: 0.72, hz: 3300, modes: [[1, 0.012, 0.6], [1.62, 0.01, 0.4]], noise: [{ pass: 'band', hz: 7000, decay: 0.015, level: 0.8 }] },
    // Breath: air through teeth.
    { gain: 0.37, noise: [{ pass: 'band', hz: 2600, to: 4400, q: 0.7, attack: 0.02, decay: 0.08, level: 1 }] },
  ],
  tomSound: [
    // Skin: a real drum head, whose tones do not line up.
    { gain: 0.85, hz: 110, modes: [[1, 0.4, 1], [1.59, 0.22, 0.5], [2.14, 0.16, 0.35], [2.3, 0.13, 0.2], [2.65, 0.1, 0.15]], drop: [0.25, 0.04], noise: [{ pass: 'low', hz: 1400, decay: 0.04, level: 0.4 }] },
    // Barrel: an empty oil drum.
    { gain: 1, hz: 120, modes: [[1, 0.5, 0.9], [1.41, 0.6, 0.5], [2.23, 0.45, 0.4], [3.17, 0.35, 0.25], [4.6, 0.25, 0.12]], drive: 0.4, noise: [{ pass: 'band', hz: 1100, to: 500, decay: 0.15, level: 0.4 }] },
    // Log: hollow wood.
    { gain: 1.3, hz: 150, modes: [[1, 0.16, 1], [2.6, 0.07, 0.4], [4.9, 0.03, 0.2]], drop: [0.1, 0.01], noise: [{ pass: 'band', hz: 1300, decay: 0.012, level: 0.4 }] },
    // Depth: something large, below.
    { gain: 0.74, hz: 70, modes: [[1, 0.9, 1], [1.5, 0.5, 0.35], [2.25, 0.25, 0.2]], drop: [0.5, 0.06], noise: [{ pass: 'low', hz: 420, attack: 0.02, decay: 0.8, level: 0.6 }] },
    // Carton: a cardboard box.
    { gain: 1.7, hz: 125, modes: [[1, 0.09, 1], [1.83, 0.07, 0.6]], noise: [{ pass: 'band', hz: 800, to: 500, q: 0.8, decay: 0.07, level: 0.8 }] },
  ],
  shakerSound: [
    // Sand: a slow push.
    { gain: 0.71, noise: [{ pass: 'band', hz: 4200, q: 0.5, attack: 0.03, decay: 0.09, level: 1 }] },
    // Seeds: a dry pod.
    { gain: 0.52, noise: [{ pass: 'band', hz: 3400, q: 1.2, attack: 0.015, decay: 0.13, level: 1, grains: 1600 }] },
    // Chain: small links, ringing.
    { gain: 0.079, noise: [{ pass: 'band', hz: 3700, q: 18, attack: 0.008, decay: 0.28, level: 1, grains: 240 }, { pass: 'band', hz: 5300, q: 22, attack: 0.008, decay: 0.24, level: 0.8, grains: 200 }] },
    // Leaves: dry ones, underfoot.
    { gain: 0.85, noise: [{ pass: 'band', hz: 2600, to: 1700, q: 0.6, attack: 0.02, decay: 0.2, level: 1, grains: 3200 }] },
    // Tide: a wave pulling back.
    { gain: 0.58, noise: [{ pass: 'band', hz: 1400, to: 2800, q: 0.6, attack: 0.06, decay: 0.16, level: 1 }] },
  ],
  bellSound: [
    // Bottle: glass, half full.
    { gain: 0.33, hz: 980, modes: [[1, 0.25, 1], [2.71, 0.1, 0.3]], noise: [{ pass: 'band', hz: 1900, decay: 0.03, level: 0.4 }] },
    // Rail: a steel bar.
    { gain: 0.31, hz: 415, modes: [[1, 0.9, 0.6], [2.756, 0.7, 0.5], [5.404, 0.4, 0.25], [8.93, 0.2, 0.1]], noise: [{ pass: 'band', hz: 1800, decay: 0.01, level: 0.4 }] },
    // Bowl: two tones that beat slowly against each other.
    { gain: 0.2, hz: 370, modes: [[1, 1.8, 0.7], [1.006, 1.8, 0.5], [2.71, 1.1, 0.35], [5.02, 0.5, 0.12]] },
    // Plank: a dull piece of wood.
    { gain: 0.61, hz: 520, modes: [[1, 0.08, 1], [2.4, 0.05, 0.4]], noise: [{ pass: 'band', hz: 1300, decay: 0.012, level: 0.5 }] },
    // Can: thin tin.
    { gain: 0.55, hz: 690, modes: [[1, 0.12, 0.8], [1.53, 0.15, 0.6], [2.41, 0.1, 0.4], [3.3, 0.06, 0.2]], drive: 0.3, noise: [{ pass: 'band', hz: 2400, decay: 0.03, level: 0.5 }] },
  ],
  cymbalSound: [
    // Wash: a dark cymbal, rolled.
    { gain: 0.65, hz: 1130, modes: [[1, 1.1, 0.12], [1.37, 1.3, 0.12], [1.79, 1, 0.1], [2.33, 0.9, 0.1], [2.92, 0.7, 0.08], [3.71, 0.5, 0.06]],
      noise: [{ pass: 'band', hz: 4200, to: 2400, q: 0.4, attack: 0.012, decay: 1.6, level: 0.8 }] },
    // Gong: slow to bloom.
    { gain: 0.26, hz: 92, modes: [[1, 2.6, 0.7], [1.5, 2.2, 0.5], [2.13, 2, 0.5], [2.91, 1.7, 0.4], [3.74, 1.4, 0.35], [4.93, 1.1, 0.25], [6.3, 0.9, 0.18], [7.9, 0.7, 0.12]],
      noise: [{ pass: 'band', hz: 600, to: 1500, attack: 0.12, decay: 1.4, level: 0.5 }] },
    // Steam: a valve, letting go.
    { gain: 0.52, noise: [{ pass: 'band', hz: 5200, to: 900, q: 0.6, attack: 0.004, decay: 1.1, level: 1 }] },
    // Sheet: a sheet of metal, shaken.
    { gain: 0.47, hz: 210, modes: [[1, 1, 0.4], [1.73, 1.2, 0.4], [2.89, 0.9, 0.35], [4.21, 0.8, 0.3], [6.07, 0.6, 0.2], [8.35, 0.5, 0.15]], drive: 0.5,
      noise: [{ pass: 'band', hz: 1900, decay: 0.9, level: 0.7, grains: 900 }] },
    // Swell: played backwards. It arrives late.
    { gain: 0.53, noise: [{ pass: 'band', hz: 900, to: 4200, q: 0.5, attack: 0.7, decay: 0.12, level: 1 }] },
  ],
};
