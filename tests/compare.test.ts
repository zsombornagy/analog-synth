import { beforeEach, describe, expect, it } from 'vitest';
import { compareSongs } from '../src/song/compare';
import { deleteInstrument, deletePattern, insertPattern, resizePattern, setTrackCount } from '../src/song/edit';
import { MACHINES, switchMachine } from '../src/song/machines';
import { emptyPattern, type Song } from '../src/song/types';
import { SONGS } from '../src/songs';

let song: Song;
beforeEach(() => {
  song = SONGS[0].make();
});

/** What it says about a change. */
function after(change: (s: Song) => void) {
  const changed = structuredClone(song);
  change(changed);
  return compareSongs(song, changed);
}

describe('what a change did', () => {
  it('names a cell, with what was in it and what is now', () => {
    const { text, ...place } = after((s) => Object.assign(s.patterns[0].cells[10][3], { note: 60, inst: 1, vol: 0x40, fx: 'C', param: 0x80 }));
    expect(text).toBe('Bass in Dawn, row 0A: empty → C-4 01 40 C80');
    expect(place).toEqual({ pages: ['tracker'], pattern: 0, region: { r0: 10, t0: 3, r1: 10, t1: 3 } });
  });

  it('counts the cells of a block, and says where they are', () => {
    const block = (tracks: number[]) => after((s) => [4, 5, 6].forEach((r) => tracks.forEach((t) => (s.patterns[1].cells[r][t].param = 7))));
    expect(block([3]).text).toBe('3 cells of Bass in Waking');
    expect(block([3, 4])).toMatchObject({ text: '6 cells of Waking', pattern: 1, region: { r0: 4, t0: 3, r1: 6, t1: 4 } });
  });

  it('names a knob with its values', () => {
    expect(after((s) => (s.instruments[1].patch.fS = 0.9)).text).toMatch(/^Bedrock Bass, Filter envelope: Sustain \d+ → 90$/);
    expect(after((s) => (s.instruments[1].volume = 0.25))).toMatchObject({ text: expect.stringMatching(/^Bedrock Bass: Volume \d+ → 25$/), pages: ['mixer', 'synth'], instrument: 1 });
    expect(after((s) => (s.fx.delayTime = 2)).text).toMatch(/^Tape echo: Time 1\/\S+ → 1\/2$/);
    expect(after((s) => (s.fx.age = 1)).text).toMatch(/^Master: Age \d+ → 100$/);
    expect(after((s) => s.order.splice(3, 0, ...s.order.splice(1, 1))).text).toBe('Waking moved from slot 01 to 03');
    expect(after((s) => (s.order[1] = 4)).text).toBe('the song order');
    expect(after((s) => (s.bpm = 90)).text).toBe(`the tempo, ${song.bpm} → 90`);
  });

  it('names a control as the panel of its machine does', () => {
    const drums = song.instruments.findIndex((i) => i.kind === 'drums');
    const turn = (inst: number, id: string, value: number) => after((s) => (s.instruments[inst].patch[id] = value)).text;
    expect(turn(drums, 'snareDecay', 0.8)).toMatch(/^Deep Machine, Snare: Decay \d+ ms → 800 ms$/);
    expect(turn(drums, 'kickSound', 1)).toMatch(/^Deep Machine: Kick /);
    // Bedrock shows three oscillators in one section.
    expect(turn(1, 'osc2Level', 1)).toMatch(/^Bedrock Bass, Mixer: Osc 2 \d+ → 100$/);
    // Not on its panel, but under More knobs.
    expect(turn(1, 'chorusMix', 1)).toMatch(/^Bedrock Bass, Chorus: Mix \d+ → 100$/);
  });

  it('tells a preset, another machine and mute apart', () => {
    const [bass] = song.instruments.slice(1);
    expect(after((s) => Object.assign(s.instruments[1], { name: 'Rubber', patch: { ...bass.patch, cutoff: 99, aS: 0.1 } })).text).toBe('instrument Bedrock Bass → Rubber');
    expect(after((s) => switchMachine(s.instruments[1], MACHINES[0], { name: 'New', patch: { ...bass.patch, model: 0 } })).text).toBe('Bedrock Bass from Bedrock to Cinema');
    expect(after((s) => (s.instruments[1].mute = true)).text).toBe('mute or solo of Bedrock Bass');
  });

  it('names only what was added or deleted, not what moved because of it', () => {
    expect(after((s) => deleteInstrument(s, 2)).text).toBe('instrument Horizon Arp deleted');
    expect(after((s) => s.instruments.push({ ...structuredClone(s.instruments[0]), name: 'One more' })).text).toBe('instrument One more added');
    expect(after((s) => deletePattern(s, 1))).toMatchObject({ text: 'Waking deleted', pattern: 1 });
    expect(after((s) => insertPattern(s, emptyPattern(10, 64, 'Bridge'), 0)).text).toBe('Bridge added');
    expect(after((s) => setTrackCount(s, 11)).text).toBe('a track added');
    expect(after((s) => resizePattern(s.patterns[0], 32)).text).toBe('the length of Dawn, 64 → 32 rows');
  });

  it('puts several things in one sentence, and stays where it is then', () => {
    const { text, pages } = after((s) => {
      s.instruments[1].name = 'Low';
      s.patterns[0].cells[0][3].note = 40;
      s.patterns[1].cells[0][3].note = 40;
    });
    expect(text).toBe('notes in 2 patterns, and instrument Bedrock Bass → Low');
    expect(pages).toEqual([]);
    expect(after(() => {}).text).toBe('a change without any effect');
  });
});
