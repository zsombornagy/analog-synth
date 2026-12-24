import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { firstSound } from '../src/presets/factory';
import { decodeSong, encodeSong } from '../src/song/link';
import { MACHINES, machineOf, switchMachine } from '../src/song/machines';
import { SYNTH_PARAMS } from '../src/song/params';
import { cloneSong, validateSong } from '../src/song/song';
import type { Song } from '../src/song/types';
import { SONGS } from '../src/songs';
import { PANELS, SPECS, moreSections } from '../src/ui/synth/layout';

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

  it('hand over without a click while a song plays', () => {
    const sr = 48000;
    const song = firstLight();
    song.instruments[0].solo = true;
    const engine = new Engine(sr, cloneSong(song));
    engine.bypassMaster = true;
    engine.play('song', 0, 0);
    const second = (count = 1) => {
      const out = new Float32Array(sr * count);
      engine.render(out, new Float32Array(out.length), out.length);
      return out;
    };
    const steepest = (x: Float32Array) => x.reduce((most, v, i) => (i ? Math.max(most, Math.abs(v - x[i - 1])) : most), 0);
    const held = second(3);
    switchTo(song, 0, 'heartbeat');
    // Nothing new is played, so all that is heard is the old machine going.
    engine.stop();
    engine.setSong(cloneSong(song));
    const after = second();
    expect(Math.abs(after[0] - held[held.length - 1])).toBeLessThan(0.02);
    expect(steepest(after)).toBeLessThan(steepest(held.subarray(-sr)) * 1.5);
  });
});
