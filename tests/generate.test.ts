import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { renderSeconds } from '../src/engine/offline';
import { Engine } from '../src/engine/engine';
import { songSeconds } from '../src/song/song';
import { validateSong } from '../src/song/validate';
import type { Song } from '../src/song/types';
import { generateSong, newSeed } from '../src/songs/generate';
import { chooseGroove } from '../src/songs/generate/drums';
import { Dice } from '../src/songs/generate/dice';
import { MOODS } from '../src/songs/generate/harmony';
import { alike, title } from '../src/songs/generate/names';
import { GENERATOR, ROWS, makePlan, newRecipe, styleFor } from '../src/songs/generate/plan';
import { STYLES, hasKick, type StyleId } from '../src/songs/generate/styles';
import { T_AIR, T_ARP, T_BASS, T_KICK } from '../src/songs/generate/tracks';
import { opensAt } from '../src/songs/generate/twists';
import { SR, allFinite, peak } from './helpers';

const songs = Array.from({ length: 150 }, (_, i) => ({ seed: i + 1, song: generateSong(i + 1) }));

/** Every pair of held notes a semitone apart, or an octave and a semitone, that lasts longer than a passing moment. */
function sour(song: Song): string[] {
  const found: string[] = [];
  const held = song.tracks.map((t, i) => [t.name, i] as const).filter(([name]) => /Pad|Bass|Lead|Keys|Left|Bells|Drone/.test(name));
  for (const p of song.patterns) {
    const on = new Map<string, number>();
    const rubbing = new Map<string, number>();
    for (const [r, row] of p.cells.entries()) {
      for (const [name, t] of held) {
        if (row[t].note >= 0) on.set(name, row[t].note);
        else if (row[t].note === -2) on.delete(name);
      }
      const notes = [...on];
      notes.forEach(([a, x], i) => notes.slice(i + 1).forEach(([b, y]) => {
        const pair = `${a} and ${b}`;
        const apart = Math.abs(x - y);
        const rows = apart === 1 || apart === 13 ? (rubbing.get(pair) ?? 0) + 1 : 0;
        rubbing.set(pair, rows);
        if (rows === 6) found.push(`${pair} in ${p.name}, row ${r}`);
      }));
    }
  }
  return found;
}

describe('generated songs', () => {
  it('are the same each time for the same number, and different for others', () => {
    expect(generateSong(7)).toEqual(generateSong(7));
    expect(new Set(songs.map(({ song }) => JSON.stringify(song.patterns))).size).toBe(songs.length);
  });

  it('are what this version of the generator has always written', () => {
    // If this fails, songs people kept would get parts that do not fit when they roll the dice. Raise GENERATOR, then put
    // the new fingerprint here.
    const notes = songs.map(({ song }) => [song.bpm, song.instruments.map((i) => i.name), song.patterns.map((p) => p.cells)]);
    expect([GENERATOR, createHash('sha256').update(JSON.stringify(notes)).digest('hex').slice(0, 16)]).toEqual([3, '5fd8c6b1e345c140']);
  });

  it('do not get titles like the ones just before', () => {
    expect(alike('Mare Nubium', 'Mare Imbrium')).toBe(true);
    expect(alike('Channel 7', 'Channel 12')).toBe(true);
    expect(alike('Before the Others Wake', 'The Long Way Round')).toBe(false);
    const titles: string[] = [];
    for (let i = 0; i < 100; i++) {
      const { title } = generateSong(newSeed(titles.slice(-20)));
      expect(titles.slice(-20).filter((other) => alike(other, title)), title).toEqual([]);
      titles.push(title);
    }
  });

  it('get titles of many kinds, in letters that the headline font has', () => {
    const titles = Array.from({ length: 2000 }, (_, seed) => title(new Dice(seed, 'title'), 66 + (seed % 60), MOODS[seed % MOODS.length].name));
    expect(titles.filter((t) => !/^[\u0020-\u00ff]{2,28}$/.test(t))).toEqual([]);
    expect(new Set(titles).size).toBeGreaterThan(500);
    const share = (pattern: RegExp) => titles.filter((t) => pattern.test(t)).length / titles.length;
    expect(share(/^\S+$/)).toBeGreaterThan(0.5);
    expect(share(/\d/)).toBeLessThan(0.15);
  });

  it('are valid as they are', () => {
    for (const { seed, song } of songs) expect(validateSong(song), `song ${seed}`).toEqual(song);
  });

  it('last between two and four minutes', () => {
    for (const { seed, song } of songs) {
      expect(songSeconds(song), `song ${seed}`).toBeGreaterThan(120);
      expect(songSeconds(song), `song ${seed}`).toBeLessThan(240);
    }
  });

  it('never hold two notes that rub', () => {
    for (const { seed, song } of songs) expect(sour(song), `song ${seed}`).toEqual([]);
  });

  it('have a melody without leaps nobody could sing', () => {
    for (const { seed, song } of songs) {
      const lead = song.tracks.findIndex((t) => t.name === 'Lead');
      for (const p of song.patterns) {
        const notes = p.cells.map((row) => row[lead].note).filter((n) => n >= 0);
        notes.forEach((n, i) => i && expect(Math.abs(n - notes[i - 1]), `song ${seed}, ${p.name}`).toBeLessThan(12));
      }
    }
  });

  it('take the risks that their plan says', () => {
    const used = new Set<string>();
    for (const { seed, song } of songs) {
      const { twists, sections } = makePlan(newRecipe(seed));
      const open = opensAt(sections);
      const notes = (pattern: number, from: number, to: number, tracks = song.tracks.map((_, t) => t)) =>
        song.patterns[pattern].cells.slice(from, to).flatMap((row) => tracks.filter((t) => row[t].note >= 0)).length;
      if (twists.has('stop')) expect(notes(open - 1, ROWS - 8, ROWS), `song ${seed}`).toBe(0);
      if (twists.has('late drums')) {
        expect(notes(open, 0, 32, [T_KICK, T_BASS]), `song ${seed}`).toBe(0);
        expect(notes(open, 32, ROWS, [T_KICK, T_BASS]), `song ${seed}`).toBeGreaterThan(0);
      }
      const tempos = song.patterns[song.patterns.length - 1].cells.map((row) => row[T_AIR]).filter((c) => c.fx === 'F').map((c) => c.param);
      expect(tempos.length, `song ${seed}`).toBe(twists.has('slowing') ? 8 : 0);
      if (tempos.length) expect(tempos[7] / song.bpm, `song ${seed}`).toBeCloseTo(2 / 3, 1);
      const stutters = song.patterns.some((p) => p.cells.some((row) => row[T_ARP].fx === 'R'));
      expect(stutters, `song ${seed}`).toBe(twists.has('stutter'));
      twists.forEach((t) => used.add(t));
    }
    expect(used.size).toBe(9);
  });

  it('have nothing in them that is never heard', () => {
    for (const { seed, song } of songs) {
      const played = new Set(song.patterns.flatMap((p) => p.cells.flat()).filter((c) => c.note >= 0).map((c) => c.inst));
      expect(played.size, `song ${seed}`).toBe(song.instruments.length);
    }
  });

  it('come in every style, about as often as planned', () => {
    const count = new Map<StyleId, number>();
    for (let seed = 0; seed < 4000; seed++) count.set(styleFor(seed).id, (count.get(styleFor(seed).id) ?? 0) + 1);
    const shares = STYLES.reduce((sum, s) => sum + s.share, 0);
    for (const { id, share } of STYLES) expect(count.get(id)! / 4000, id).toBeCloseTo(share / shares, 1);
    expect(new Set(songs.map(({ seed }) => styleFor(seed).id)).size).toBe(STYLES.length);
  });

  it('have a kick only in a band, and no drums where the style has none', () => {
    for (const { seed, song } of songs) {
      const style = styleFor(seed);
      const struck = (name: number) => song.patterns.some((p) => p.cells.some((row) => row.some((c) => c.note % 12 === name && c.note >= 0 && song.instruments[c.inst]?.role === 'kit')));
      expect(struck(0), `song ${seed}`).toBe(hasKick(style));
      expect(song.instruments.some((i) => i.kind === 'drums'), `song ${seed}`).toBe(style.drumTracks.length > 0);
    }
  });

  it('have the second voice below the tune', () => {
    let together = 0;
    for (const { seed, song } of songs.filter((s) => styleFor(s.seed).second === 'voice')) {
      const [lead, bells] = ['Lead', 'Bells'].map((name) => song.tracks.findIndex((t) => t.name === name));
      for (const { cells, name } of song.patterns) for (const row of cells) {
        if (row[lead].note < 0 || row[bells].note < 0) continue;
        together++;
        expect(row[bells].note, `song ${seed}, ${name}`).toBeLessThan(row[lead].note);
      }
    }
    expect(together).toBeGreaterThan(50);
  });

  it('are found in the style that was asked for', () => {
    for (const style of STYLES) for (let i = 0; i < 10; i++) expect(styleFor(newSeed([], (s) => s === style)).id).toBe(style.id);
  });

  it('do not play a kick on every beat when it would drag', () => {
    const slow = Array.from({ length: 200 }, (_, i) => chooseGroove(76, new Dice(i, 'groove')).name);
    expect(slow).not.toContain('Night drive');
  });

  it.each(STYLES.map((s) => s.id))('play cleanly at their loudest (%s)', (id) => {
    const seed = songs.find((s) => styleFor(s.seed).id === id)!.seed;
    const song = generateSong(seed);
    const e = new Engine(SR, song);
    e.play('song', song.patterns.findIndex((p) => p.name === 'Open'), 0);
    const [L, R] = renderSeconds(e, 6);
    expect(allFinite(L) && allFinite(R)).toBe(true);
    expect(peak(L)).toBeGreaterThan(0.1);
    expect(peak(L)).toBeLessThanOrEqual(1);
    expect(peak(R)).toBeLessThanOrEqual(1);
  });
});
