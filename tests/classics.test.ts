import { describe, expect, it } from 'vitest';
import { parseNote } from '../src/song/notes';
import { EMPTY, NOTE_OFF, emptyPattern, type Song } from '../src/song/types';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { Sequencer } from '../src/engine/sequencer';
import { CLASSICS, CLUB } from '../src/songs';
import { canonInD, gymnopedie, moonlight } from '../src/songs/classics';
import { CYMBAL } from '../src/songs/compose';
import { furElise, summerStorm } from '../src/songs/club';
import { cut, play, read } from '../src/songs/classics/score';

/** The notes that a track strikes, with the row in the whole song. */
function struck(song: Song, track: string): [row: number, note: number][] {
  const t = song.tracks.findIndex((x) => x.name === track);
  const notes: [number, number][] = [];
  let start = 0;
  for (const p of song.order.map((i) => song.patterns[i])) {
    p.cells.forEach((cells, row) => {
      if (cells[t].note >= 0 && cells[t].fx !== 'G') notes.push([start + row, cells[t].note]);
    });
    start += p.rows;
  }
  return notes;
}

describe('the classical pieces', () => {
  it('read a line of notes', () => {
    expect(read('G-4/4 A-4 ./2 B-4/8 | ~C-5/1', 10)).toEqual([[10, 'G-4', 4], [14, 'A-4', 4], [20, 'B-4', 8], [28, 'C-5', 1, 'D', 2]]);
  });

  it('read a note that is repeated', () => {
    expect(read('D-5/1 G-4*3 .*2 C-4/2')).toEqual([[0, 'D-5', 1], [1, 'G-4', 1], [2, 'G-4', 1], [3, 'G-4', 1], [6, 'C-4', 2]]);
  });

  it('do not strike a long note again where one pattern ends and the next begins', () => {
    const sheet = emptyPattern(1, 12);
    play(sheet, 0, 3, 'C-4/10', { vol: 80 });
    const [first, second] = cut(sheet, [['One', 8], ['Two', 4]]);
    expect(first.cells[0][0]).toMatchObject({ note: 60, fx: '' });
    expect(second.cells[0][0]).toEqual({ note: 60, inst: 3, vol: 80, fx: 'G', param: 1 });
    expect(second.cells[2][0].note).toBe(NOTE_OFF);
  });

  it.each([...CLASSICS, ...CLUB])('strike no drum again where a pattern of "$title" begins', ({ make }) => {
    const song = make();
    const again = song.patterns.flatMap((p) => p.cells.flatMap((cells) => cells.filter((c) => c.fx === 'G' && song.instruments[c.inst].kind === 'drums')));
    expect(again).toEqual([]);
  });

  it('start many parts of the club versions with a cymbal', () => {
    for (const { make } of CLUB) {
      const { patterns, tracks } = make();
      const cymbals = tracks.findIndex((t) => t.name === 'Cymbal');
      expect(patterns.filter((p) => p.cells[0][cymbals].note === CYMBAL).length).toBeGreaterThanOrEqual(6);
    }
  });

  it('open the filter of the storm\'s bass before the violins come in', () => {
    const { patterns, tracks } = summerStorm();
    const bass = tracks.findIndex((t) => t.name === 'Bass');
    const cutoff = patterns[0].cells.flatMap((cells) => (cells[bass].fx === 'C' ? [cells[bass].param] : []));
    expect(cutoff.length).toBeGreaterThan(5);
    expect(cutoff).toEqual([...cutoff].sort((a, b) => a - b));
    expect(cutoff.at(-1)).toBeGreaterThan(100);
  });

  it('hold the last bass note of Für Elise as long as the chord above it', () => {
    const { patterns, tracks } = furElise();
    const last = patterns.at(-1)!;
    const ends = ['Sub', 'Chord 1'].map((name) => {
      const t = tracks.findIndex((x) => x.name === name);
      return last.cells.findIndex((cells, row) => row > 32 && cells[t].note === NOTE_OFF);
    });
    expect(ends).toEqual([38, 38]);
  });

  it.each(CLUB)('let both basses of "$title" play the same note', ({ make }) => {
    const { patterns, order, tracks } = make();
    const basses = ['Sub', 'Bass'].map((name) => tracks.findIndex((t) => t.name === name));
    const held = [NOTE_OFF, NOTE_OFF];
    let together = 0;
    for (const p of order.map((i) => patterns[i])) {
      p.cells.forEach((cells, row) => {
        basses.forEach((t, i) => cells[t].note !== EMPTY && (held[i] = cells[t].note));
        if (held.includes(NOTE_OFF)) return;
        together++;
        expect(held[0] % 12, `${p.name}, row ${row}`).toBe(held[1] % 12);
      });
    }
    expect(together).toBeGreaterThan(200);
  });

  it('let the second and third voice of the canon play what the first one did, two and four bars later', () => {
    const song = canonInD();
    const first = struck(song, 'First');
    const end = 56 * 32;
    for (const [track, later] of [['Second', 64], ['Third', 128]] as const) {
      const copy = first.map(([row, note]) => [row + later, note]).filter(([row]) => row < end);
      expect(copy.length).toBeGreaterThan(500);
      expect(struck(song, track).filter(([row]) => row < end)).toEqual(copy);
    }
  });

  it('start the tune of the Moonlight Sonata where the score does', () => {
    // Bar 5, then the first notes of bars 10 and 16: a missing rest would move everything after it.
    const tune = new Map(struck(moonlight(), 'Tune'));
    const at = (bar: number, row: number) => tune.get((bar - 1) * 12 + row);
    expect([at(5, 9), at(10, 9), at(16, 0), at(42, 9), at(52, 0)]).toEqual(['G#4', 'G-4', 'C-5', 'G#4', 'D-5'].map(parseNote));
  });

  it.each([...CLASSICS, ...CLUB])('play every note that is written in "$title"', ({ make }) => {
    // What the synths really do, since a synth that plays one note at a time leaves out the others.
    const song = make();
    const synths = song.instruments.map(({ kind, patch }) => (kind === 'synth' ? new PolySynth(48000, patch) : null));
    let now: { inst: number; ch: number; note: number }[] = [];
    const nothing = () => {};
    const seq = new Sequencer(48000, song, {
      noteOn: (inst, ch, note, vel) => {
        synths[inst]?.noteOn(ch, note, vel);
        if (synths[inst]) now.push({ inst, ch, note });
      },
      noteOff: (inst, ch) => synths[inst]?.noteOff(ch),
      glideTo: (inst, ch, note, seconds, vel) => synths[inst]?.glideTo(ch, note, seconds, vel),
      noteComing: nothing, setBend: nothing, setVelocity: nothing, setMod: nothing, turnKnob: nothing,
    });
    seq.once = true;
    seq.start('song', 0, 0);
    const silent: string[] = [];
    let played = 0;
    while (seq.playing) {
      now = [];
      const { order, row } = seq;
      seq.doTick();
      for (const { inst, ch, note } of now) {
        played++;
        if (!synths[inst]!.sounding.some((s) => s.ch === ch && s.note === note)) silent.push(`${order}/${row} ${song.tracks[ch].name} ${note}`);
      }
    }
    expect(played).toBeGreaterThan(400);
    expect(silent).toEqual([]);
    // One note at a time would also join two equal notes into a long one.
    expect(song.instruments.filter((i) => i.kind === 'synth' && i.patch.voiceMode !== 0).map((i) => i.name)).toEqual([]);
  });

  it('let the strings of the Gymnopédie hold only notes of the chord', () => {
    const song = gymnopedie();
    const rows = song.order.flatMap((i) => song.patterns[i].cells);
    const held: number[] = [];
    const wrong: string[] = [];
    rows.forEach((cells, row) => {
      cells.forEach(({ note }, t) => {
        if (note >= 0 || note === NOTE_OFF) held[t] = note;
      });
      // On the third beat, when the chord is complete.
      if (row % 6 !== 4) return;
      const classes = (from: string) => song.tracks.flatMap(({ name }, t) => (name.startsWith(from) && held[t] >= 0 ? [held[t] % 12] : []));
      const chord = [...classes('Bass'), ...classes('Chord')];
      if (classes('Strings').some((n) => !chord.includes(n))) wrong.push(`bar ${Math.floor(row / 6) + 1}`);
    });
    expect(wrong).toEqual([]);
  });
});
