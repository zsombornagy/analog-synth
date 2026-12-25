import { describe, expect, it } from 'vitest';
import { decodeSong, encodeSong } from '../src/song/link';
import { cloneSong } from '../src/song/song';
import { validateSong } from '../src/song/validate';
import { NOTE_OFF, emptyPattern, type Song } from '../src/song/types';
import { SONGS } from '../src/songs';
import { generateSong } from '../src/songs/generate';
import { canRollBand, partOf, rollBand, rollPart } from '../src/songs/generate/reroll';
import { DRUMS, TRACKS, TRACKS_OF } from '../src/songs/generate/tracks';
import { makePlan, newRecipe, styleFor } from '../src/songs/generate/plan';
import type { Role } from '../src/songs/generate/sounds';

const indexOf = (song: Song, role: Role) => song.instruments.findIndex((i) => i.role === role);
const cellsOf = (song: Song, role: Role) => song.patterns.map((p) => p.cells.map((row) => TRACKS_OF[role].flatMap((t) => row[t] ?? [])));
/** What a role plays, as text: much quicker to compare than thousands of cells. */
const written = (song: Song, role: Role) => JSON.stringify(cellsOf(song, role));
const SEEDS = Array.from({ length: 40 }, (_, i) => i + 1);
const ALL = Object.keys(TRACKS_OF) as Role[];
/** Some styles have no drums. */
const playing = (song: Song) => ALL.filter((role) => indexOf(song, role) >= 0);
/** A song by a band. */
const BAND = SEEDS.find((seed) => styleFor(seed).id === 'band')!;

describe('rolling a part again', () => {
  it('gives every instrument tracks of its own', () => {
    expect(Object.values(TRACKS_OF).flat().sort((a, b) => a - b)).toEqual([...TRACKS.keys(), ...DRUMS]);
    for (const seed of SEEDS) {
      const song = generateSong(seed);
      for (const role of playing(song)) {
        const players = new Set(cellsOf(song, role).flat(2).map((c) => c.inst).filter((i) => i >= 0));
        expect([...players], `${role} in song ${seed}`).toEqual([indexOf(song, role)]);
      }
    }
  });

  it.each([['kit', ['kit']], ['bass', ['bass']], ['arp', ['arp']], ['lead', ['lead', 'keys', 'bells']], ['keys', ['keys']], ['bells', ['bells']]] as [Role, Role[]][])('changes the %s and leaves the others', (role, may) => {
    for (const seed of SEEDS) {
      const song = generateSong(seed);
      if (indexOf(song, role) < 0) continue;
      const before = cloneSong(song);
      const names = rollPart(song, indexOf(song, role));
      expect(names, `song ${seed}`).not.toBeNull();
      expect(written(song, role) === written(before, role)).toBe(false);
      for (const other of ALL.filter((r) => !may.includes(r))) expect(written(song, other) === written(before, other), `${other} in song ${seed}`).toBe(true);
      expect(song.instruments).toEqual(before.instruments);
      expect(validateSong(song)).toEqual(song);
    }
  });

  it('leaves what someone changed in the other parts, and what they wrote in the same tracks', () => {
    const song = generateSong(BAND);
    const [bass, kit] = [indexOf(song, 'bass'), indexOf(song, 'kit')];
    const p = song.patterns[2];
    const [bassTrack] = TRACKS_OF.bass;
    p.cells[4][bassTrack] = { note: 41, inst: bass, vol: 99, fx: '', param: 0 };
    // A cymbal on the lead's track.
    const [leadTrack] = TRACKS_OF.lead;
    p.cells[5][leadTrack] = { note: 71, inst: kit, vol: 88, fx: '', param: 0 };
    rollPart(song, indexOf(song, 'lead'));
    rollPart(song, kit);
    expect(p.cells[4][bassTrack].vol).toBe(99);
    expect(p.cells[5][leadTrack]).toMatchObject({ note: 71, inst: kit });
  });

  it('copes with a song that has been taken apart', () => {
    const song = generateSong(BAND);
    song.patterns.splice(1, 1);
    song.patterns.push(structuredClone(song.patterns[2]), emptyPattern(song.tracks.length, 32));
    song.patterns[0].cells.length = song.patterns[0].rows = 20;
    song.tracks.length = 11;
    for (const p of song.patterns) for (const row of p.cells) row.length = 11;
    song.instruments.splice(indexOf(song, 'pad'), 1);
    const own = cloneSong(song).patterns[song.patterns.length - 1];
    rollPart(song, indexOf(song, 'kit'));
    rollPart(song, indexOf(song, 'lead'));
    expect(song.patterns[song.patterns.length - 1]).toEqual(own);
    expect(song.patterns[song.patterns.length - 2].cells).toEqual(song.patterns[2].cells);
    expect(validateSong(song)).toEqual(song);
  });

  it('still works after a song has been saved, or sent as a link', async () => {
    const song = generateSong(BAND);
    const sent = await decodeSong(await encodeSong(song));
    expect(sent).toEqual(song);
    rollPart(song, indexOf(song, 'kit'));
    rollPart(sent, indexOf(sent, 'kit'));
    expect(sent).toEqual(song);
  });

  it('has no dice for songs it did not write, for a newer generator, or for the pad', () => {
    for (const { make } of SONGS) {
      const song = make();
      expect(canRollBand(song)).toBe(false);
      song.instruments.forEach((_, i) => expect(partOf(song, i)).toBeNull());
    }
    const song = generateSong(BAND);
    expect(partOf(song, indexOf(song, 'pad'))).toBeNull();
    song.recipe!.version++;
    expect(partOf(song, indexOf(song, 'kit'))).toBeNull();
    expect(rollPart(song, indexOf(song, 'kit'))).toBeNull();
  });

  it('drops a damaged recipe and keeps the song', () => {
    const song = generateSong(3);
    for (const recipe of [7, { version: 'x', seed: 1 }, { version: 1, seed: NaN }, []]) {
      expect(validateSong({ ...song, recipe }).recipe).toBeUndefined();
    }
    expect(validateSong({ ...song, recipe: { version: 1, seed: 3, rolls: { drums: -1, bass: 'x', arp: 2 } } }).recipe).toEqual({ version: 1, seed: 3, rolls: { arp: 2 } });
    const endless = validateSong({ ...song, recipe: { version: 1, seed: 3, rolls: { band: 9e15 } } });
    rollBand(endless);
    expect(endless.instruments).toHaveLength(song.instruments.length);
  });
});

describe('a new band', () => {
  it('always finds another band, however often', () => {
    for (const seed of SEEDS) {
      let { band } = makePlan(newRecipe(seed));
      for (let times = 1; times <= 20; times++) {
        const next = makePlan({ ...newRecipe(seed), rolls: { band: times } }).band;
        expect(Object.values(next).every(Boolean), `song ${seed}, band ${times}`).toBe(true);
        expect(next.lead, `song ${seed}, band ${times}`).not.toBe(band.lead);
        band = next;
      }
    }
  });

  it('changes the sounds and keeps the notes, but for the octave of the lead', () => {
    for (const seed of SEEDS) {
      const song = generateSong(seed);
      song.instruments[0].mute = true;
      const before = cloneSong(song);
      rollBand(song);
      for (const role of playing(song)) {
        const i = indexOf(song, role);
        // Only one sound is made of static.
        if (role !== 'air') expect(song.instruments[i].name, `${role} in song ${seed}`).not.toBe(before.instruments[i].name);
        if (role !== 'lead') expect(written(song, role) === written(before, role)).toBe(true);
      }
      expect(song.instruments[0].mute).toBe(true);
      const lead = (s: Song) => cellsOf(s, 'lead').flat(2).map((c) => (c.note === NOTE_OFF || c.note < 0 ? c.note : c.note % 12));
      expect(lead(song)).toEqual(lead(before));
      expect(validateSong(song)).toEqual(song);
    }
  });

  it('goes with a tune rolled afterwards', () => {
    for (const seed of SEEDS) {
      const song = generateSong(seed);
      rollBand(song);
      rollPart(song, indexOf(song, 'lead'));
      const notes = cellsOf(song, 'lead').flat(2).map((c) => c.note).filter((n) => n >= 0);
      expect(Math.max(...notes) - Math.min(...notes), `song ${seed}`).toBeLessThan(24);
    }
  });
});
