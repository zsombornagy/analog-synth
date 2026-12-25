import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { normalisePatch } from '../src/song/params';
import { NOTE_OFF, type Cell, type Song } from '../src/song/types';
import { blankSong } from '../src/songs/blank';
import { SR, rms } from './helpers';

/** A song whose first instrument is this synth, without glides, with these cells on its first track. */
function songOf(cells: Record<number, Partial<Cell>>, patch: Record<string, number> = {}): Song {
  const song = blankSong();
  Object.assign(song.instruments[0], { kind: 'synth', patch: normalisePatch('synth', patch) });
  for (const [row, cell] of Object.entries(cells)) Object.assign(song.patterns[0].cells[Number(row)][0], { inst: 0, ...cell });
  return song;
}

const rowLength = (song: Song) => (SR * 60) / song.bpm / song.lpb;

function run(engine: Engine, rows: number) {
  for (let left = Math.round(rows * rowLength(engine.song)); left > 0; left -= 128) {
    const n = Math.min(128, left);
    engine.render(new Float32Array(n), new Float32Array(n), n);
  }
}

/** The keys of the first instrument after each of so many rows. */
function watch(song: Song, rows: number) {
  const engine = new Engine(SR, song);
  engine.play('pattern', 0, 0);
  run(engine, 0.5);
  return Array.from({ length: rows }, () => {
    const keys = engine.takeKeys()[0];
    run(engine, 1);
    return keys;
  });
}

describe('the keys a song plays', () => {
  it('stay down for as long as the note does, and are struck once', () => {
    const keys = watch(songOf({ 0: { note: 60 }, 2: { note: 64 }, 3: { note: NOTE_OFF } }), 4);
    expect(keys.map((k) => k.down)).toEqual([[60], [60], [64], []]);
    expect(keys.map((k) => k.struck)).toEqual([[60], [], [64], []]);
  });

  it('are the same however the synth shares out its voices', () => {
    for (const voiceMode of [0, 1, 2]) for (const model of [1, 4]) {
      expect(watch(songOf({ 0: { note: 60 } }, { model, voiceMode, unison: 4 }), 1)[0]).toEqual({ down: [60], struck: [60], bent: [] });
    }
  });

  it('are only the ones that sound, on a synth that plays one note at a time', () => {
    const song = songOf({ 0: { note: 36 } }, { voiceMode: 2 });
    Object.assign(song.patterns[0].cells[1][1], { note: 48, inst: 0 });
    Object.assign(song.patterns[0].cells[2][1], { note: NOTE_OFF });
    expect(watch(song, 3).map((k) => k.down)).toEqual([[36], [48], [36]]);
  });

  it('include a note that is over before anyone looks, and drums', () => {
    const cut = watch(songOf({ 1: { note: 60, fx: 'K', param: 1 } }), 3);
    expect(cut[1]).toEqual({ down: [], struck: [60], bent: [] });
    const drums = songOf({ 0: { note: 62 }, 1: { note: 62 } });
    Object.assign(drums.instruments[0], { kind: 'drums', patch: normalisePatch('drums', {}) });
    expect(watch(drums, 3)).toEqual([{ down: [], struck: [62], bent: [] }, { down: [], struck: [62], bent: [] }, { down: [], struck: [], bent: [] }]);
  });

  it('follow a slide, and show every note of a broken chord', () => {
    const slide = watch(songOf({ 0: { note: 60 }, 1: { fx: '1', param: 0x10 } }), 4);
    expect(slide[0].down).toEqual([60]);
    // Twelve ticks further, each a semitone.
    expect(slide[3].down).toEqual([72]);
    const chord = watch(songOf({ 0: { note: 60, fx: '0', param: 0x47 } }), 2);
    expect(new Set([...chord[0].bent, ...chord[1].bent])).toEqual(new Set([60, 64, 67]));
    // It is struck only once.
    expect(chord.map((k) => k.struck)).toEqual([[60], []]);
  });

  it('are the steps of an arpeggio, not the chord that is held', () => {
    const engine = new Engine(SR, songOf({}, { arpMode: 1, arpRate: 3, arpGate: 0.9 }));
    for (const note of [60, 64]) engine.liveNoteOn(0, note, note, 1);
    const seen: number[][] = [];
    for (let i = 0; i < 4; i++) {
      engine.render(new Float32Array(3000), new Float32Array(3000), 3000);
      seen.push(engine.takeKeys()[0].struck);
    }
    expect(seen.flat().slice(0, 2)).toEqual([60, 64]);
  });

  it('leave out what someone plays live, and what is muted', () => {
    const song = songOf({ 0: { note: 60 } });
    const engine = new Engine(SR, song);
    engine.liveNoteOn(0, 72, 72, 1);
    engine.play('pattern', 0, 0);
    run(engine, 0.5);
    expect(engine.takeKeys()[0]).toEqual({ down: [60], struck: [60], bent: [] });
    song.instruments[0].mute = true;
    expect(engine.takeKeys()[0]).toEqual({ down: [], struck: [], bent: [] });
  });

  it('sound on when only one of two people lets go of the same note', () => {
    const engine = new Engine(SR, songOf({}, { aS: 1, aR: 0.01 }));
    const loudness = () => {
      const [L, R] = [new Float32Array(SR / 4), new Float32Array(SR / 4)];
      engine.render(L, R, L.length);
      return rms(L, L.length / 2);
    };
    const theirs = 128 + 60;
    engine.liveNoteOn(0, 60, 60, 1);
    engine.liveNoteOn(0, theirs, 60, 1);
    expect(loudness()).toBeGreaterThan(0.001);
    engine.liveNoteOff(0, theirs);
    expect(loudness()).toBeGreaterThan(0.001);
    engine.liveNoteOff(0, 60);
    loudness();
    expect(engine.voiceCount).toBe(0);
    // Nor does either of them light up as the song's.
    expect(engine.takeKeys()[0]).toEqual({ down: [], struck: [], bent: [] });
  });
});
