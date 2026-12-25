import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { Arpeggiator } from '../src/engine/instruments/arpeggiator';
import type { InstrumentEngine } from '../src/engine/instruments/instrument';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { normalisePatch } from '../src/song/params';
import { NOTE_OFF, type Song } from '../src/song/types';
import { blankSong } from '../src/songs/blank';
import { SR, renderInstrument } from './helpers';

const UP = 1;
const patch = (more: Record<string, number> = {}) => normalisePatch('synth', { arpMode: UP, arpRate: 3, ...more });

/** An instrument that only writes down when it was asked to play what. */
function recorder() {
  let now = 0;
  const on: { note: number; at: number; vel: number }[] = [];
  const off: number[] = [];
  const bends: { semis: number; at: number }[] = [];
  const inner = {
    mods: { cutoff: 0, reso: 0, mod: 0 },
    held: [],
    activeVoices: 0,
    noteOn: (_: number, note: number, vel: number) => on.push({ note, at: now, vel }),
    noteOff: () => off.push(now),
    render: (_L: Float32Array, _R: Float32Array, _off: number, n: number) => (now += n),
    setPatch() {},
    glideTo() {},
    setBend: (_: number, semis: number) => bends.push({ semis, at: now }),
    setVelocity() {},
    allOff() {},
    songOver() {},
  } as unknown as InstrumentEngine;
  return { inner, on, off, bends };
}

/** Plays a chord while the song stands still, at 120 BPM: a sixteenth is 6000 samples. */
function played(values: Record<string, number>, chord = [60, 64, 67], seconds = 1) {
  const { inner, on, off } = recorder();
  const arp = new Arpeggiator(inner, patch(values));
  arp.follow({ playing: false, part: 0, beat: 0, perSample: 2 / SR });
  chord.forEach((note, i) => arp.noteOn(i, note, 1));
  renderInstrument(arp, seconds);
  return { notes: on.map((e) => e.note), times: on.map((e) => e.at), off, arp, on };
}

describe('arpeggio', () => {
  it('plays a held chord in order, however it was pressed', () => {
    const chord = [64, 60, 67];
    expect(played({}, chord).notes).toEqual([60, 64, 67, 60, 64, 67, 60, 64]);
    expect(played({ arpMode: 2 }, chord).notes).toEqual([67, 64, 60, 67, 64, 60, 67, 64]);
    expect(played({ arpMode: 3 }, chord).notes).toEqual([60, 64, 67, 64, 60, 64, 67, 64]);
    expect(played({ arpRange: 2 }, chord).notes).toEqual([60, 64, 67, 72, 76, 79, 60, 64]);
    expect(played({ arpMode: 3 }, [60]).notes).toEqual(Array(8).fill(60));
    // The same note on two tracks counts once.
    expect(played({}, [60, 60, 64]).notes.slice(0, 4)).toEqual([60, 64, 60, 64]);
  });

  it('plays at random without repeating itself', () => {
    const { notes } = played({ arpMode: 4 }, [60, 64, 67], 8);
    expect(new Set(notes)).toEqual(new Set([60, 64, 67]));
    notes.slice(1).forEach((n, i) => expect(n).not.toBe(notes[i]));
  });

  it('at random, starts a chord on any of its notes', () => {
    const { inner, on } = recorder();
    const arp = new Arpeggiator(inner, patch({ arpMode: 4 }));
    const first = new Map<number, number>();
    for (let i = 0; i < 150; i++) {
      const before = on.length;
      [60, 64, 67].forEach((note, ch) => arp.noteOn(ch, note, 1));
      renderInstrument(arp, 0.02);
      const { note } = on[before];
      first.set(note, (first.get(note) ?? 0) + 1);
      for (let ch = 0; ch < 3; ch++) arp.noteOff(ch);
      renderInstrument(arp, 0.02);
    }
    for (const note of [60, 64, 67]) expect(first.get(note)).toBeGreaterThan(30);
  });

  it('keeps time to the sample, and holds each note as long as asked', () => {
    const { times, off } = played({ arpGate: 0.25 });
    expect(times).toEqual([0, 6000, 12000, 18000, 24000, 30000, 36000, 42000]);
    expect(off).toEqual(times.map((t) => t + 1500));
    expect(played({ arpRate: 2 }).times.slice(0, 4)).toEqual([0, 8000, 16000, 24000]);
    // Touching notes are never let go in between.
    expect(played({ arpGate: 1 }).off).toEqual([]);
  });

  it('goes on at once when the speed is turned, also down', () => {
    for (const [from, to] of [[3, 1], [5, 0], [0, 5], [3, 2]]) {
      const { inner, on } = recorder();
      const arp = new Arpeggiator(inner, patch({ arpRate: from }));
      let beat = 0;
      const play = (seconds: number) => {
        for (let left = seconds * SR; left > 0; left -= 100) {
          arp.follow({ playing: true, part: 0, beat, perSample: 2 / SR });
          arp.render(new Float32Array(100), new Float32Array(100), 0, 100);
          beat += 200 / SR;
        }
      };
      [60, 64, 67].forEach((note, ch) => arp.noteOn(ch, note, 1));
      play(2.05);
      const before = on.length;
      arp.setPatch(patch({ arpRate: to }));
      play(2);
      // On the grid of the new speed, every step of it.
      const step = SR / 2 / [1, 2, 3, 4, 6, 8][to];
      const heard = on.slice(before).map((e) => e.at / step);
      expect(heard.length, `${from} to ${to}`).toBe(Math.floor((4.05 * SR) / step) - Math.floor((2.05 * SR) / step));
      for (const at of heard) expect(Math.abs(at - Math.round(at))).toBeLessThan(0.001);
    }
  });

  it('starts over with a new chord, but goes on when a key is added', () => {
    const { arp, on } = played({}, [60, 64, 67], 0.14);
    arp.noteOn(3, 72, 1);
    renderInstrument(arp, 0.25);
    expect(on.map((e) => e.note)).toEqual([60, 64, 67, 72]);
    for (let ch = 0; ch < 4; ch++) arp.noteOff(ch);
    renderInstrument(arp, 0.5);
    expect(on.length).toBe(4);
    [50, 53].forEach((note, i) => arp.noteOn(i, note, 1));
    renderInstrument(arp, 0.2);
    expect(on.slice(4).map((e) => e.note)).toEqual([50, 53]);
  });

  it('hands held notes over when it is switched on and off', () => {
    const synth = new PolySynth(SR, patch({ arpMode: 0, aS: 1, aR: 0.02 }));
    const arp = new Arpeggiator(synth, patch({ arpMode: 0, aS: 1, aR: 0.02 }));
    [60, 64, 67].forEach((note, i) => arp.noteOn(i, note, 1));
    arp.setBend(1, 5);
    renderInstrument(arp, 0.2);
    expect(synth.held.length).toBe(3);
    arp.setPatch(patch({ aS: 1, aR: 0.02, arpGate: 1 }));
    renderInstrument(arp, 0.2);
    expect(synth.held.length).toBe(1);
    expect(arp.held.map((h) => h.note)).toEqual([60, 64, 67]);
    expect(arp.held.map((h) => h.bend)).toEqual([0, 5, 0]);
    arp.setPatch(patch({ arpMode: 0, aS: 1, aR: 0.02 }));
    expect(synth.held.map((h) => h.note).sort()).toEqual([60, 64, 67]);
    expect(synth.held.find((h) => h.note === 64)?.bend).toBe(5);
    for (let ch = 0; ch < 3; ch++) arp.noteOff(ch);
    renderInstrument(arp, 0.5);
    expect(arp.activeVoices).toBe(0);
  });

  describe('in a song', () => {
    /** Records what the first instrument is asked to play while a song plays, in rows since the start. */
    const play = (change: (s: Song) => void, rows: number, { startRow = 0, sr = SR, live = [] as number[] } = {}) => {
      const song = blankSong();
      song.instruments[0].patch = patch({ arpRate: 3 });
      change(song);
      const engine = new Engine(sr, song);
      const { inner, on, bends } = recorder();
      const strip = (engine as unknown as { strips: { engine: InstrumentEngine }[] }).strips[0];
      strip.engine = new Arpeggiator(inner, song.instruments[0].patch);
      const row = (sr * 60) / song.bpm / song.lpb;
      engine.play('pattern', 0, 0, startRow);
      live.forEach((note, i) => strip.engine.noteOn(9000 + i, note, 1));
      const n = Math.round(rows * row) - 10;
      for (let done = 0; done < n; done += 128) {
        const k = Math.min(128, n - done);
        engine.render(new Float32Array(k), new Float32Array(k), k);
      }
      const at = (e: { at: number }) => Math.round((e.at / row) * 100) / 100;
      return { heard: on.map((e) => ({ note: e.note, row: at(e) })), on, bends };
    };
    const perform = (...args: Parameters<typeof play>) => play(...args).heard;
    const put = (s: Song, row: number, notes: number[]) =>
      notes.forEach((note, t) => Object.assign(s.patterns[0].cells[row][t], { note, inst: 0 }));

    it('plays the chords of the tracks, each from its lowest note', () => {
      const heard = perform((s) => {
        s.bpm = 97;
        put(s, 0, [60, 64, 67]);
        put(s, 4, [57, 60, 64]);
        put(s, 8, [NOTE_OFF, NOTE_OFF, NOTE_OFF]);
      }, 12);
      expect(heard.map((h) => h.note)).toEqual([60, 64, 67, 60, 57, 60, 64, 57]);
      heard.forEach((h, i) => expect(h.row).toBeCloseTo(i, 1));
    });

    it('stays on the beat through a change of tempo, and when it starts in the middle', () => {
      const change = (s: Song) => {
        s.instruments[0].patch = patch({ arpRate: 1 });
        put(s, 0, [60]);
        put(s, 8, [62]);
        Object.assign(s.patterns[0].cells[4][3], { inst: 0, fx: 'F', param: 60 });
      };
      expect(perform(change, 4).map((h) => h.row)).toEqual([0, 2]);
      expect(perform(change, 4, { startRow: 8 }).map((h) => h.row)).toEqual([0, 2]);
    });

    it('plays a note that comes between two steps at once, and then finds the beat', () => {
      const heard = perform((s) => {
        s.instruments[0].patch = patch({ arpRate: 0 });
        put(s, 1, [60]);
        put(s, 11, [62]);
      }, 16);
      // From row 11 the next beat is too close to play again.
      expect(heard.map((h) => h.row)).toEqual([1, 4, 8, 11]);
    });

    it('plays nothing extra when a chord ends or changes, at any tempo', () => {
      for (const sr of [44100, 48000]) {
        for (const bpm of [60, 72, 97, 108, 120, 144, 157, 180]) {
          const heard = perform((s) => {
            s.bpm = bpm;
            put(s, 0, [60, 64, 67]);
            put(s, 4, [57, 60, 65]);
            put(s, 8, [NOTE_OFF, NOTE_OFF, NOTE_OFF]);
          }, 10, { sr });
          expect(heard.map((h) => h.note), `${bpm} BPM at ${sr}`).toEqual([60, 64, 67, 60, 57, 60, 65, 57]);
        }
      }
    });

    it('goes on through a loop shorter than its steps', () => {
      const short = (s: Song) => {
        s.instruments[0].patch = patch({ arpRate: 0 });
        s.patterns[0].rows = 2;
        s.patterns[0].cells.length = 2;
      };
      expect(perform(short, 8, { live: [60, 64, 67] })).toEqual([{ note: 60, row: 0 }, { note: 64, row: 2 }, { note: 67, row: 4 }, { note: 60, row: 6 }]);
    });

    it('starts each note where a slide has got to', () => {
      const { on, bends } = play((s) => {
        put(s, 0, [60]);
        Object.assign(s.patterns[0].cells[0][0], { fx: '1', param: 0x10 });
      }, 3);
      expect(on.length).toBe(3);
      expect(on.slice(1).map((e) => bends.find((b) => b.at === e.at)?.semis)).toEqual([5, 10]);
    });

    it('leaves the old chord on the row where a new one begins, even if some of its notes come late', () => {
      const late = (delays: number[]) =>
        perform((s) => {
          put(s, 0, [60, 64, 67]);
          put(s, 4, [57, 60, 65]);
          delays.forEach((param, t) => param && Object.assign(s.patterns[0].cells[4][t], { fx: 'D', param }));
        }, 7).slice(4);
      expect(late([0, 1, 2])).toEqual([{ note: 57, row: 4 }, { note: 60, row: 5 }, { note: 65, row: 6 }]);
      // All of it behind the beat.
      expect(late([1, 1, 1])).toEqual([{ note: 57, row: 4.17 }, { note: 60, row: 5 }, { note: 65, row: 6 }]);
    });
  });
});
