// Rolling a part of a generated song again. The rest stays as it is, also where someone has changed it since.

import { MAX_NOTE, MIN_NOTE } from '../../song/notes';
import { EMPTY, emptyCell, type Cell, type Pattern, type Recipe, type Song } from '../../song/types';
import { writeSong } from '.';
import { GENERATOR, makePlan, type Part } from './plan';
import { ROLES, instruments, type Role } from './sounds';
import { TRACKS_OF } from './tracks';

/** What the dice on each instrument roll. A pad, a drone and static only hold the chords, so they have none. */
const PART_OF: Partial<Record<Role, Part>> = { kit: 'drums', bass: 'bass', arp: 'arp', lead: 'tune', keys: 'answers', bells: 'bells' };

/** Who plays each part. The keys and bells play the tune too, at times, or choose notes that go with it. */
const PLAYERS: Record<Exclude<Part, 'band'>, Role[]> = {
  drums: ['kit'],
  bass: ['bass'],
  arp: ['arp'],
  tune: ['lead', 'keys', 'bells'],
  answers: ['keys'],
  bells: ['bells'],
};

/** A roll that changes less than this share of the notes would not be noticed. */
const NOTICED = 0.3;
const TRIES = 12;

const known = (song: Song): Recipe | null => (song.recipe?.version === GENERATOR ? song.recipe : null);

const rolled = (recipe: Recipe, part: Part, times = 1): Recipe => ({
  ...recipe,
  rolls: { ...recipe.rolls, [part]: (recipe.rolls[part] ?? 0) + times },
});

/** Whether the song came from the generator, and its band can be changed. */
export const canRollBand = (song: Song) => known(song) !== null && song.instruments.some((i) => ROLES.includes(i.role as Role));

/** The part an instrument's dice would roll, or null if it has none. */
export function partOf(song: Song, index: number): Part | null {
  const { role } = song.instruments[index];
  // A second instrument with the same role is somebody's copy, not the one the generator wrote for.
  const first = song.instruments.findIndex((i) => i.role === role);
  return (known(song) && first === index && PART_OF[role as Role]) || null;
}

const sameCell = (a: Cell, b: Cell) => a.note === b.note && a.inst === b.inst && a.vol === b.vol && a.fx === b.fx && a.param === b.param;

/** The share of a role's notes that are not the same in two versions of a song, counting only the patterns with a difference. */
function difference(a: Song, b: Song, role: Role): number {
  let notes = 0;
  let changed = 0;
  const tracks = TRACKS_OF[role].filter((t) => t < a.tracks.length);
  a.patterns.forEach((p, i) => {
    const pairs = p.cells.flatMap((row, r) => tracks.map((t) => [row[t].note, b.patterns[i].cells[r][t].note]))
      .filter(([x, y]) => x >= 0 || y >= 0);
    const here = pairs.filter(([x, y]) => x !== y).length;
    if (!here) return;
    notes += pairs.length;
    changed += here;
  });
  return notes ? changed / notes : 0;
}

/** Puts a role's new notes in place of the old ones. Notes that someone wrote there for another instrument stay. */
function rewrite(p: Pattern, from: Pattern, role: Role, inst: number) {
  for (const t of TRACKS_OF[role].filter((t) => t < from.cells[0].length)) from.cells.forEach((row, r) => {
    const cells = p.cells[r];
    if (!cells?.[t] || (cells[t].inst !== EMPTY && cells[t].inst !== inst)) return;
    cells[t] = row[t].inst === EMPTY ? { ...emptyCell(), note: row[t].note } : { ...row[t], inst };
  });
}

/** Rolls the part of the instrument at `index` again. Returns the names of those with new notes, or null if nothing new came up. */
export function rollPart(song: Song, index: number): string[] | null {
  const recipe = known(song);
  const part = partOf(song, index);
  if (!recipe || !part || part === 'band') return null;
  const role = song.instruments[index].role as Role;
  const before = writeSong(makePlan(recipe));
  for (let times = 1; times <= TRIES; times++) {
    const next = rolled(recipe, part, times);
    const after = writeSong(makePlan(next));
    if (difference(before, after, role) < NOTICED) continue;
    const names: string[] = [];
    for (const player of PLAYERS[part]) {
      const inst = song.instruments.findIndex((i) => i.role === player);
      if (inst < 0) continue;
      const different = after.patterns.map((p, i) => TRACKS_OF[player].some((t) => t < after.tracks.length && p.cells.some((row, r) => !sameCell(row[t], before.patterns[i].cells[r][t]))));
      for (const p of song.patterns) {
        if (p.section !== undefined && different[p.section]) rewrite(p, after.patterns[p.section], player, inst);
      }
      if (different.includes(true)) names.push(song.instruments[inst].name);
    }
    song.recipe = next;
    return names;
  }
  return null;
}

/** Gives every instrument the generator chose another sound. The notes stay. */
export function rollBand(song: Song) {
  const recipe = known(song);
  if (!recipe) return;
  const before = makePlan(recipe);
  const after = makePlan(rolled(recipe, 'band'));
  const players = instruments(after.band, after.style.drumTracks.length > 0, after.dice('band', 'knobs'));
  // Some leads are at home an octave lower than others.
  const lift = 12 * ((after.band.lead.octave ?? 0) - (before.band.lead.octave ?? 0));
  const lead = song.instruments.findIndex((i) => i.role === 'lead');
  if (lift && lead >= 0) {
    for (const c of song.patterns.flatMap((p) => p.cells.flat())) {
      if (c.inst === lead && c.note >= 0) c.note = Math.max(MIN_NOTE, Math.min(MAX_NOTE, c.note + lift));
    }
  }
  for (const role of ROLES) {
    const inst = song.instruments.find((i) => i.role === role);
    const player = players.find((i) => i.role === role)!;
    if (!inst) continue;
    Object.assign(inst, player);
    delete inst.shelf;
  }
  song.recipe = after.recipe;
}
