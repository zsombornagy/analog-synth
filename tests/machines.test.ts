import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { firstSound } from '../src/presets/factory';
import { decodeSong, encodeSong } from '../src/song/link';
import { MACHINES, keptSound, machineOf, switchMachine } from '../src/song/machines';
import { MODEL_START, SYNTH_PARAMS, normalisePatch, type Patch } from '../src/song/params';
import { cloneSong } from '../src/song/song';
import { validateSong } from '../src/song/validate';
import type { Song } from '../src/song/types';
import { SONGS } from '../src/songs';
import { SongLibrary } from '../src/state/song-library';
import { PANELS, SPECS, addedBy, moreSections } from '../src/ui/synth/layout';

const machine = (id: string) => MACHINES.find((m) => m.id === id)!;
const switchTo = (song: Song, index: number, id: string) => switchMachine(song.instruments[index], machine(id), firstSound(machine(id)));
const firstLight = () => SONGS[0].make();
const BASS = 1;

describe('machines', () => {
  it('each start with a sound of their own', () => {
    for (const m of MACHINES) expect(machineOf(firstSound(m)).id).toBe(m.id);
  });

  it('give an instrument back as it was, and leave the notes and the mixer alone', () => {
    const song = firstLight();
    song.instruments[BASS].patch.cutoff = 432;
    const before = cloneSong(song);
    for (const id of ['heartbeat', 'colossus', 'bedrock']) switchTo(song, BASS, id);
    const { shelf, ...bass } = song.instruments[BASS];
    expect(bass).toEqual(before.instruments[BASS]);
    expect(Object.keys(shelf!).sort()).toEqual(['colossus', 'heartbeat']);
    expect(song.patterns).toEqual(before.patterns);
  });

  it('do not share knobs between the instrument and what is kept', () => {
    const song = firstLight();
    switchTo(song, BASS, 'reverie');
    song.instruments[BASS].patch.cutoff = 99;
    expect(firstSound(machine('reverie')).patch.cutoff).not.toBe(99);
  });

  it('keep their sounds in a saved song, but not in a link', async () => {
    const song = firstLight();
    switchTo(song, BASS, 'heartbeat');
    expect(validateSong(JSON.parse(JSON.stringify(song)))).toEqual(song);
    const linked = await decodeSong(await encodeSong(song));
    expect(linked.instruments[BASS].kind).toBe('drums');
    expect(linked.instruments[BASS].shelf).toBeUndefined();
  });

  it('survive a made-up shelf in a file', () => {
    const song = firstLight() as unknown as { instruments: { shelf?: unknown }[] };
    song.instruments[0].shelf = 'x';
    song.instruments[1].shelf = { bedrock: { name: 'Itself' }, nothing: {}, horizon: null, cinema: { name: 5, patch: { model: 4, cutoff: 'high' } } };
    const [first, second] = validateSong(song).instruments;
    expect(first.shelf).toBeUndefined();
    expect(Object.keys(second.shelf!)).toEqual(['cinema']);
    expect(second.shelf!.cinema.name).toBe('Cinema');
    expect(second.shelf!.cinema.patch.model).toBe(0);
  });

  it.each(MACHINES.filter((m) => m.kind === 'synth').map((m) => m.id))('%s has every control once, on its panel or under More knobs', (id) => {
    const ids = [...PANELS[id], ...moreSections(id)].flatMap((s) => s.ids);
    expect(ids.every((i) => SPECS[i])).toBe(true);
    expect([...ids].sort()).toEqual(SYNTH_PARAMS.map((p) => p.id).filter((i) => i !== 'model').sort());
  });

  it('open their own link as the song it came from', async () => {
    const library = new SongLibrary(null, null);
    const song = firstLight();
    switchTo(song, BASS, 'heartbeat');
    const id = library.add(song);
    expect(library.add(await decodeSong(await encodeSong(song)))).toBe(id);
    // A file with something else on the shelf is another song.
    switchTo(song, BASS, 'reverie');
    switchTo(song, BASS, 'heartbeat');
    expect(library.add(song)).not.toBe(id);
  });

  describe('in the middle of a song', () => {
    const sr = 48000;
    const start = (change: (song: Song) => void = () => {}) => {
      const song = firstLight();
      song.instruments[0].solo = true;
      change(song);
      const engine = new Engine(sr, cloneSong(song));
      engine.bypassMaster = true;
      const second = (count = 1) => {
        const [L, R] = [new Float32Array(sr * count), new Float32Array(sr * count)];
        engine.render(L, R, L.length);
        return { L, R };
      };
      return { song, engine, second };
    };
    const steepest = (x: Float32Array) => x.reduce((most, v, i) => (i ? Math.max(most, Math.abs(v - x[i - 1])) : most), 0);
    const peak = (x: Float32Array) => x.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

    it.each(['heartbeat', 'bedrock', 'reverie', 'cinema'])('go to %s without a click', (id) => {
      const { song, engine, second } = start();
      engine.play('song', 0, 0);
      const held = second(3).L;
      switchTo(song, 0, id);
      // The new one is made silent, so all that is heard is the old machine going.
      if (id !== 'heartbeat') Object.assign(song.instruments[0].patch, { osc1Level: 0, osc2Level: 0, subLevel: 0, noiseLevel: 0 });
      else engine.stop();
      engine.setSong(cloneSong(song));
      const after = second().L;
      expect(Math.abs(after[0] - held[held.length - 1])).toBeLessThan(0.02);
      expect(steepest(after)).toBeLessThan(steepest(held.subarray(-sr)) * 1.5);
    });

    it('take over held notes, and let go of them', () => {
      const { song, engine, second } = start();
      for (const note of [48, 55, 60]) engine.liveNoteOn(0, note, note, 0.8);
      second();
      switchTo(song, 0, 'reverie');
      Object.assign(song.instruments[0].patch, { aS: 1, aR: 0.05 });
      engine.setSong(cloneSong(song));
      second();
      expect(engine.voiceCount).toBe(3);
      expect(peak(second().L)).toBeGreaterThan(0.01);
      for (const note of [48, 55, 60]) engine.liveNoteOff(0, note);
      second();
      expect(engine.voiceCount).toBe(0);
    });

    it('keep the pan and filter that the song has set', () => {
      const { song, engine, second } = start((s) => Object.assign(s.patterns[s.order[0]].cells[0][0], { fx: 'P', param: 0 }));
      engine.play('song', 0, 0);
      second();
      switchTo(song, 0, 'reverie');
      engine.setSong(cloneSong(song));
      const { L, R } = second();
      expect(peak(R.subarray(sr / 10))).toBeLessThan(peak(L) * 0.2);
    });

    it('stay silent when they were muted', () => {
      const { song, engine, second } = start((s) => Object.assign(s.instruments[0], { solo: false, mute: true }));
      for (const inst of song.instruments) inst.mute = true;
      for (const inst of song.instruments) inst.reverbSend = inst.delaySend = 0;
      engine.setSong(cloneSong(song));
      engine.liveNoteOn(0, 60, 60, 1);
      second(2);
      switchTo(song, 0, 'heartbeat');
      song.instruments[0].mute = false;
      engine.setSong(cloneSong(song));
      expect(peak(second().L)).toBeLessThan(0.0001);
    });
  });
});

describe('the ribbon', () => {
  it('marks a machine with a sound of your own, not one that was only looked at', () => {
    const song = firstLight();
    const marked = () => MACHINES.filter((m) => keptSound(song.instruments[BASS], m, firstSound(m))).map((m) => m.id);
    song.instruments[BASS].patch.cutoff = 432;
    for (const { id } of MACHINES) switchTo(song, BASS, id);
    expect(machineOf(song.instruments[BASS]).id).toBe('heartbeat');
    expect(marked()).toEqual(['bedrock']);
    switchTo(song, BASS, 'cinema');
    song.instruments[BASS].patch.cutoff = 432;
    switchTo(song, BASS, 'reverie');
    expect(marked()).toEqual(['cinema', 'bedrock']);
    // Also after it was saved and opened again.
    song.instruments = validateSong(JSON.parse(JSON.stringify(song)))!.instruments;
    expect(marked()).toEqual(['cinema', 'bedrock']);
  });
});

describe('what a sound uses besides its panel', () => {
  it('names a filter that is not the one of the machine, as the panel may not work with it', () => {
    const notes = (patch: Partial<Patch>) => addedBy(moreSections('colossus'), normalisePatch('synth', { model: 2, ...MODEL_START[2], drive: 0, lfoPitch: 0, ...patch }));
    expect(notes({}).filter((n) => /filter/.test(n))).toEqual([]);
    expect(notes({ filterType: 3 })).toContain('the Twin 12 filter');
  });
});
