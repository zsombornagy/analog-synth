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

  /** The song has begun a row. */
  rowStarted(pattern: number, row: number, time: number, length: number) {
    // The clock starts from zero when the sound is opened again.
    if (this.rows.length && time < this.rows.at(-1)!.time) this.forget();
    this.rowLength = length;
    this.rows.push({ pattern, row, time });
    if (this.rows.length > MEMORY) {
      this.rows.shift();
      this.first++;
    }
    this.settle();
  }

  private rowLength = 1;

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

  press(key: number, note: number, instrument: number, velocity: number | undefined, time: number) {
    if (!this.rows.length) return;
    this.takes.push({ key, note, instrument, velocity, at: this.nearest(time), end: null, track: null });
    this.settle();
  }

  release(key: number, time: number) {
    const take = this.takes.find((t) => t.key === key && t.end === null);
    if (!take) return;
    take.end = Math.max(take.at + 1, this.nearest(time));
    this.settle();
  }

  /** Ends what sounds on the track with the cursor. */
  cut(time: number) {
    if (!this.rows.length) return;
    const before = this.last.get(this.host.cursorTrack);
    // A note has a row to itself, however short.
    const at = Math.max(this.nearest(time), before && before.note !== NOTE_OFF ? before.at + 1 : 0);
    this.takes.push({ key: -1, note: NOTE_OFF, instrument: EMPTY, at, end: at, track: null });
    this.settle();
  }

  /** The keys that are down. */
  get keysDown(): number[] {
    return this.takes.filter((t) => t.end === null).map((t) => t.key);
  }

  /** The recording is over: what still waits for a row goes to the last one, and what is held ends after it. */
  finish() {
    if (this.rows.length) this.settle(true);
    this.forget();
  }

  /** Drops everything that is not written yet. */
  forget() {
    this.rows = [];
    this.takes = [];
    this.first = 0;
    this.last.clear();
    this.homes.clear();
    this.written.clear();
  }

  /** Writes everything that can be written by now. */
  private settle(over = false) {
    const writes: ((s: Song) => void)[] = [];
    // First all the beginnings: a note that follows on the same track needs no note-off before it.
    for (const take of this.takes.filter((t) => t.track === null)) {
      if (over) take.at = Math.min(take.at, this.latest);
      if (take.at > this.latest) continue;
      // The pattern can have become shorter.
      if (!this.cellsAt(take.at)) {
        this.takes.splice(this.takes.indexOf(take), 1);
        continue;
      }
      const track = this.trackFor(take, over);
      if (track === 'later') continue;
      if (track === null) {
        this.takes.splice(this.takes.indexOf(take), 1);
        this.host.noRoom();
        continue;
      }
      take.track = track;
      const before = this.last.get(track);
      if (before) before.next = take.at;
      this.last.set(track, take);
      const write = this.begin(take);
      if (write) writes.push(write);
      // The next note has to see this one.
      if (writes.length) this.host.change((s) => writes.splice(0).forEach((fn) => fn(s)));
    }
    if (over) this.endAll();
    for (const take of this.takes.filter((t) => t.track !== null && t.end !== null && t.end <= this.latest)) {
      this.takes.splice(this.takes.indexOf(take), 1);
      const write = this.end(take);
      if (write) writes.push(write);
    }
    if (writes.length) this.host.change((s) => writes.forEach((fn) => fn(s)));
  }

  /** Ends everything in the row after the last one, or in the last one if the pattern ends there. */
  private endAll() {
    const { pattern, row, time } = this.rows.at(-1)!;
    if (this.host.song.patterns[pattern]?.cells[row + 1]) this.rows.push({ pattern, row: row + 1, time: time + this.rowLength });
    for (const take of this.takes) take.end = Math.min(take.end ?? this.latest, this.latest);
  }

  private begin({ at, track, note, instrument, velocity }: Take) {
    const row = this.rowAt(at);
    if (!row) return null;
    return (s: Song) => {
      const cell = s.patterns[row.pattern]?.cells[row.row]?.[track!];
      if (!cell) return;
      if (note === NOTE_OFF) return endAt(cell);
      cell.note = note;
      cell.inst = instrument;
      this.written.set(place(row, track!), at);
      if (velocity !== undefined) cell.vol = Math.round(velocity * 127);
    };
  }

  /** Ends a note, unless another one follows it on its track or it is a drum, which ends by itself. */
  private end({ track, instrument, at, end, next = Infinity }: Take) {
    if (this.host.song.instruments[instrument]?.kind !== 'synth') return null;
    const stop = Math.min(end!, next);
    const [from, to] = [this.rowAt(at), this.rowAt(stop)];
    if (!from || !to || stop <= at) return null;
    // Held for longer than a whole round of the pattern: an end would come before the beginning.
    if (this.passes(at + 1, stop).some(({ pattern, row }) => pattern === from.pattern && row === from.row)) return null;
    const between = this.passes(at + 1, stop - 1);
    return (s: Song) => {
      const cellAt = ({ pattern, row }: Row) => s.patterns[pattern]?.cells[row]?.[track!];
      for (const row of between) {
        const cell = cellAt(row);
        // An older note takes over from here, and has an end of its own.
        if (cell && cell.note >= 0) return;
        // Ends of an earlier recording would cut it short.
        if (cell?.note === NOTE_OFF) cell.note = EMPTY;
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
    if (take.note === NOTE_OFF) return this.host.cursorTrack;
    const instrument = this.host.song.instruments[take.instrument];
    const home = this.homeOf(take);
    if (home !== null && instrument?.kind === 'drums') {
      // Another drum in the same row stays, so that a beat can be built up in several rounds.
      const cell = this.cellsAt(take.at)![home];
      if (cell.note < 0 || cell.note === take.note || cell.inst !== take.instrument) return home;
    } else if (home !== null) {
      const before = this.last.get(home);
      if (!before || before.note === NOTE_OFF) return home;
      if (instrument && playsOneNote({ mode: instrument.patch.voiceMode | 0, model: instrument.patch.model | 0 })) return home;
      if (before.at !== take.at) {
        if (!this.takes.includes(before)) return home;
        // Fingers overlap a little in a melody. Only a note that is held on needs a track of its own.
        if (before.end !== null && before.end <= take.at + 1) return home;
        if (before.end === null && this.latest <= take.at && !over) return 'later';
      }
    }
    // The one with the cursor is for the selected instrument.
    return this.freeTracks(take).find((t) => t !== home && t !== this.host.cursorTrack) ?? null;
  }

  /** Where the notes of an instrument go: to the cursor if it is the selected one, or else to a track that it has already. */
  private homeOf({ instrument, at }: Take): number | null {
    const { cursorTrack, instrumentIndex } = this.host;
    if (instrument === instrumentIndex) return cursorTrack;
    const tracks = this.tracksOf(instrument, at).filter((t) => t !== cursorTrack);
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
  private freeTracks({ at, instrument, note }: Take): number[] {
    const cells = this.cellsAt(at)!;
    const row = this.rowAt(at)!;
    const isDrums = (i: number) => this.host.song.instruments[i]?.kind === 'drums';
    const same = (t: number) => cells[t].note === note && cells[t].inst === instrument;
    const earlier = (t: number) => !isDrums(instrument) && cells[t].note >= 0 && cells[t].inst === instrument && (this.written.get(place(row, t)) ?? at) < at;
    const free = this.tracksOf(instrument, at).filter((t) => {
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
  private tracksOf(instrument: number, at: number): number[] {
    const { song, cursorTrack } = this.host;
    const now = song.patterns[this.rowAt(at)!.pattern];
    // An effect without a note can belong to an instrument too.
    const only = (patterns: typeof song.patterns, t: number) => {
      const used = new Set(patterns.flatMap((p) => p.cells.flatMap((cells) => (cells[t].inst === EMPTY ? [] : [cells[t].inst]))));
      return used.size === 0 ? 1 : used.size === 1 && used.has(instrument) ? 0 : null;
    };
    const n = song.tracks.length;
    const ranked = song.tracks.flatMap((_, t) => {
      const rank = only(song.patterns, t) ?? (only([now], t) === null ? null : 2);
      return rank === null ? [] : [{ t, rank, away: (t - cursorTrack + n) % n }];
    });
    return ranked.sort((a, b) => a.rank - b.rank || a.away - b.away).map(({ t }) => t);
  }
}

const place = ({ pattern, row }: Row, track: number) => `${pattern} ${row} ${track}`;

/** Writes a note-off. An effect in the cell stays with its instrument. */
function endAt(cell: Cell) {
  cell.note = NOTE_OFF;
  if (!cell.fx) cell.inst = EMPTY;
}
