import { playsOneNote } from '../engine/instruments/synth/voice-params';
import { EMPTY, NOTE_OFF, type Cell, type Song } from '../song/types';

/** A row that began to play. */
interface Row {
  pattern: number;
  row: number;
  /** When, in seconds. */
  time: number;
}

/** A key that was pressed while recording, or a note-off that was typed. Rows are counted from the start of the recording. */
interface Take {
  key: number;
  note: number;
  instrument: number;
  /** 0..1, or undefined to leave the volume of the cell as it is. */
  velocity?: number;
  /** The track that had the cursor, and whether its instrument was the selected one: they can change before it is written. */
  cursor: number;
  selected: boolean;
  /** The row where the note starts. */
  at: number;
  /** The row where it ends, or null while the key is down. */
  end: number | null;
  /** Its track, once that is decided. */
  track: number | null;
  /** The row where the next note on the track starts, if there is one. */
  next?: number;
}

interface Host {
  song: Song;
  /** The track with the cursor, and the instrument that is selected. */
  cursorTrack: number;
  instrumentIndex: number;
  change(fn: (s: Song) => void): void;
  /** There was no free track for a note. */
  noRoom(): void;
}

/** How many of the last rows it remembers. More than fit in any pattern, for notes that are held for long. */
const MEMORY = 600;

/** No speaker is as many seconds behind as this. */
const LONGEST_DELAY = 2;

/**
 * Writes what is played into the song while it plays. Each note goes to the row that is nearest to the moment when its
 * key was pressed, and a note-off to where it was let go.
 *
 * Nothing is written before the song has reached the row. Otherwise it would play a note that is sounding already.
 */
export class Recorder {
  private rows: Row[] = [];
  /** The number of the first row that is remembered. */
  private first = 0;
  private takes: Take[] = [];
  /** The last note on each track. */
  private last = new Map<number, Take>();
  /** The track of each instrument that is not the selected one. */
  private homes = new Map<number, number>();
  /** When each cell was written, by its place in the song. */
  private written = new Map<string, number>();

  constructor(private readonly host: Host) {}

  /** The song has begun a row. `heard` is the moment that comes out of the speakers now, which can be a while before. */
  rowStarted(pattern: number, row: number, time: number, length: number, heard = time) {
    // The clock starts from zero when the sound is opened again.
    if (this.rows.length && time < this.rows.at(-1)!.time) {
      this.finish(this.rows.at(-1)!.time);
      this.reset();
    }
    this.heard = heard;
    this.rowLength = length;
    this.rows.push({ pattern, row, time });
    if (this.rows.length > MEMORY) {
      this.rows.shift();
      this.first++;
    }
    this.settle();
  }

  private rowLength = 1;
  private heard = 0;

  private get latest() {
    return this.first + this.rows.length - 1;
  }

  private rowAt(n: number): Row | undefined {
    return this.rows[n - this.first];
  }

  /** The number of the row that begins nearest to a moment. It can be the one after the latest. */
  private nearest(time: number): number {
    let i = this.rows.length - 1;
    while (i > 0 && this.rows[i].time > time) i--;
    const next = this.rows[i + 1]?.time ?? this.rows[i].time + this.rowLength;
    return this.first + i + (time - this.rows[i].time > (next - this.rows[i].time) / 2 ? 1 : 0);
  }

  /** Takes a moment as it is, or the last row if the clock has just started again. */
  private hear(time: number) {
    const { time: last } = this.rows.at(-1)!;
    return (this.heard = time < last - LONGEST_DELAY ? last : time);
  }

  press(key: number, note: number, instrument: number, velocity: number | undefined, time: number) {
    if (!this.rows.length) return;
    const { cursorTrack: cursor, instrumentIndex } = this.host;
    this.takes.push({ key, note, instrument, velocity, cursor, selected: instrument === instrumentIndex, at: this.nearest(this.hear(time)), end: null, track: null });
    this.settle();
  }

  release(key: number, time: number) {
    const take = this.takes.find((t) => t.key === key && t.end === null);
    if (!take || !this.rows.length) return;
    take.end = Math.max(take.at + 1, this.nearest(this.hear(time)));
    this.settle();
  }

  /** Ends what sounds on the track with the cursor. */
  cut(time: number) {
    if (!this.rows.length) return;
    const cursor = this.host.cursorTrack;
    // A note has a row to itself, however short, also one that is not written yet.
    const waiting = this.takes.filter((t) => t.track === null && t.selected && t.cursor === cursor);
    const notes = [this.last.get(cursor), ...waiting].flatMap((t) => (t && t.note !== NOTE_OFF ? [t.at + 1] : []));
    const at = Math.max(this.nearest(this.hear(time)), ...notes);
    this.takes.push({ key: -1, note: NOTE_OFF, instrument: EMPTY, cursor, selected: true, at, end: at, track: null });
    this.settle();
  }

  /** The keys that are down. */
  get keysDown(): number[] {
    return this.takes.filter((t) => t.end === null).map((t) => t.key);
  }

  /** The recording is over: what still waits for a row goes to the last one, and what is held ends now. */
  finish(time: number) {
    if (this.takes.length && this.rows.length) {
      const { latest } = this;
      const last = this.rows.at(-1)!;
      // The song did not get to the row after the last one, but a note can end there, if the pattern has one more.
      const more = this.host.song.patterns[last.pattern]?.cells[last.row + 1] !== undefined;
      if (more) this.rows.push({ pattern: last.pattern, row: last.row + 1, time: last.time + this.rowLength });
      const now = this.nearest(this.hear(time));
      for (const take of this.takes) {
        if (take.note !== NOTE_OFF) take.at = Math.min(take.at, latest);
        take.end = Math.max(take.at + 1, Math.min(take.end ?? now, this.latest));
      }
      this.settle(true);
      if (more) this.rows.pop();
    }
    this.forget();
  }

  /** Undo has brought back an earlier state of the song. Keys that are held go on if their notes are still in it. */
  restored() {
    this.takes = this.takes.filter((t) => t.track !== null && this.cellsAt(t.at)?.[t.track]?.note === t.note);
    for (const [track, take] of this.last) if (!this.takes.includes(take)) this.last.delete(track);
    this.homes.clear();
    this.written.clear();
  }

  /** Drops everything, and the rows that have played as well. */
  reset() {
    this.forget();
    this.rows = [];
    this.first = 0;
  }

  /** Drops everything that is not written yet. */
  private forget() {
    this.takes = [];
    this.last.clear();
    this.homes.clear();
    this.written.clear();
  }

  private drop(take: Take) {
    this.takes.splice(this.takes.indexOf(take), 1);
  }

  /** Writes everything that can be written by now. */
  private settle(over = false) {
    // First all the beginnings: a note that follows on the same track needs no note-off before it.
    for (const take of this.takes.filter((t) => t.track === null && t.at <= this.latest)) {
      // The pattern can have become shorter.
      const track = this.cellsAt(take.at) ? this.trackFor(take, over) : undefined;
      if (track === 'later') continue;
      if (track === null) this.host.noRoom();
      if (track == null) {
        this.drop(take);
        continue;
      }
      take.track = track;
      const before = this.last.get(track);
      if (before) before.next = take.at;
      this.last.set(track, take);
      // At once, as the next note has to see this one.
      this.host.change(this.begin(take));
    }
    const writes: ((s: Song) => void)[] = [];
    const ended = () => this.takes.find((t) => t.track !== null && t.end !== null && t.end <= this.latest);
    for (let take = ended(); take; take = ended()) {
      this.drop(take);
      const under = this.heldUnder(take);
      if (under) {
        // The synth goes back to the key that is still down.
        this.drop(under);
        const again = { ...under, at: take.end!, next: undefined };
        take.next = take.end!;
        this.takes.push(again);
        this.last.set(take.track!, again);
        writes.push(this.end({ ...under, end: under.next! }), this.end(take), this.begin(again));
      } else writes.push(this.end(take));
    }
    if (writes.length) this.host.change((s) => writes.forEach((fn) => fn(s)));
  }

  /** On a synth that plays one note at a time, the note that comes back when this one ends. */
  private heldUnder(take: Take): Take | undefined {
    const { track, instrument, end } = take;
    if (!this.playsOneNote(instrument) || this.last.get(track!) !== take) return undefined;
    // What is in that row already takes over instead.
    if ((this.cellsAt(end!)?.[track!]?.note ?? 0) >= 0) return undefined;
    return this.takes.filter((t) => t.track === track && t.instrument === instrument && (t.end === null || t.end > end!)).at(-1);
  }

  private playsOneNote(instrument: number) {
    const { kind, patch } = this.host.song.instruments[instrument] ?? {};
    return kind === 'synth' && playsOneNote({ mode: patch!.voiceMode | 0, model: patch!.model | 0 });
  }

  private begin({ at, track, note, instrument, velocity }: Take) {
    const row = this.rowAt(at);
    return (s: Song) => {
      const cell = row && s.patterns[row.pattern]?.cells[row.row]?.[track!];
      if (!cell) return;
      if (note === NOTE_OFF) return endAt(cell);
      cell.note = note;
      cell.inst = instrument;
      this.written.set(place(row, track!), at);
      if (velocity !== undefined) cell.vol = Math.round(velocity * 127);
    };
  }

  /** Ends a note, unless another one follows it on its track or it is a drum, which ends by itself. */
  private end({ track, instrument, at, end, next = Infinity }: Take): (s: Song) => void {
    const nothing = () => {};
    if (this.host.song.instruments[instrument]?.kind !== 'synth') return nothing;
    const stop = Math.min(end!, next);
    const [from, to] = [this.rowAt(at), this.rowAt(stop)];
    if (!from || !to || stop <= at) return nothing;
    // Held for longer than a whole round of the pattern: an end would come before the beginning.
    if (this.passes(at + 1, stop).some(({ pattern, row }) => pattern === from.pattern && row === from.row)) return nothing;
    const between = this.passes(at + 1, stop - 1);
    return (s: Song) => {
      const cellAt = ({ pattern, row }: Row) => s.patterns[pattern]?.cells[row]?.[track!];
      for (const row of between) {
        const cell = cellAt(row);
        // An older note takes over from here, and has an end of its own.
        if (cell && cell.note >= 0) return;
        // Ends of an earlier recording would cut it short.
        if (cell?.note === NOTE_OFF) Object.assign(cell, { note: EMPTY, vol: EMPTY });
      }
      const cell = cellAt(to);
      if (cell?.note === EMPTY && end! < next) endAt(cell);
    };
  }

  private passes(from: number, to: number) {
    return this.rows.slice(Math.max(0, from - this.first), Math.max(0, to - this.first + 1));
  }

  // ── Which track ────────────────────────────────────────────────────────

  private cellsAt(n: number): Cell[] | undefined {
    const row = this.rowAt(n);
    return row && this.host.song.patterns[row.pattern]?.cells[row.row];
  }

  /** The track for a note, null if there is none, or 'later' if that depends on whether the note before it is held on. */
  private trackFor(take: Take, over: boolean): number | null | 'later' {
    if (take.note === NOTE_OFF) return take.cursor;
    const instrument = this.host.song.instruments[take.instrument];
    const home = this.homeOf(take);
    if (home !== null && instrument?.kind === 'drums') {
      // Another drum in the same row stays, so that a beat can be built up in several rounds.
      const cell = this.cellsAt(take.at)![home];
      if (cell.note < 0 || cell.note === take.note || cell.inst !== take.instrument) return home;
    } else if (home !== null) {
      const before = this.last.get(home);
      if (!before || before.note === NOTE_OFF) return home;
      if (this.playsOneNote(take.instrument)) return home;
      if (before.at !== take.at) {
        if (!this.takes.includes(before)) return home;
        // Fingers overlap a little in a melody. Only a note that is held on needs a track of its own.
        if (before.end !== null && before.end <= take.at + 1) return home;
        const next = this.rowAt(take.at + 1);
        if (before.end === null && !(next && next.time <= this.heard) && !over) return 'later';
      }
    }
    // The one with the cursor is for the selected instrument.
    return this.freeTracks(take).find((t) => t !== home && t !== take.cursor) ?? null;
  }

  /** Where the notes of an instrument go: to the cursor if it is the selected one, or else to a track that it has already. */
  private homeOf(take: Take): number | null {
    const { instrument, cursor, selected } = take;
    if (selected) return cursor;
    const tracks = this.tracksOf(take).filter((t) => t !== cursor);
    // A track that was empty in the last pattern can be in use in this one.
    const known = this.homes.get(instrument);
    if (known !== undefined && tracks.includes(known)) return known;
    if (!tracks.length) return null;
    this.homes.set(instrument, tracks[0]);
    return tracks[0];
  }

  /**
   * Tracks for one more note in a row. First those that have this very note there, then those where the row is empty and
   * nothing sounds. The notes of a chord also take the place of what was recorded there in an earlier round.
   */
  private freeTracks(take: Take): number[] {
    const { at, instrument, note } = take;
    const cells = this.cellsAt(at)!;
    const row = this.rowAt(at)!;
    const isDrums = (i: number) => this.host.song.instruments[i]?.kind === 'drums';
    const same = (t: number) => cells[t].note === note && cells[t].inst === instrument;
    const earlier = (t: number) => !isDrums(instrument) && cells[t].note >= 0 && cells[t].inst === instrument && (this.written.get(place(row, t)) ?? at) < at;
    const free = this.tracksOf(take).filter((t) => {
      const before = this.last.get(t);
      if (before && this.takes.includes(before) && !isDrums(before.instrument)) {
        if (before.end === null || before.end > at) return false;
        return cells[t].note === EMPTY || same(t) || earlier(t);
      }
      return same(t) || earlier(t) || (cells[t].note === EMPTY && !this.soundsAt(t, at));
    });
    return [...free.filter(same), ...free.filter((t) => !same(t))];
  }

  /** Whether a note that began before a row still sounds there. Drums end by themselves. */
  private soundsAt(track: number, at: number): boolean {
    const { patterns, instruments } = this.host.song;
    const start = this.rows[0];
    const above = Array.from({ length: start.row }, (_, i) => ({ pattern: start.pattern, row: start.row - 1 - i }));
    for (const { pattern, row } of [...this.passes(this.first, at - 1).reverse(), ...above]) {
      const cell = patterns[pattern]?.cells[row]?.[track];
      if (cell && cell.note !== EMPTY) return cell.note !== NOTE_OFF && instruments[cell.inst]?.kind === 'synth';
    }
    return false;
  }

  /** The tracks that an instrument can use: the ones it has to itself, then the empty ones, then those empty in this pattern. */
  private tracksOf({ instrument, at, cursor }: Take): number[] {
    const { song } = this.host;
    const now = song.patterns[this.rowAt(at)!.pattern];
    // An effect without a note can belong to an instrument too.
    const only = (patterns: typeof song.patterns, t: number) => {
      const used = new Set(patterns.flatMap((p) => p.cells.flatMap((cells) => (cells[t].inst === EMPTY ? [] : [cells[t].inst]))));
      return used.size === 0 ? 1 : used.size === 1 && used.has(instrument) ? 0 : null;
    };
    const n = song.tracks.length;
    const ranked = song.tracks.flatMap((_, t) => {
      const rank = only(song.patterns, t) ?? (only([now], t) === null ? null : 2);
      return rank === null ? [] : [{ t, rank, away: (t - cursor + n) % n }];
    });
    return ranked.sort((a, b) => a.rank - b.rank || a.away - b.away).map(({ t }) => t);
  }
}

const place = ({ pattern, row }: Row, track: number) => `${pattern} ${row} ${track}`;

/** Writes a note-off. An effect in the cell stays with its instrument. */
function endAt(cell: Cell) {
  cell.note = NOTE_OFF;
  cell.vol = EMPTY;
  if (!cell.fx) cell.inst = EMPTY;
}
