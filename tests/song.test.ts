import { describe, expect, it } from 'vitest';
import { decodeSong, encodeSong } from '../src/song/link';
import { noteName, parseNote } from '../src/song/notes';
import { FX_PARAMS, STRIP_PARAMS } from '../src/song/mix-params';
import { fromNorm, toNorm } from '../src/song/param-spec';
import { DRUM_PARAMS, SYNTH_PARAMS, normalisePatch } from '../src/song/params';
import { placeAt, songSeconds, tempoAt } from '../src/song/song';
import { validateSong } from '../src/song/validate';
import { EMPTY, NOTE_OFF } from '../src/song/types';
import { ALL_SONGS, SONGS } from '../src/songs';
import { blankSong } from '../src/songs/blank';

describe('notes', () => {
  it('names and parses notes the tracker way', () => {
    expect(noteName(60)).toBe('C-4');
    expect(noteName(61)).toBe('C#4');
    expect(noteName(NOTE_OFF)).toBe('===');
    expect(noteName(EMPTY)).toBe('···');
    for (let n = 12; n < 120; n++) expect(parseNote(noteName(n))).toBe(n);
    expect(parseNote('Bb3')).toBe(58);
  });
});

describe('params', () => {
  it('knob positions round-trip through every curve', () => {
    for (const s of SYNTH_PARAMS) {
      for (const t of [0, 0.25, 0.5, 1]) {
        const v = fromNorm(s, t);
        expect(v).toBeGreaterThanOrEqual(s.min - 1e-9);
        expect(v).toBeLessThanOrEqual(s.max + 1e-9);
        if (s.curve !== 'int') expect(toNorm(s, v)).toBeCloseTo(t, 6);
      }
    }
  });

  it('every knob says what it does', () => {
    // The voices and the drum sounds are chosen by name, from buttons.
    const knobs = [...SYNTH_PARAMS, ...DRUM_PARAMS, ...Object.values(FX_PARAMS), ...Object.values(STRIP_PARAMS)];
    const silent = knobs.filter((p) => !p.help && p.id !== 'model' && p.id !== 'volume' && !p.id.endsWith('Sound')).map((p) => p.id);
    expect(silent).toEqual([]);
  });

  it('normalisePatch fills gaps and clamps junk', () => {
    const p = normalisePatch('synth', { cutoff: 1e9, resonance: Number.NaN, model: 2.7 });
    expect(p.cutoff).toBe(18000);
    expect(p.resonance).toBe(0.2);
    expect(p.model).toBe(3);
    expect(Object.keys(p).length).toBe(SYNTH_PARAMS.length);
  });
});

describe('songs', () => {
  it('every built-in song and a new song survive a save and load unchanged', () => {
    for (const s of [...ALL_SONGS.map((d) => d.make()), blankSong()]) {
      const back = validateSong(JSON.parse(JSON.stringify(s)));
      expect(back).toEqual(s);
    }
  });

  it('the built-in songs are listed by their own titles and come out the same every time', () => {
    for (const d of ALL_SONGS) {
      expect(d.make().title).toBe(d.title);
      expect(d.make()).toEqual(d.make());
    }
  });

  it('the three-piece suite shares one motif, changed the same way each time', () => {
    // Pitches of a track in one pattern, in order.
    const line = (demo: number, pattern: string, track: string) => {
      const s = SONGS[demo].make();
      const t = s.tracks.findIndex((x) => x.name === track);
      return s.patterns.find((p) => p.name === pattern)!.cells.map((r) => r[t].note).filter((n) => n >= 0);
    };
    const [A, Eb, E, D, G, B] = ['A-3', 'D#4', 'E-4', 'D-4', 'G-3', 'B-3'].map(parseNote);
    expect(line(1, 'Nobody', 'Piano')).toEqual([A, E, D, G]);
    expect(line(2, 'Closer', 'Reed')).toEqual([A, Eb, D, G]);
    expect(line(3, 'Left On', 'Piano').slice(0, 4)).toEqual([A, E, D, B]);
  });

  it.each(ALL_SONGS)('every pattern of "$title" starts the sounds it holds, so the song can start anywhere', ({ make }) => {
    const s = make();
    const sustains = (inst: number) => s.instruments[inst].kind === 'synth' && s.instruments[inst].patch.aS > 0.2;
    const held = s.tracks.map(() => -1);
    const hanging: string[] = [];
    // Twice round, since the song loops.
    for (const p of [...s.order, ...s.order].map((i) => s.patterns[i])) {
      held.forEach((inst, t) => {
        if (inst >= 0 && sustains(inst) && p.cells[0][t].note === EMPTY) hanging.push(`${p.name}: ${s.tracks[t].name}`);
      });
      for (const row of p.cells) row.forEach((c, t) => {
        if (c.note >= 0) held[t] = c.inst;
        else if (c.note === NOTE_OFF || (c.fx === 'K' && c.param === 0)) held[t] = -1;
      });
    }
    expect([...new Set(hanging)]).toEqual([]);
  });

  it('counts tempo changes in the length of a song, but not those on a muted track', () => {
    const s = blankSong();
    Object.assign(s, { bpm: 100, lpb: 4, order: [0, 0] });
    Object.assign(s.patterns[0].cells[32][0], { fx: 'F', param: 50 });
    // 32 rows at 100 BPM, and the other 96 at 50: a tempo stays until the next one.
    expect(songSeconds(s)).toBeCloseTo(32 * 0.15 + 96 * 0.3, 6);
    expect(songSeconds(s, { order: 0, row: 40 })).toBeCloseTo(32 * 0.15 + 8 * 0.3, 6);
    // The other way round, and what the tempo is there.
    expect(placeAt(s, 32 * 0.15 + 8 * 0.3 + 0.1)).toEqual({ order: 0, row: 40 });
    expect(placeAt(s, -5)).toEqual({ order: 0, row: 0 });
    expect(placeAt(s, 9999)).toEqual({ order: s.order.length - 1, row: 63 });
    expect(tempoAt(s, { order: 0, row: 40 })).toBeCloseTo(tempoAt(s, { order: 0, row: 10 }) / 2, 6);
    expect(songSeconds(s, { order: 1, row: 0 })).toBeCloseTo(32 * 0.15 + 32 * 0.3, 6);
    s.tracks[0].mute = true;
    expect(songSeconds(s)).toBeCloseTo(128 * 0.15, 6);
  });

  it('repairs a damaged song file instead of failing', () => {
    const s = JSON.parse(JSON.stringify(SONGS[0].make()));
    s.patterns[0].cells[0][0] = { note: 'loud', inst: 99, vol: 900, fx: 'W', param: -4 };
    s.patterns[1].rows = 9999;
    s.order = [0, 42, -1];
    s.bpm = 'fast';
    s.fx.delayTime = 0;
    const back = validateSong(s);
    expect(back.patterns[0].cells[0][0]).toEqual({ note: EMPTY, inst: EMPTY, vol: 127, fx: '', param: 0 });
    expect(back.patterns[1].rows).toBe(256);
    expect(back.order).toEqual([0, back.patterns.length - 1, 0]);
    expect(back.bpm).toBe(100);
    expect(back.fx.delayTime).toBe(0.25);
  });

  it.each(ALL_SONGS)('"$title" fits in a share link and comes back unchanged', async ({ make }) => {
    const text = await encodeSong(make());
    expect(text).toMatch(/^[\w-]+$/);
    expect(text.length).toBeLessThan(16_000);
    expect(await decodeSong(text)).toEqual(make());
  });

  it('refuses a link that does not hold a song', async () => {
    await expect(decodeSong('bm90LWEtc29uZw')).rejects.toThrow();
  });

  it('rejects things that are not songs', () => {
    expect(() => validateSong(null)).toThrow();
    expect(() => validateSong({ hello: 1 })).toThrow();
  });
});
