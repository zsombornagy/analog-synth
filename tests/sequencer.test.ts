import { describe, expect, it } from 'vitest';
import { Engine } from '../src/engine/engine';
import { TapeDelay } from '../src/engine/fx/delay';
import { renderSeconds, renderSong } from '../src/engine/offline';
import { Sequencer, type SeqSink } from '../src/engine/sequencer';
import { emptyCell, NOTE_OFF, type Song } from '../src/song/types';
import { ALL_SONGS, SONGS } from '../src/songs';
import { blankSong } from '../src/songs/blank';
import { songSeconds } from '../src/song/song';
import { SR, allFinite, onset, peak, songWith } from './helpers';

type Ev = [string, number, ...number[]];

/** Runs the sequencer tick by tick, recording what it asks for, with the tick it happened on. */
function record(song: Song, ticks: number): Ev[] {
  const events: Ev[] = [];
  let tick = 0;
  const sink: SeqSink = {
    noteComing() {},
    noteOn: (i, ch, note, vel) => events.push(['on', tick, i, ch, note, Math.round(vel * 127)]),
    noteOff: (i, ch) => events.push(['off', tick, i, ch]),
    glideTo: (i, ch, note) => events.push(['glide', tick, i, ch, note]),
    setBend: (i, ch, semis) => events.push(['bend', tick, i, ch, semis]),
    setVelocity: (i, ch, v) => events.push(['vel', tick, i, ch, Math.round(v * 127)]),
    setMod: (i, kind, v) => events.push([`mod:${kind}`, tick, i, v]),
    turnKnob: (i, command, at) => events.push([`knob:${command}`, tick, i, at]),
  };
  const seq = new Sequencer(SR, song, sink);
  seq.start('pattern', 0, 0);
  for (tick = 0; tick < ticks; tick++) seq.doTick();
  return events;
}

const base = () =>
  songWith(blankSong(), (s) => {
    s.tpr = 6;
  });

describe('sequencer', () => {
  it('plays notes on their rows, with velocity from the volume column', () => {
    const s = songWith(base(), (s) => {
      Object.assign(s.patterns[0].cells[0][0], { note: 60, inst: 0, vol: 0x40 });
      Object.assign(s.patterns[0].cells[4][0], { note: NOTE_OFF });
    });
    const ev = record(s, 6 * 8);
    expect(ev).toContainEqual(['on', 0, 0, 0, 60, 0x40]);
    expect(ev).toContainEqual(['off', 24, 0, 0]);
  });

  it('goes on in the same slot when the slots are moved', () => {
    const s = songWith(base(), (s) => {
      s.patterns = [0, 1, 2].map(() => ({ ...structuredClone(s.patterns[0]), rows: 4 }));
      s.order = [1, 2, 1, 0];
    });
    const nothing = () => {};
    const sink: SeqSink = { noteOn: nothing, noteOff: nothing, noteComing: nothing, glideTo: nothing, setBend: nothing, setVelocity: nothing, setMod: nothing, turnKnob: nothing };
    for (const mode of ['song', 'pattern'] as const) {
      const seq = new Sequencer(SR, s, sink);
      seq.start(mode, 0, 1, 2);
      seq.doTick();
      // The first slot now comes after the third, which plays the same pattern.
      seq.setSong({ ...s, order: [2, 1, 1, 0] }, { slots: [2, 0, 1, 3] });
      expect([seq.order, seq.pattern, seq.row], mode).toEqual([2, 1, 2]);
      // Another pattern in a slot is not a move.
      seq.setSong({ ...s, order: [2, 1, 0, 0] });
      expect([seq.order, seq.pattern], mode).toEqual([2, mode === 'song' ? 0 : 1]);
    }
  });

  it('lets go of held notes when it jumps to another part', () => {
    const s = songWith(base(), (s) => Object.assign(s.patterns[0].cells[0][2], { note: 60, inst: 1 }));
    const released: number[][] = [];
    const nothing = () => {};
    const seq = new Sequencer(SR, s, {
      noteOn: nothing, noteComing: nothing, glideTo: nothing, setBend: nothing, setVelocity: nothing, setMod: nothing, turnKnob: nothing,
      noteOff: (inst, ch) => released.push([inst, ch]),
    });
    seq.start('song', 0, 0);
    seq.doTick();
    seq.start('song', 0, 0, 8);
    expect(released).toEqual([[1, 2]]);
    expect(seq.playing).toBe(true);
  });

  it('delays, cuts, retriggers and arpeggiates', () => {
    const s = songWith(base(), (s) => {
      Object.assign(s.patterns[0].cells[0][0], { note: 60, inst: 0, fx: 'D', param: 3 });
      Object.assign(s.patterns[0].cells[1][1], { note: 62, inst: 0, fx: 'K', param: 2 });
      Object.assign(s.patterns[0].cells[2][2], { note: 64, inst: 0, fx: 'R', param: 2 });
      Object.assign(s.patterns[0].cells[3][3], { note: 48, inst: 0, fx: '0', param: 0x37 });
    });
    const ev = record(s, 6 * 5);
    expect(ev.find((e) => e[0] === 'on' && e[3] === 0)?.[1]).toBe(3);
    expect(ev).toContainEqual(['off', 8, 0, 1]);
    expect(ev.filter((e) => e[0] === 'on' && e[3] === 2).map((e) => e[1])).toEqual([12, 14, 16]);
    expect(ev.filter((e) => e[0] === 'bend' && e[3] === 3).map((e) => e[4])).toEqual([3, 7, 0, 3, 7, 0]);
  });

  it('glides with G and sets instrument mods with C, Q, M and P', () => {
    const s = songWith(base(), (s) => {
      Object.assign(s.patterns[0].cells[0][0], { note: 60, inst: 1 });
      Object.assign(s.patterns[0].cells[1][0], { note: 65, fx: 'G', param: 4 });
      Object.assign(s.patterns[0].cells[2][0], { fx: 'C', param: 0x40 });
      Object.assign(s.patterns[0].cells[3][0], { fx: 'P', param: 0xff });
    });
    const ev = record(s, 6 * 4);
    expect(ev).toContainEqual(['glide', 6, 1, 0, 65]);
    expect(ev).toContainEqual(['mod:cutoff', 12, 1, -2]);
    expect(ev).toContainEqual(['mod:pan', 18, 1, 1]);
  });

  it('silences muted tracks and plays only soloed ones', () => {
    const s = songWith(base(), (s) => {
      Object.assign(s.patterns[0].cells[0][0], { note: 60, inst: 0 });
      Object.assign(s.patterns[0].cells[0][1], { note: 62, inst: 0 });
      s.tracks[1].solo = true;
    });
    const ev = record(s, 6);
    expect(ev.filter((e) => e[0] === 'on').map((e) => e[3])).toEqual([1]);
  });

  it('follows the order list and loops the song', () => {
    const s = songWith(base(), (s) => {
      s.patterns.push(structuredClone(s.patterns[0]));
      s.patterns[0].rows = 2;
      s.patterns[1].rows = 2;
      Object.assign(s.patterns[1].cells[0][0], { note: 70, inst: 0 });
      s.order = [0, 1];
    });
    const positions: number[] = [];
    const seq = new Sequencer(SR, s, { noteOn() {}, noteOff() {}, glideTo() {}, noteComing() {}, setBend() {}, setVelocity() {}, setMod() {}, turnKnob() {} });
    seq.onRow = (p) => positions.push(p.pattern * 10 + p.row);
    seq.start('song', 0, 0);
    for (let i = 0; i < 6 * 6; i++) seq.doTick();
    expect(positions).toEqual([0, 1, 10, 11, 0, 1]);
  });
});

describe('mute and solo in the mixer', () => {
  /** The bass and the drums, each on a track of its own. */
  const duo = (f: (s: Song) => void) => songWith(blankSong(), (s) => {
    s.fx.reverbDecay = 0.3;
    s.fx.age = 0;
    s.instruments.forEach((i) => ((i.delaySend = 0), (i.reverbSend = 0)));
    Object.assign(s.patterns[0].cells[0][0], { note: 36, inst: 1 });
    for (let r = 0; r < 16; r += 2) Object.assign(s.patterns[0].cells[r][1], { note: 60, inst: 3 });
    f(s);
  });
  const play = (s: Song) => {
    const e = new Engine(SR, s);
    e.bypassMaster = true;
    e.play('pattern', 0, 0);
    return { e, sound: renderSeconds(e, 1)[0] };
  };

  it('leaves out a muted instrument, and all but the soloed ones', () => {
    const drums = play(duo((s) => (s.patterns[0].cells[0][0] = emptyCell()))).sound;
    expect(peak(drums)).toBeGreaterThan(0.01);
    expect(play(duo((s) => (s.instruments[1].mute = true))).sound).toEqual(drums);
    expect(play(duo((s) => (s.instruments[3].solo = true))).sound).toEqual(drums);
    expect(peak(play(duo((s) => Object.assign(s.instruments[3], { solo: true, mute: true }))).sound)).toBe(0);
  });

  it('needs the track as well', () => {
    expect(peak(play(duo((s) => ((s.instruments[3].solo = true), (s.tracks[1].mute = true)))).sound)).toBe(0);
  });

  it('brings a held note back when it is switched off, without a click', () => {
    const held = duo((s) => s.patterns[0].cells.forEach((row) => (row[1] = emptyCell())));
    const { e } = play(held);
    const step = (x: Float32Array) => x.reduce((most, v, i) => (i ? Math.max(most, Math.abs(v - x[i - 1])) : 0), 0);
    const usual = step(renderSeconds(e, 0.5)[0]);
    e.setSong(songWith(held, (s) => (s.instruments[1].mute = true)));
    const off = renderSeconds(e, 0.2)[0];
    expect(step(off)).toBeLessThan(usual * 1.5);
    expect(peak(off.subarray(SR * 0.01))).toBe(0);
    e.setSong(held);
    const on = renderSeconds(e, 0.2)[0];
    expect(step(on)).toBeLessThan(usual * 1.5);
    expect(peak(on)).toBeGreaterThan(0.01);
  });
});

describe('engine timing', () => {
  it('starts a note on the exact sample of its row', () => {
    const s = songWith(blankSong(), (s) => {
      s.bpm = 120;
      s.fx.reverbDecay = 0.3;
      s.fx.age = 0;
      s.instruments.forEach((i) => ((i.delaySend = 0), (i.reverbSend = 0)));
      s.instruments[0].patch = { ...s.instruments[0].patch, aA: 0.001 };
      Object.assign(s.patterns[0].cells[8][0], { note: 60, inst: 3, vol: 0x7f }); // kick on row 8
    });
    const e = new Engine(SR, s);
    e.play('pattern', 0, 0);
    const [L] = renderSeconds(e, 1.5);
    // 120 BPM, 4 rows per beat: a row lasts 0.125 s, so row 8 starts at 1.0 s.
    const at = onset(L, 1e-3);
    expect(Math.abs(at - SR)).toBeLessThan(48);
  });

  it('goes on in a new engine with the tempo and the filters it had', () => {
    const s = songWith(base(), (s) => {
      Object.assign(s.patterns[0].cells[0][0], { note: 60, inst: 0, fx: 'C', param: 0xc0 });
      Object.assign(s.patterns[0].cells[1][1], { note: 60, inst: 0, fx: 'P', param: 0x20 });
      Object.assign(s.patterns[0].cells[2][0], { fx: 'F', param: 90 });
    });
    const first = new Engine(SR, s);
    first.play('song', 0, 0);
    renderSeconds(first, 1.5);
    expect(first.settings.bpm).toBe(90);
    const second = new Engine(SR, s);
    second.play('song', 0, 0, first.seq.row, structuredClone(first.settings));
    expect(second.settings).toEqual(first.settings);
    renderSeconds(second, 0.5);
    expect(second.settings).toEqual(first.settings);
    // A new start has none of it.
    second.play('song', 0, 0, first.seq.row);
    expect(second.settings.mods[0]).toEqual({ cutoff: 0, reso: 0, mod: 0, pan: null, turned: {} });
  });

  it.each(['song', 'pattern'] as const)('starts a %s over at its own tempo after a slow ending', (mode) => {
    const s = songWith(base(), (s) => {
      s.bpm = 120;
      s.order = [0];
      Object.assign(s.patterns[0].cells[s.patterns[0].rows - 1][0], { fx: 'F', param: 80 });
    });
    const sink = Object.fromEntries(['noteComing', 'noteOn', 'noteOff', 'glideTo', 'setBend', 'setVelocity', 'setMod', 'turnKnob'].map((k) => [k, () => {}])) as unknown as SeqSink;
    const seq = new Sequencer(SR, s, sink);
    seq.start(mode, 0, 0);
    const ticks = s.patterns[0].rows * s.tpr;
    for (let i = 0; i < ticks; i++) seq.doTick();
    expect(seq.bpm).toBe(80);
    seq.doTick();
    expect(seq.bpm).toBe(120);
    // A song that plays once keeps the slow tempo while it rings out, or its echoes would change pitch.
    if (mode === 'pattern') return;
    seq.start(mode, 0, 0);
    seq.once = true;
    seq.ringOut = 1;
    for (let i = 0; i < ticks + 5; i++) seq.doTick();
    expect(seq.playing).toBe(true);
    expect(seq.bpm).toBe(80);
  });

  it('starts in the middle with the tempo that the song has there', () => {
    const s = Object.assign(blankSong(), { bpm: 120, order: [0, 0] });
    Object.assign(s.patterns[0].cells[8][0], { fx: 'F', param: 90 });
    const sink = Object.fromEntries(['noteComing', 'noteOn', 'noteOff', 'glideTo', 'setBend', 'setVelocity', 'setMod', 'turnKnob'].map((k) => [k, () => {}])) as unknown as SeqSink;
    const seq = new Sequencer(SR, s, sink);
    for (const [order, row, bpm] of [[0, 0, 120], [0, 20, 90], [1, 0, 90]]) {
      seq.start('song', order, 0, row);
      expect(seq.bpm).toBe(bpm);
    }
    seq.start('pattern', 1, 0, 20);
    expect(seq.bpm).toBe(120);
  });

  it('exports a song once, to its last row, whatever its tempo does', () => {
    const s = songWith(blankSong(), (s) => {
      s.bpm = 97; // Its end falls inside a block of samples.
      s.fx.age = 0;
      s.instruments.forEach((i) => ((i.delaySend = 0), (i.reverbSend = 0)));
      const { cells } = s.patterns[0];
      Object.assign(cells[0][0], { note: 60, inst: 3, vol: 0x7f });
      Object.assign(cells[1][1], { fx: 'F', param: 50 });
      Object.assign(cells[60][0], { note: 60, inst: 3, vol: 0x7f });
    });
    const [L] = renderSong(s, SR);
    const row = 60 / (50 * s.lpb);
    const end = songSeconds(s);
    expect(end).toBeCloseTo(60 / (97 * s.lpb) + 63 * row, 6);
    const at = (seconds: number) => Math.round(seconds * SR);
    expect(peak(L.subarray(at(end - 4 * row) - 10, at(end - 3 * row)))).toBeGreaterThan(0.1);
    // No first kick again in the tail.
    expect(peak(L.subarray(at(end) - 10))).toBeLessThan(0.02);
  });

  it('says when a song has ended and rung out, and only if it is to play once', () => {
    const song = () => songWith(blankSong(), (s) => {
      s.bpm = 240;
      s.fx.reverbDecay = 0.3;
      Object.assign(s.patterns[0].cells[62][0], { note: 60, inst: 0, vol: 0x7f });
    });
    // An arpeggio that someone plays live goes on through the end.
    const live = new Engine(SR, songWith(song(), (s) => (s.instruments[1].patch = { ...s.instruments[1].patch, arpMode: 1, arpRate: 3 })));
    Object.assign(live.seq, { once: true, ringOut: 2 });
    live.play('song', 0, 0);
    live.liveNoteOn(1, 60, 60, 1);
    renderSeconds(live, songSeconds(live.seq.song) + 0.5);
    live.takeKeys();
    let strikes = 0;
    const strip = (live as unknown as { strips: { engine: { onStrike: () => void } }[] }).strips[1];
    strip.engine.onStrike = () => strikes++;
    renderSeconds(live, 1);
    expect(strikes).toBeGreaterThan(10);

    const play = (once: boolean, ringOut: number, seconds: number, midway?: (e: Engine) => void) => {
      const e = new Engine(SR, song());
      const ends: number[] = [];
      let blocks = 0;
      e.seq.onEnd = () => ends.push(blocks);
      e.seq.once = once;
      e.seq.ringOut = ringOut;
      e.play('song', 0, 0);
      const length = songSeconds(e.seq.song);
      const n = Math.round(SR / 100);
      for (; blocks < seconds * 100; blocks++) {
        if (midway && blocks === Math.round((length + 0.5) * 100)) midway(e);
        e.render(new Float32Array(n), new Float32Array(n), n);
      }
      return { e, length, ends: ends.map((b) => b / 100) };
    };
    const { e, length, ends } = play(true, 1, 8);
    expect(ends.length).toBe(1);
    expect(ends[0]).toBeGreaterThan(length + 0.95);
    expect(ends[0]).toBeLessThan(length + 1.1);
    expect(e.seq.playing).toBe(false);
    // Without it the song goes round.
    const round = play(false, 1, 8);
    expect(round.ends).toEqual([]);
    expect(round.e.seq.playing).toBe(true);
    // Turned off while the last notes ring, it starts again too.
    const changed = play(true, 1, 8, (e) => (e.seq.once = false));
    expect(changed.ends).toEqual([]);
    expect(changed.e.seq.playing).toBe(true);
    // Someone who starts it again in that moment hears all of it.
    const again = play(true, 1, 7, (e) => e.play('song', 0, 0));
    expect(again.ends).toEqual([]);
  });

  it('meters what is panned to either side', () => {
    const level = (pan: number) => {
      const e = new Engine(SR, songWith(blankSong(), (s) => (s.instruments[3].pan = pan)));
      e.liveNoteOn(3, 60, 60, 1);
      renderSeconds(e, 0.05);
      return e.peaks[3];
    };
    expect(level(1)).toBeGreaterThan(0.1);
    expect(level(1)).toBeCloseTo(level(-1), 1);
  });

  it('echoes on time at the slowest tempo, and survives an echo of no time at all', () => {
    const echo = (seconds: number, wow: number, length: number) => {
      const d = new TapeDelay(SR);
      const n = Math.round(length * SR);
      const [inL, inR, outL, outR] = Array.from({ length: 4 }, () => new Float32Array(n));
      inL[0] = inR[0] = 1;
      d.process(inL, inR, outL, outR, n, seconds, 0.9, 0.5, wow, false);
      return [outL, outR];
    };
    for (const side of echo(7.5, 0, 7.6)) {
      const first = onset(side, 1e-3) / SR;
      expect(first).toBeGreaterThan(7.49);
      expect(first).toBeLessThan(7.52);
    }
    for (const side of echo(0, 1, 3)) expect(allFinite(side)).toBe(true);
  });

  it.each(ALL_SONGS)('renders "$title" cleanly', ({ make }) => {
    const song = make();
    const e = new Engine(SR, song);
    // Start two thirds in, where each song is at its fullest.
    e.play('song', Math.floor((song.order.length * 2) / 3), 0);
    const [L, R] = renderSeconds(e, 12);
    expect(allFinite(L) && allFinite(R)).toBe(true);
    expect(peak(L)).toBeLessThanOrEqual(1);
    expect(peak(R)).toBeLessThanOrEqual(1);
  });
});

describe('a pause', () => {
  const N = 128;
  const run = (e: Engine, seconds: number) => {
    const out: number[] = [];
    const [l, r] = [new Float32Array(N), new Float32Array(N)];
    for (let i = 0; i < Math.round((seconds * SR) / N); i++) {
      e.render(l, r, N);
      out.push(...l);
    }
    return out;
  };
  const loudest = (x: number[]) => x.reduce((max, v) => Math.max(max, Math.abs(v)), 0);

  it('is silent, and the song then goes on from the same moment', () => {
    const [through, paused] = [0, 1].map(() => {
      const e = new Engine(SR, SONGS[0].make());
      e.play('song', 3, 0);
      return e;
    });
    expect(run(paused, 2)).toEqual(run(through, 2));
    paused.paused = true;
    const fading = run(paused, 0.1);
    expect(loudest(fading.slice(0, 400))).toBeGreaterThan(0.01);
    const at = [paused.seq.order, paused.seq.row];
    expect(loudest(run(paused, 3))).toBe(0);
    expect(paused.peaks.every((p) => p === 0)).toBe(true);
    expect(paused.masterPeak).toEqual([0, 0, 0]);
    expect([paused.seq.order, paused.seq.row]).toEqual(at);
    paused.paused = false;
    // The fade took a little of the song. From there on, and once it is open again, it is as if nothing had been.
    const faded = Math.ceil((0.02 * SR) / N) * N;
    const skipped = run(through, faded / SR);
    expect(skipped.length).toBe(faded);
    const [after, straight] = [run(paused, 1), run(through, 1)];
    expect(after.slice(faded)).toEqual(straight.slice(faded));
    expect(loudest(after)).toBeGreaterThan(0.01);
  });

  it('does not click', () => {
    const e = new Engine(SR, SONGS[0].make());
    e.play('song', 3, 0);
    const steepest = (x: number[]) => x.reduce((max, v, i) => (i ? Math.max(max, Math.abs(v - x[i - 1])) : 0), 0);
    const usual = steepest(run(e, 2));
    e.paused = true;
    const down = run(e, 0.1);
    e.paused = false;
    expect(steepest([...down, ...run(e, 0.1)])).toBeLessThan(usual * 1.05);
  });
});
