import { describe, expect, it } from 'vitest';
import { renderSong } from '../src/engine/offline';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { compareSongs } from '../src/song/compare';
import { decodeSong, encodeSong } from '../src/song/link';
import { METERS, barOf, closingOf, rowMarks, startsOf } from '../src/song/meter';
import { TUNINGS, centsOf, retune } from '../src/song/tuning';
import type { Song } from '../src/song/types';
import { validateSong } from '../src/song/validate';
import { blankSong } from '../src/songs/blank';
import { SR, pitchOf, plain, renderInstrument, songWith } from './helpers';

const hertz = (note: number, cents = 0) => 440 * 2 ** ((note + cents / 100 - 69) / 12);
const centsBetween = (a: number, b: number) => 1200 * Math.log2(a / b);

describe('tunings', () => {
  it('move the keys that they are built on, and no key by more than half a semitone', () => {
    for (const { id, cents } of TUNINGS) {
      expect(cents, id).toHaveLength(12);
      expect(cents[0], id).toBe(0);
      for (const c of cents) expect(Math.abs(c), id).toBeLessThanOrEqual(50);
      const onD = centsOf({ id, key: 2 })!;
      cents.forEach((c, i) => expect(onD[(i + 2) % 12], id).toBe(c));
    }
    expect(centsOf()).toBeNull();
    expect(centsOf({ id: 'gone', key: 0 })).toBeNull();
  });

  it('go over evenly between two keys', () => {
    const cents = centsOf({ id: 'rast', key: 0 })!;
    expect(retune(cents, 64)).toBe(-0.5);
    expect(retune(cents, 64.5)).toBeCloseTo(-0.25);
    expect(retune(cents, 65)).toBe(0);
    expect(retune(cents, 71.999)).toBeCloseTo(0, 2);
  });

  const heard = (cents: number[] | null, play: (s: PolySynth) => void) => {
    const synth = new PolySynth(SR, plain(0));
    synth.tune(cents);
    play(synth);
    return pitchOf(renderInstrument(synth, 0.6).subarray(SR * 0.3), 150, 900);
  };

  it('are heard, also in a bend, and leave the numbers of the keys alone', () => {
    const cents = centsOf({ id: 'rast', key: 0 });
    // The measurement is good to a few cents.
    expect(Math.abs(centsBetween(heard(cents, (s) => s.noteOn(0, 64, 1)), hertz(64, -50)))).toBeLessThan(8);
    expect(Math.abs(centsBetween(heard(null, (s) => s.noteOn(0, 64, 1)), hertz(64)))).toBeLessThan(8);
    expect(Math.abs(centsBetween(heard(cents, (s) => {
      s.noteOn(0, 60, 1);
      s.setBend(0, 4);
    }), hertz(64, -50)))).toBeLessThan(8);
    const synth = new PolySynth(SR, plain(0));
    synth.tune(cents);
    synth.noteOn(0, 64, 1);
    expect(synth.held[0].note).toBe(64);
    expect(synth.noteAt(0)).toBe(64);
  });

  it('change the synths of a song, and not its drums', () => {
    const played = (inst: number, note: number, tuning?: Song['tuning']) => renderSong(songWith(blankSong(), (s) => {
      s.patterns[0].cells[0][0] = { note, inst, vol: 100, fx: '', param: 0 };
      s.patterns[0].cells.length = s.patterns[0].rows = 8;
      if (tuning) s.tuning = tuning;
    }), 16000)[0];
    const rast = { id: 'rast', key: 0 };
    expect(played(1, 64, rast)).not.toEqual(played(1, 64));
    expect(played(1, 65, rast)).toEqual(played(1, 65));
    expect(played(3, 64, rast)).toEqual(played(3, 64));
  });
});

describe('time signatures', () => {
  it('have beats that fill the bar, and a second strong beat among them', () => {
    expect(METERS.map((m) => barOf(m))).toEqual([16, 12, 12, 20, 14, 18]);
    for (const meter of METERS) expect(startsOf(meter), meter.id).toContain(meter.half);
    for (const meter of METERS) expect(startsOf(meter), meter.id).toContain(barOf(meter) - closingOf(meter));
    expect(METERS.map(closingOf)).toEqual([8, 8, 6, 8, 6, 6]);
  });

  it('say where the tracker draws lines', () => {
    const bars = (song: Parameters<typeof rowMarks>[0]) => {
      const marks = rowMarks(song);
      return Array.from({ length: 64 }, (_, r) => r).filter((r) => marks(r).bar);
    };
    expect(bars({ lpb: 4 })).toEqual([0, 16, 32, 48]);
    expect(bars({ lpb: 3 })).toEqual([0, 12, 24, 36, 48, 60]);
    expect(bars({ lpb: 4, meter: '7/8' })).toEqual([0, 14, 28, 42, 56]);
    expect(bars({ lpb: 8, meter: '3/4' })).toEqual([0, 24, 48]);
    // Beats of one and a half rows, in bars of three.
    expect(bars({ lpb: 1, meter: '6/8' }).slice(0, 4)).toEqual([0, 3, 6, 9]);
    expect(bars({ lpb: 3, meter: '6/8' }).slice(0, 4)).toEqual([0, 9, 18, 27]);
    // A bar of ten and a half rows cannot be drawn.
    expect(bars({ lpb: 3, meter: '7/8' })).toEqual([0, 12, 24, 36, 48, 60]);
    const marks = rowMarks({ lpb: 4, meter: '7/8' });
    expect([0, 3, 4, 7, 8, 13, 14].map((r) => marks(r).alt)).toEqual([true, true, false, false, true, true, true]);
  });
});

describe('a song with either', () => {
  it('keeps them when it is saved or sent, and drops what makes no sense', async () => {
    const song: Song = { ...blankSong(), meter: '5/4', tuning: { id: 'pelog', key: 7 } };
    expect(validateSong(song)).toEqual(song);
    expect(await decodeSong(await encodeSong(song))).toEqual(song);
    for (const meter of ['4/4', '13/8', 5, null]) expect(validateSong({ ...song, meter })).not.toHaveProperty('meter');
    for (const tuning of ['pelog', { id: 'none', key: 1 }, { key: 1 }, null, 4]) expect(validateSong({ ...song, tuning })).not.toHaveProperty('tuning');
    expect(validateSong({ ...song, tuning: { id: 'pelog', key: 99, more: 1 } }).tuning).toEqual({ id: 'pelog', key: 11 });
  });

  it('says what was changed', () => {
    const song = blankSong();
    expect(compareSongs(song, { ...song, meter: '7/8' }).text).toBe('the time signature, 4/4 → 7/8');
    expect(compareSongs(song, { ...song, tuning: { id: 'rast', key: 2 } }).text).toBe('the tuning, like a piano → Rast on D');
  });
});
