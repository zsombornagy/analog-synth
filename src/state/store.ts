import { AudioHost } from '../audio/host';
import type { FromWorklet } from '../engine/protocol';
import type { Region } from '../song/edit';
import { cloneSong, validateSong } from '../song/song';
import type { Instrument, Pattern, Song } from '../song/types';
import { SONGS } from '../songs';
import { Emitter } from './emitter';
import { History } from './history';

export type View = 'tracker' | 'synth' | 'mixer';

export interface Cursor {
  row: number;
  track: number;
  /** Position within the cell, see COLUMN in ui/tracker/columns.ts. */
  col: number;
}

export interface Transport {
  playing: boolean;
  order: number;
  pattern: number;
  row: number;
}

export interface Meters {
  /** One per instrument. */
  peaks: number[];
  /** Left, right, and how much the compressor is holding back. */
  master: [number, number, number];
  voices: number;
  bpm: number;
}

interface Events {
  /** The song changed. `cells` means only notes in the current pattern did. */
  song: 'all' | 'cells';
  /** The cursor, selection, edit mode, octave or step moved. */
  cursor: void;
  instrument: void;
  view: void;
  transport: void;
  meters: Meters;
  status: string;
  /** Which live notes are held. */
  notes: void;
}

interface ChangeOptions {
  /** Changes sharing a key in quick succession undo as one step. */
  merge?: string;
  /** Pass 'cells' when only notes in the current pattern change, for a cheaper redraw. */
  scope?: Events['song'];
}

const STORAGE_KEY = 'afterglow.song.v1';
const AUTOSAVE_MS = 800;

const clampIndex = (i: number, length: number) => Math.max(0, Math.min(i, length - 1));

/**
 * The app's state, and the only place that changes it. Views read from here, call its
 * methods, and redraw on its events. It keeps the audio engine and autosave up to date.
 */
class Store extends Emitter<Events> {
  song: Song = this.loadAutosave() ?? SONGS[0].make();
  readonly audio = new AudioHost();

  // What is being looked at and edited.
  view: View = 'tracker';
  instrumentIndex = 0;
  patternIndex = 0;
  orderPos = 0;
  cursor: Cursor = { row: 0, track: 0, col: 0 };
  selection: Region | null = null;
  editing = false;
  octave = 4;
  step = 1;

  // Playback.
  transport: Transport = { playing: false, order: 0, pattern: 0, row: 0 };
  follow = true;
  /** Opening a part of a playing song switched following off, until the next start. */
  private strayed = false;
  loopPattern = false;

  /** Live notes being held, and the instrument each one started on. */
  readonly held = new Map<number, number>();

  private readonly history = new History<Song>();
  private syncQueued = false;
  private saveTimer = 0;

  constructor() {
    super();
    this.audio.setSong(cloneSong(this.song));
    this.audio.onMessage = (m) => this.fromAudio(m);
    // The page may be about to close. A phone only says that it is being hidden.
    window.addEventListener('pagehide', () => this.saveNow());
    document.addEventListener('visibilitychange', () => document.hidden && this.saveNow());
  }

  get pattern(): Pattern {
    return this.song.patterns[this.patternIndex];
  }

  get instrument(): Instrument {
    return this.song.instruments[this.instrumentIndex];
  }

  status(text: string) {
    this.emit('status', text);
  }

  // ── Changing the song ──────────────────────────────────────────────────

  /** Changes the song, with undo, and redraws. */
  change(fn: (s: Song) => void, { merge = '', scope = 'all' }: ChangeOptions = {}) {
    this.history.record(this.song, merge);
    fn(this.song);
    this.songChanged(scope);
  }

  /** A change from a knob or fader being dragged: undoable, but views are not redrawn under the pointer. */
  tweak(fn: (s: Song) => void, gesture: string) {
    this.history.record(this.song, gesture);
    fn(this.song);
    this.queueSync();
    this.queueSave();
  }

  /** A sound parameter of the current instrument. Goes straight to the engine, without resending the song. */
  setParam(id: string, value: number, gesture: string) {
    this.history.record(this.song, gesture);
    this.instrument.patch = { ...this.instrument.patch, [id]: value };
    this.audio.setPatch(this.instrumentIndex, this.instrument.patch);
    this.queueSave();
  }

  undo() {
    this.restore(this.history.undo(this.song), 'Undone', 'Nothing to undo');
  }

  redo() {
    this.restore(this.history.redo(this.song), 'Redone', 'Nothing to redo');
  }

  private restore(song: Song | null, done: string, nothing: string) {
    if (!song) return this.status(nothing);
    this.song = song;
    this.songChanged('all');
    this.status(done);
  }

  /** Opens another song. Undo brings the old one back. */
  replaceSong(song: Song, message: string) {
    this.stop();
    this.history.record(this.song);
    this.song = song;
    this.instrumentIndex = 0;
    this.orderPos = 0;
    this.patternIndex = song.order[0];
    this.cursor = { row: 0, track: 0, col: 0 };
    this.selection = null;
    this.songChanged('all');
    this.emit('instrument');
    this.emit('cursor');
    this.status(message);
  }

  private songChanged(scope: Events['song']) {
    this.clampPosition();
    this.emit('song', scope);
    this.queueSync();
    this.queueSave();
  }

  /** Keeps everything that points into the song inside it. */
  private clampPosition() {
    const { song, cursor } = this;
    this.instrumentIndex = clampIndex(this.instrumentIndex, song.instruments.length);
    this.patternIndex = clampIndex(this.patternIndex, song.patterns.length);
    this.orderPos = clampIndex(this.orderPos, song.order.length);
    this.cursor = { ...cursor, row: clampIndex(cursor.row, this.pattern.rows), track: clampIndex(cursor.track, song.tracks.length) };
  }

  /** Several changes in one go send the song to the engine once. */
  private queueSync() {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      this.audio.setSong(cloneSong(this.song));
    });
  }

  private queueSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.saveNow(), AUTOSAVE_MS);
  }

  /** Writes the changes that are waiting to be saved, if any. */
  private saveNow() {
    if (!this.saveTimer) return;
    clearTimeout(this.saveTimer);
    this.saveTimer = 0;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.song));
    } catch {
      this.status('Could not autosave: browser storage is full or blocked');
    }
  }

  private loadAutosave(): Song | null {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? validateSong(JSON.parse(saved)) : null;
    } catch {
      return null;
    }
  }

  // ── Moving around ──────────────────────────────────────────────────────

  setView(view: View) {
    this.view = view;
    this.emit('view');
  }

  setEditing(on: boolean) {
    this.editing = on;
    this.status(on ? 'Edit mode: keys write into the pattern' : 'Edit mode off: keys only play');
    this.emit('cursor');
  }

  setOctave(octave: number) {
    this.octave = Math.max(0, Math.min(8, octave));
    this.status(`Octave ${this.octave}`);
    this.emit('cursor');
  }

  setStep(step: number) {
    this.step = Math.max(0, Math.min(16, step));
    this.status(`Step ${this.step}`);
    this.emit('cursor');
  }

  moveCursor(to: Partial<Cursor>, selection: Region | null = null) {
    this.cursor = { ...this.cursor, ...to };
    this.selection = selection;
    this.emit('cursor');
  }

  /** Moves down by the step size, wrapping at the end of the pattern, as after typing a note. */
  advance(by = this.step) {
    const { rows } = this.pattern;
    this.moveCursor({ row: (this.cursor.row + by + rows) % rows });
  }

  selectInstrument(index: number) {
    this.instrumentIndex = clampIndex(index, this.song.instruments.length);
    this.emit('instrument');
  }

  selectPattern(index: number) {
    this.patternIndex = clampIndex(index, this.song.patterns.length);
    this.selection = null;
    this.clampPosition();
    this.emit('song', 'all');
    this.emit('cursor');
  }

  selectOrder(pos: number) {
    this.orderPos = clampIndex(pos, this.song.order.length);
    this.selectPattern(this.song.order[this.orderPos]);
  }

  setFollow(on: boolean) {
    this.follow = on;
    this.strayed = false;
    this.emit('song', 'all');
  }

  /** Opens a slot of the song order to look at. A playing song goes on by itself, and no longer turns the page. */
  openSlot(pos: number) {
    if (this.transport.playing && this.follow) {
      this.setFollow(false);
      this.strayed = true;
      this.status('Follow is off: this part stays open while the song plays on');
    }
    this.selectOrder(pos);
  }

  // ── Playing ────────────────────────────────────────────────────────────

  /** Browsers allow sound only after a click or key press; this waits until it is running. */
  async ensureAudio() {
    if (this.audio.running) return;
    try {
      await this.audio.start();
    } catch {
      this.status('The sound could not start. Check the connection and try again.');
    }
  }

  /** Plays from the selected slot of the song order, or loops the pattern if that is switched on. */
  async play() {
    if (this.strayed && !this.transport.playing) this.setFollow(true);
    await this.ensureAudio();
    this.audio.play(this.loopPattern ? 'pattern' : 'song', this.orderPos, this.patternIndex);
  }

  /** Plays from a slot of the song order, also in the middle of a song, and follows along. */
  playSlot(pos: number) {
    this.setFollow(true);
    this.selectOrder(pos);
    return this.play();
  }

  async playFromCursor() {
    await this.ensureAudio();
    this.audio.play('pattern', this.orderPos, this.patternIndex, this.cursor.row);
  }

  stop() {
    this.audio.stop();
  }

  togglePlay() {
    if (this.transport.playing) this.stop();
    else void this.play();
  }

  setLoopPattern(on: boolean) {
    this.loopPattern = on;
    if (this.transport.playing) void this.play();
  }

  /** Plays a note live on the current instrument, until noteOff. */
  async noteOn(note: number, velocity = 0.8) {
    this.noteOff(note);
    const instrument = this.instrumentIndex;
    this.held.set(note, instrument);
    this.emit('notes');
    await this.ensureAudio();
    // The key may have come up while the audio was starting.
    if (this.held.has(note)) this.audio.noteOn(instrument, note, velocity);
  }

  noteOff(note: number) {
    const instrument = this.held.get(note);
    if (instrument === undefined) return;
    this.held.delete(note);
    this.audio.noteOff(instrument, note);
    this.emit('notes');
  }

  private fromAudio(m: FromWorklet) {
    if (m.type === 'pos') {
      const { playing, order, pattern, row } = m;
      this.transport = { playing, order, pattern, row };
      this.emit('transport');
      return;
    }
    if (this.transport.playing !== m.playing) {
      this.transport = { ...this.transport, playing: m.playing };
      this.emit('transport');
    }
    this.emit('meters', m);
  }
}

export const store = new Store();
