// Percussion that sounds damaged: stutters inside a row, scraps of noise, and holes where a beat should be.

import { EMPTY, type Pattern } from '../../song/types';
import { CLAP, HAT, OPEN_HAT, RIM, SNARE, off, put } from '../compose';

/** Which instruments and tracks to break. */
export interface Broken {
  kit: number;
  kitTrack: number;
  hitsTrack: number;
  noise: number;
  noiseTrack: number;
}

const random = (seed: number) => {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};
const free = (p: Pattern, row: number, track: number) => p.cells[row][track].note === EMPTY;
const SCRAPS = [HAT, RIM, SNARE - 12, CLAP, OPEN_HAT];

/** One hit, stuck. It repeats faster than the rows go by, and speeds up or runs down. */
export function stutter(p: Pattern, b: Broken, at: number, rows: number, vol: number, shape: 'rise' | 'fall') {
  const sound = SCRAPS[(at * 7 + rows) % SCRAPS.length];
  for (let i = 0; i < rows; i++) {
    const near = shape === 'rise' ? i : rows - 1 - i;
    // Every 3, 2 or 1 ticks: 11, 16 or 32 times a second.
    put(p, at + i, b.hitsTrack, sound, b.kit, vol - (rows - 1 - near) * 10, 'R', Math.max(1, 3 - near));
  }
}

/** Scraps of noise in clumps, with silence between them. The density can change on the way. */
export function debris(p: Pattern, b: Broken, o: { from: number; to: number; vol: number; density: number; until?: number; seed: number }) {
  const rnd = random(o.seed);
  let clump = false;
  for (let r = o.from; r < o.to; r++) {
    const density = o.density + (((o.until ?? o.density) - o.density) * (r - o.from)) / (o.to - o.from);
    // A clump tends to go on, and so does a silence.
    clump = rnd() < (clump ? 0.35 + density * 0.6 : density * 0.45);
    const [pick, level, fx] = [rnd(), rnd(), rnd()];
    if (!clump) {
      // Cut the last scrap off, or it would hiss on.
      if (r > o.from && p.cells[r - 1][b.noiseTrack].note >= 0 && free(p, r, b.noiseTrack)) off(p, r, b.noiseTrack);
      continue;
    }
    const vol = Math.round(o.vol * (0.55 + level * 0.45));
    if (free(p, r, b.noiseTrack)) {
      const note = 40 + Math.floor(pick * 52);
      const [key, param] = fx < 0.45 ? ['K', 1 + Math.floor(level * 3)] : fx < 0.7 ? ['D', 1 + Math.floor(level * 4)] : ['R', level < 0.4 ? 1 : 2];
      put(p, r, b.noiseTrack, note, b.noise, vol, key as string, param as number);
    }
    // Now and then a piece of the drum machine comes off with it, late.
    if (fx > 0.6 && free(p, r, b.hitsTrack)) put(p, r, b.hitsTrack, SCRAPS[Math.floor(pick * SCRAPS.length)], b.kit, vol - 6, 'D', 1 + Math.floor(level * 4));
  }
}

/** Eight rows into a downbeat: a stutter that keeps speeding up, then a hole where the last row should be. */
export function tear(p: Pattern, b: Broken, at: number, vol: number) {
  [6, 3, 3, 2, 2, 1, 1].forEach((every, i) => {
    put(p, at + i, b.hitsTrack, i < 3 ? RIM : SNARE - 12, b.kit, vol - 0x18 + i * 5, 'R', every);
    put(p, at + i, b.noiseTrack, 48 + i * 5, b.noise, vol - 0x20 + i * 5, 'R', every);
  });
  for (const track of [b.hitsTrack, b.noiseTrack, b.kitTrack]) put(p, at + 7, track, null, -1, -1, 'K', 0);
}

/** A line that jumps like a scratched disc: it sticks on one note, then misses a row. */
export function skip(p: Pattern, track: number, at: number, rows: number) {
  const { note, inst, vol } = p.cells[at][track];
  if (note < 0) return;
  for (let i = 0; i < rows; i++) put(p, at + i, track, note, inst, vol, 'R', i % 2 ? 2 : 3);
  if (at + rows < p.rows) off(p, at + rows, track);
}
