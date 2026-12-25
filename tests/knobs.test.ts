import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { compareSongs } from '../src/song/compare';
import { deleteInstrument } from '../src/song/edit';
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

  const loudest = (x: Float32Array) => x.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

  it('do not bring a chord back that was faded out, when the song stops or starts again', () => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'volume' };
      s.instruments[1].patch.aR = 2;
      put(s, 2, 1, { inst: 1, fx: 'E', param: 0 });
    });
    const faded = () => {
      const engine = new Engine(SR, structuredClone(song));
      engine.bypassMaster = true;
      engine.song.fx.reverbDecay = 0.3;
      engine.play('pattern', 0, 0);
      expect(loudest(play(engine, 0.2))).toBeGreaterThan(0.05);
      play(engine, 2);
      return engine;
    };
    const stopped = faded();
    stopped.stop();
    expect(loudest(play(stopped, 1))).toBeLessThan(0.01);
    // A key that is pressed now is heard, and the old chord with it is not.
    stopped.liveNoteOn(1, 0, 40, 0.8);
    expect(loudest(play(stopped, 0.3))).toBeGreaterThan(0.05);
    const again = faded();
    again.play('pattern', 0, 0, 8);
    expect(loudest(play(again, 0.3))).toBeLessThan(0.01);
  });

  it('stay with their instrument when another one is deleted, and when that is undone', () => {
    const song = held((s) => {
      s.instruments[2] = structuredClone(s.instruments[1]);
      s.instruments[1].knobs = s.instruments[2].knobs = { E: 'volume' };
      put(s, 0, 2, { note: 52, inst: 2, vol: 100 });
      put(s, 0, 1, { inst: 1, fx: 'E', param: 0 });
      put(s, 0, 3, { inst: 2, fx: 'E', param: 200 });
    });
    const engine = new Engine(SR, song);
    engine.play('pattern', 0, 0);
    play(engine, 0.3);
    const fewer = structuredClone(song);
    deleteInstrument(fewer, 0);
    engine.setSong(fewer, { instruments: [null, 0, 1, 2] });
    expect(engine.settings.mods.map(({ turned }) => turned)).toEqual([{ E: 0 }, { E: 200 / 255 }, {}]);
    // The notes that sound can still be ended by the song.
    expect(engine.voiceCount).toBeGreaterThan(1);
    engine.setSong(structuredClone(song), { instruments: [1, 2, 3] });
    expect(engine.settings.mods.map(({ turned }) => turned)).toEqual([{}, { E: 0 }, { E: 200 / 255 }, {}]);
    engine.stop();
    play(engine, 6);
    expect(engine.voiceCount).toBe(0);
  });

  it('leave the keys alone that someone holds down', () => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'volume' };
      s.instruments[1].patch = defaultPatch('synth');
      put(s, 1, 1, { inst: 1, fx: 'E', param: 0 });
      put(s, 40, 0, { note: 45, inst: 1, vol: 100 });
    });
    const engine = new Engine(SR, song);
    engine.play('pattern', 0, 0);
    engine.liveNoteOn(1, 0, 60, 0.8);
    play(engine, 1);
    // Heard again when the song starts over and nothing new covers it.
    engine.play('pattern', 0, 0, 40);
    play(engine, 0.1);
    expect(engine.voiceCount).toBeGreaterThan(1);
    engine.stop();
    play(engine, 6);
    expect(loudest(play(engine, 0.3))).toBeGreaterThan(0.02);
    engine.liveNoteOff(1, 0);
    play(engine, 5);
    expect(engine.voiceCount).toBe(0);
  });

  it('give way to the hand once the song has stopped', () => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'volume', X: 'cutoff' };
      s.instruments[1].patch.aR = 8;
      put(s, 0, 1, { inst: 1, fx: 'E', param: 0 });
      put(s, 0, 2, { inst: 1, fx: 'X', param: 0 });
    });
    const engine = new Engine(SR, song);
    engine.play('pattern', 0, 0);
    play(engine, 0.5);
    engine.stop();
    expect(loudest(play(engine, 0.2))).toBeLessThan(0.01);
    const louder = structuredClone(song);
    louder.instruments[1].volume = 0.9;
    engine.setSong(louder);
    engine.setPatch(1, { ...louder.instruments[1].patch, cutoff: 9000 });
    expect(loudest(play(engine, 0.3))).toBeGreaterThan(0.05);
  });

  it('do not bring back the room of the drums either', () => {
    const song = songWith(blankSong(), (s) => {
      s.instruments[3].knobs = { E: 'volume' };
      s.instruments[3].patch.drumRoom = 1;
      s.instruments[3].reverbSend = s.instruments[3].delaySend = 0;
      put(s, 0, 0, { note: 62, inst: 3, vol: 127 });
      put(s, 1, 0, { inst: 3, fx: 'E', param: 0 });
      // Starts the instrument over, with next to nothing to hear.
      put(s, 8, 0, { inst: 3, fx: 'P', param: 128 });
    });
    const engine = new Engine(SR, song);
    engine.bypassMaster = true;
    engine.play('pattern', 0, 0);
    play(engine, 0.2);
    engine.play('pattern', 0, 0, 8);
    expect(loudest(play(engine, 0.2))).toBeLessThan(0.001);
  });

  it('are heard by the arpeggio on the same row', () => {
    const length = (param: number) => {
      const song = held((s) => {
        s.instruments[1].knobs = { E: 'arpGate' };
        Object.assign(s.instruments[1].patch, { arpMode: 1, arpGate: 0.5 });
        put(s, 4, 1, { inst: 1, fx: 'E', param });
      });
      return sound(song, 2);
    };
    // The sound splits where the shorter note ends, well before the next step.
    const [short, long] = [length(0), length(0xc0)];
    const beat = (60 / blankSong().bpm) * SR;
    const row = Math.round((beat / blankSong().lpb) * 4);
    const parted = short.findIndex((v, i) => Math.abs(v - long[i]) > 1e-4);
    expect(parted - row).toBeGreaterThan(0);
    expect(parted - row).toBeLessThan(beat / 16);
  });

  it('move gently on an instrument that came during the song', () => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'sine1' };
      s.instruments[1].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, cutoff: 2000, vintage: 0, lfoPitch: 0, aA: 0.05 };
      put(s, 1, 0, { note: 40, inst: 1, vol: 100 });
      put(s, 3, 1, { inst: 1, fx: 'E', param: 0xb3 });
    });
    const fewer = songWith(song, (s) => (s.instruments.length = 1));
    const engine = new Engine(SR, fewer);
    engine.bypassMaster = true;
    engine.play('pattern', 0, 0);
    play(engine, 0.02);
    engine.setSong(song);
    const heard = play(engine, 1);
    expect(clicks(heard)).toBeLessThan(loudest(heard) * 0.005);
  });

  it('fades an instrument that is deleted while it sounds', () => {
    const song = held((s) => {
      s.instruments[0].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, cutoff: 2000, vintage: 0, lfoPitch: 0 };
      s.instruments[0].reverbSend = s.instruments[0].delaySend = 0;
      Object.assign(s.patterns[0].cells[0][0], { note: -1, inst: -1 });
    });
    const engine = new Engine(SR, song);
    engine.bypassMaster = true;
    engine.liveNoteOn(0, 0, 50, 0.8);
    // A whole number of blocks, so that the rest follows on it.
    const first = play(engine, (190 * 128) / SR);
    const fewer = structuredClone(song);
    deleteInstrument(fewer, 0);
    engine.setSong(fewer, { instruments: [null, 0, 1, 2] });
    const rest = play(engine, 0.1);
    const heard = new Float32Array([...first.slice(-4800), ...rest]);
    expect(clicks(heard)).toBeLessThan(loudest(heard) * 0.01);
    expect(loudest(rest.slice(1000))).toBe(0);
  });

  /** An instrument that the song has faded out, and which rings on for long. */
  const fadedOut = (f: (s: Song) => void = () => {}) => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'volume' };
      s.instruments[1].patch = { ...defaultPatch('synth'), aR: 8 };
      s.instruments[1].delaySend = s.instruments[1].reverbSend = 0;
      put(s, 1, 1, { inst: 1, fx: 'E', param: 0 });
      f(s);
    });
    const engine = new Engine(SR, song);
    engine.bypassMaster = true;
    engine.play('pattern', 0, 0);
    play(engine, 0.5);
    return { song, engine };
  };

  it('are not undone by opening another song', () => {
    const { song, engine } = fadedOut();
    engine.stop();
    engine.setSong(songWith(song, (s) => {
      s.instruments[1].volume = 0.9;
      delete s.instruments[1].knobs;
    }), { another: true });
    expect(loudest(play(engine, 0.5))).toBeLessThan(0.001);
  });

  it('are not undone by another machine, with a key held down', () => {
    const { song, engine } = fadedOut((s) => (s.instruments[1].patch.aA = 0.001));
    engine.liveNoteOn(1, 0, 90, 0.01);
    engine.stop();
    const other = songWith(song, (s) => Object.assign(s.instruments[1].patch, { model: 2, aA: 5, a2A: 5 }));
    engine.setSong(other);
    expect(loudest(play(engine, 0.06))).toBeLessThan(0.01);
  });

  it('stay for what rings of an arpeggio, with a key held down', () => {
    const { engine } = fadedOut((s) => Object.assign(s.instruments[1].patch, { arpMode: 1, aS: 1 }));
    engine.liveNoteOn(1, 0, 60, 0.8);
    engine.stop();
    play(engine, 0.1);
    expect(engine.settings.mods[1].turned).toEqual({});
    expect(loudest(play(engine, 0.3))).toBeLessThan(0.01);
  });

  /** How much there is above 4 kHz, which a low sine has nothing of. */
  const clicks = (x: Float32Array) => {
    const a = Math.exp((-2 * Math.PI * 4000) / SR);
    let most = 0;
    const low = [0, 0, 0, 0];
    x.forEach((v, n) => {
      for (let i = 0; i < 4; i++) {
        low[i] = v + (low[i] - v) * a;
        v -= low[i];
      }
      // The filter needs a moment if the sound is cut out of a longer one.
      if (n > 500) most = Math.max(most, Math.abs(v));
    });
    return most;
  };

  it.each(['volume', 'osc1Level', 'sine1', 'subLevel', 'chorusMix'])('turn %s without a click', (id) => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: id };
      s.instruments[1].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, cutoff: 2000, vintage: 0, lfoPitch: 0, aA: 0.05, chorus: 1, spread: 0 };
      for (let row = 2; row < 16; row++) put(s, row, 1, { inst: 1, fx: 'E', param: row % 2 ? 0 : 0xb3 });
    });
    const heard = sound(song, 2);
    expect(clicks(heard)).toBeLessThan(loudest(heard) * 0.005);
  });

  it('do not click any more than the pan does', () => {
    const song = held((s) => {
      s.instruments[1].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, cutoff: 2000, vintage: 0, lfoPitch: 0, aA: 0.05 };
      for (let row = 2; row < 16; row++) put(s, row, 1, { inst: 1, fx: 'P', param: row % 2 ? 0 : 255 });
    });
    const heard = sound(song, 2);
    expect(clicks(heard)).toBeLessThan(loudest(heard) * 0.005);
  });

  it.each(['the hand', 'the end of the song'])('go back without a click by %s', (by) => {
    const song = held((s) => {
      s.instruments[1].knobs = { E: 'sine1' };
      s.instruments[1].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, cutoff: 2000, vintage: 0, lfoPitch: 0, aA: 0.05, aS: 1, aR: 12, osc1Level: 0.2, sine1: 0.8 };
      put(s, 0, 1, { inst: 1, fx: 'E', param: 0 });
      // To the right, and this listens on the left.
      if (by !== 'the hand') put(s, 0, 2, { inst: 1, fx: 'P', param: 255 });
    });
    const engine = new Engine(SR, song);
    engine.bypassMaster = true;
    engine.play('pattern', 0, 0);
    if (by !== 'the hand') engine.liveNoteOn(1, 0, 40, 0.8);
    const before = play(engine, (190 * 128) / SR);
    if (by === 'the hand') {
      engine.stop();
      engine.setPatch(1, { ...song.instruments[1].patch, sine1: 0.81 });
    } else {
      song.instruments[1].patch.aR = 0.01;
      engine.setPatch(1, song.instruments[1].patch);
      engine.stop();
    }
    const heard = new Float32Array([...before.slice(-4800), ...play(engine, 0.3)]);
    expect(loudest(heard.slice(9600))).toBeGreaterThan(0.05);
    expect(clicks(heard)).toBeLessThan(loudest(heard) * 0.01);
  });

  it('turn the drive of the drums without a click', () => {
    const song = (turned: boolean) => songWith(blankSong(), (s) => {
      put(s, 0, 0, { note: 60, inst: 3, vol: 120 });
      s.instruments[3].knobs = { E: 'drumDrive' };
      s.instruments[3].patch.kickDecay = 1.5;
      if (turned) for (let row = 2; row < 8; row++) put(s, row, 1, { inst: 3, fx: 'E', param: row % 2 ? 0 : 255 });
    });
    const tail = (x: Float32Array) => x.slice(SR * 0.2);
    expect(clicks(tail(sound(song(true))))).toBeLessThan(clicks(tail(sound(song(false)))) * 3);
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
