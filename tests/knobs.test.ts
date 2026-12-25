import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { compareSongs } from '../src/song/compare';
import { knobFor, knobsOf } from '../src/song/knobs';
import { decodeSong, encodeSong } from '../src/song/link';
import { MACHINES } from '../src/song/machines';
import { fromNorm } from '../src/song/param-spec';
import { defaultPatch } from '../src/song/params';
import { KNOB_COMMANDS, type Song } from '../src/song/types';
import { validateSong } from '../src/song/validate';
import { blankSong } from '../src/songs/blank';
import { SR, allFinite, songWith } from './helpers';

const put = (s: Song, row: number, track: number, cell: Partial<Song['patterns'][0]['cells'][0][0]>) => Object.assign(s.patterns[0].cells[row][track], cell);

/** A held note on the bass. */
const held = (f: (s: Song) => void = () => {}) => songWith(blankSong(), (s) => {
  put(s, 0, 0, { note: 40, inst: 1, vol: 100 });
  f(s);
});

function play(engine: Engine, seconds: number) {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const [l, r] = [new Float32Array(128), new Float32Array(128)];
  for (let pos = 0; pos < n; pos += 128) {
    engine.render(l, r, 128);
    L.set(l.subarray(0, Math.min(128, n - pos)), pos);
  }
  return L;
}

function sound(song: Song, seconds = 1) {
  const engine = new Engine(SR, song);
  engine.bypassMaster = true;
  engine.play('pattern', 0, 0);
  return play(engine, seconds);
}

describe('effect commands for knobs of your choice', () => {
  it('turn the knob as a hand would', () => {
    for (const [id, title] of [['drive', 'Filter'], ['aA', 'Amp envelope'], ['delaySend', 'Output'], ['volume', 'Output']]) {
      const turned = held((s) => {
        s.instruments[1].knobs = { E: id };
        put(s, 0, 0, { fx: 'E', param: 0xcc });
      });
      const found = knobFor(turned.instruments[1], 'E')!;
      expect(found.title).toBe(title);
      const value = fromNorm(found.spec, 0.8);
      const byHand = held((s) => {
        if (id in s.instruments[1].patch) s.instruments[1].patch[id] = value;
        else Object.assign(s.instruments[1], { [id]: value });
      });
      const [a, b] = [sound(turned), sound(byHand)];
      expect(a.some((v, i) => Math.abs(v - b[i]) > 1e-6), id).toBe(false);
      expect(a, id).not.toEqual(sound(held()));
    }
  });

  it('do nothing while no knob is chosen, or one that this machine does not have', () => {
    const usual = sound(held());
    expect(sound(held((s) => put(s, 0, 0, { fx: 'E', param: 200 })))).toEqual(usual);
    const other = held((s) => {
      s.instruments[1].knobs = { E: 'kickDecay' };
      put(s, 0, 0, { fx: 'E', param: 200 });
    });
    expect(sound(other)).toEqual(usual);
  });

  it('turn the knobs of the drums', () => {
    const drums = (f: (s: Song) => void) => songWith(blankSong(), (s) => {
      put(s, 0, 0, { note: 60, inst: 3, vol: 100 });
      f(s);
    });
    const long = sound(drums((s) => {
      s.instruments[3].knobs = { Z: 'kickDecay' };
      put(s, 0, 0, { fx: 'Z', param: 0xff });
    }));
    expect(long).toEqual(sound(drums((s) => (s.instruments[3].patch.kickDecay = 1.5))));
  });

  it('let go of the knob when the song stops, and also of one that is turned by hand meanwhile', () => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'cutoff', X: 'volume' };
      put(s, 0, 0, { fx: 'E', param: 0 });
      put(s, 1, 1, { inst: 1, fx: 'X', param: 0 });
    });
    const engine = new Engine(SR, song);
    engine.play('pattern', 0, 0);
    play(engine, 0.5);
    expect(engine.settings.mods[1].turned).toEqual({ E: 0, X: 0 });
    engine.setPatch(1, { ...song.instruments[1].patch, cutoff: 9000 });
    expect(Math.max(...play(engine, 0.3).slice(SR * 0.2).map(Math.abs))).toBeLessThan(0.01);
    engine.stop();
    play(engine, 5);
    expect(engine.settings.mods[1].turned).toEqual({});
    engine.liveNoteOn(1, 0, 40, 0.8);
    const after = play(engine, 0.5);
    const fresh = new Engine(SR, held((s) => (s.instruments[1].patch.cutoff = 9000)));
    play(fresh, 0.1);
    fresh.liveNoteOn(1, 0, 40, 0.8);
    const level = (x: Float32Array) => Math.sqrt(x.reduce((sum, v) => sum + v * v, 0) / x.length);
    expect(level(after) / level(play(fresh, 0.5))).toBeCloseTo(1, 0);
  });

  it('go on where they were in another engine', () => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'cutoff' };
      put(s, 0, 0, { fx: 'E', param: 30 });
    });
    const first = new Engine(SR, song);
    first.play('pattern', 0, 0);
    play(first, 0.5);
    const second = new Engine(SR, structuredClone(song));
    second.play('pattern', 0, 0, first.seq.row, structuredClone(first.settings));
    expect(second.settings).toEqual(first.settings);
  });

  it('change the volume without a click', () => {
    const jumps = (x: Float32Array) => x.reduce((most, v, i) => (i ? Math.max(most, Math.abs(v - x[i - 1])) : 0), 0);
    const song = (fx: boolean) => held((s) => {
      s.instruments[1].knobs = { E: 'volume' };
      s.instruments[1].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, cutoff: 18000, vintage: 0, lfoPitch: 0 };
      if (fx) for (let row = 2; row < 16; row++) put(s, row, 1, { inst: 1, fx: 'E', param: row % 2 ? 0 : 0xb3 });
    });
    expect(jumps(sound(song(true), 2))).toBeLessThan(jumps(sound(song(false), 2)) * 3);
  });

  it('can turn every knob of every machine to both ends', () => {
    for (const { kind, model } of MACHINES) {
      const inst = { ...blankSong().instruments[0], kind, patch: { ...defaultPatch(kind), ...(model !== undefined && { model }) } };
      const ids = knobsOf(inst).flatMap(({ specs }) => specs.map((s) => s.id));
      expect(new Set(ids).size).toBe(ids.length);
      const song = songWith(blankSong(), (s) => {
        s.instruments = [inst];
        s.patterns[0].cells.forEach((cells, row) => {
          Object.assign(cells[0], { inst: 0, note: row % 4 ? -1 : 48 + (row % 12), fx: 'E', param: row % 2 ? 255 : 0 });
        });
      });
      const engine = new Engine(SR, song);
      engine.play('pattern', 0, 0);
      for (const id of ids) {
        song.instruments[0].knobs = { E: id };
        expect(allFinite(play(engine, 0.25)), `${kind} ${model} ${id}`).toBe(true);
      }
    }
  });

  it('are kept in files and links, and cleaned', async () => {
    const song = held((s) => (s.instruments[1].knobs = { E: 'drive', Z: 'volume' }));
    expect(validateSong(structuredClone(song)).instruments[1].knobs).toEqual({ E: 'drive', Z: 'volume' });
    expect((await decodeSong(await encodeSong(song))).instruments[1].knobs).toEqual({ E: 'drive', Z: 'volume' });
    const odd = held((s) => (s.instruments[1].knobs = { E: 'voiceMode', X: 'constructor', Y: 5, W: 'drive' } as never));
    expect(validateSong(odd).instruments[1]).not.toHaveProperty('knobs');
  });

  it('are named by undo', () => {
    const before = held((s) => (s.instruments[1].knobs = { E: 'drive' }));
    const after = songWith(before, (s) => (s.instruments[1].knobs = { E: 'aR' }));
    expect(compareSongs(before, after)).toMatchObject({ text: `${before.instruments[1].name}: E turns Drive → Release`, pages: ['synth'] });
    expect(KNOB_COMMANDS).toEqual(['E', 'X', 'Y', 'Z']);
  });
});
