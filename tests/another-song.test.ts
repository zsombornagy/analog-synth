import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { defaultPatch } from '../src/song/params';
import type { Song } from '../src/song/types';
import { blankSong } from '../src/songs/blank';
import { SR, peak, songWith } from './helpers';

const BLOCK = 128;

/** The next seconds of the left side. */
function play(engine: Engine, seconds: number): Float32Array {
  const L = new Float32Array(Math.ceil((seconds * SR) / BLOCK) * BLOCK);
  const R = new Float32Array(L.length);
  for (let i = 0; i < L.length; i += BLOCK) engine.render(L.subarray(i, i + BLOCK), R.subarray(i, i + BLOCK), BLOCK);
  return L;
}

/** The pitch of a plain tone, from the times it goes up through zero. */
function pitch(x: Float32Array): number {
  const ups: number[] = [];
  for (let i = 1; i < x.length; i++) if (x[i - 1] < 0 && x[i] >= 0) ups.push(i - x[i] / (x[i] - x[i - 1]));
  return ((ups.length - 1) * SR) / (ups[ups.length - 1] - ups[0]);
}

/** A song whose second instrument is a plain tone with only echoes or a hall. */
const tone = (f: (s: Song) => void) =>
  songWith(blankSong(), (s) => {
    Object.assign(s.fx, { tape: 0, age: 0, delayWow: 0, delayFeedback: 0.6, reverbMod: 0 });
    Object.assign(s.instruments[1], { delaySend: 0, reverbSend: 0 });
    s.instruments[1].patch = { ...defaultPatch('synth'), osc1Wave: 3, osc2Level: 0, noiseLevel: 0, vintage: 0, chorus: 0, cutoff: 6000, aS: 1, aR: 0.01 };
    f(s);
  });

/** An engine in which a tone of 440 Hz has just ended. */
function rung(song: Song): Engine {
  const engine = new Engine(SR, song);
  engine.bypassMaster = true;
  engine.liveNoteOn(1, 0, 69, 0.8);
  play(engine, 2);
  engine.liveNoteOff(1, 0);
  play(engine, 0.1);
  engine.stop();
  return engine;
}

describe('opening another song', () => {
  const slow = tone((s) => {
    s.bpm = 90;
    s.fx.delayTime = 0.75;
    s.instruments[1].delaySend = 1;
  });
  const fast = tone((s) => {
    s.bpm = 140;
    s.fx.delayTime = 0.5;
  });

  it('does not bend the echoes of the one before, which fade out', () => {
    const engine = rung(slow);
    engine.setSong(fast, { another: true });
    for (let i = 0; i < 3; i++) {
      const echo = play(engine, 0.1);
      expect(peak(echo)).toBeGreaterThan(0.01);
      expect(Math.abs(pitch(echo) - 440)).toBeLessThan(2);
    }
    play(engine, 0.4);
    expect(peak(play(engine, 1))).toBeLessThan(0.0001);
  });

  it('still bends them when the knob is turned, as a tape does', () => {
    const engine = rung(slow);
    engine.setSong(songWith(slow, (s) => (s.fx.delayTime = 0.5)));
    expect(Math.abs(pitch(play(engine, 0.1)) - 440)).toBeGreaterThan(50);
  });

  it('leaves the sound of a note that rings as it was', () => {
    const long = (octave: number) => tone((s) => Object.assign(s.instruments[1].patch, { aR: 3, osc1Oct: octave }));
    const engine = rung(long(0));
    engine.setSong(long(1), { another: true });
    expect(Math.abs(pitch(play(engine, 0.2)) - 440)).toBeLessThan(2);
  });

  it('keeps a key that is held down, until it is let go', () => {
    const engine = new Engine(SR, slow);
    engine.bypassMaster = true;
    engine.liveNoteOn(1, 0, 69, 0.8);
    play(engine, 0.2);
    engine.setSong(fast, { another: true });
    play(engine, 1);
    expect(peak(play(engine, 0.1))).toBeGreaterThan(0.05);
    engine.liveNoteOff(1, 0);
    play(engine, 0.5);
    expect(peak(play(engine, 0.1))).toBeLessThan(0.001);
  });

  it('lets nothing of the one before be heard after a pause, however long opening takes', () => {
    for (const wait of [0, 0.01, 0.05]) {
      const engine = rung(slow);
      engine.paused = true;
      play(engine, 0.1);
      // As the app does it.
      engine.stop();
      engine.paused = false;
      const meanwhile = play(engine, wait);
      engine.setSong(fast, { another: true });
      expect(peak(meanwhile)).toBeLessThan(0.0001);
      expect(peak(play(engine, 0.5))).toBeLessThan(0.0001);
    }
  });

  it('lets nothing of the one before be heard if a call had stopped the sound', () => {
    const engine = rung(slow);
    // Nothing is rendered in between.
    engine.paused = true;
    engine.stop();
    engine.paused = false;
    engine.setSong(fast, { another: true });
    expect(peak(play(engine, 0.5))).toBeLessThan(0.0001);
  });

  it('keeps a key that is held down through a pause', () => {
    const engine = rung(slow);
    engine.liveNoteOn(1, 0, 69, 0.8);
    engine.paused = true;
    play(engine, 0.1);
    engine.stop();
    engine.paused = false;
    engine.setSong(fast, { another: true });
    expect(peak(play(engine, 0.5))).toBeGreaterThan(0.05);
  });

  it('ends soon also when many are opened quickly', () => {
    const engine = rung(slow);
    for (let i = 0; i < 6; i++) {
      engine.setSong(i % 2 ? slow : fast, { another: true });
      play(engine, 0.05);
    }
    play(engine, 0.7);
    expect(peak(play(engine, 0.2))).toBeLessThan(0.0001);
  });
});
