import { AudioHost } from '../audio/host';
import type { FromWorklet } from '../engine/worklet';
import { demoSong } from '../song/demo';
import { cloneSong, validateSong } from '../song/song';
import type { Song } from '../song/types';
import { Emitter } from './dom';

export type View = 'tracker' | 'synth' | 'mixer';

export interface Cursor {
  row: number;
  track: number;
  /** 0 note, 1-2 instrument digits, 3-4 volume digits, 5 effect, 6-7 parameter digits */
  col: number;
}

export interface Selection {
  r0: number;
  t0: number;
  r1: number;
  t1: number;
}

export interface PlayState {
  playing: boolean;
  order: number;
  pattern: number;
  row: number;
}

export interface Meters {
  peaks: number[];
  master: [number, number, number];
  voices: number;
  bpm: number;
}

type Events = {
  song: { structural: boolean };
  cursor: void;
  inst: void;
  view: void;
  play: PlayState;
  meters: Meters;
  status: string;
  notes: void;
};

const STORAGE_KEY = 'afterglow.song.v1';
const HISTORY_LIMIT = 150;

class Store extends Emitter<Events> {
  song: Song;
  inst = 0;
  pattern = 0;
  orderPos = 0;
  cursor: Cursor = { row: 0, track: 0, col: 0 };
  sel: Selection | null = null;
  edit = false;
  octave = 4;
  step = 1;
  view: View = 'tracker';
  follow = true;
  loopPattern = false;
  play: PlayState = { playing: false, order: 0, pattern: 0, row: 0 };
  /** Notes currently held on the live keyboard (for the on-screen keys). */
  held = new Set<number>();
  readonly audio = new AudioHost();

  private undoStack: { song: Song; key: string; time: number }[] = [];
  private redoStack: Song[] = [];
  private syncQueued = false;
  private saveTimer = 0;

  constructor() {
    super();
    this.song = this.loadSaved() ?? demoSong();
    this.audio.setSong(cloneSong(this.song));
    this.audio.onMessage = (m) => this.fromAudio(m);
  }

  private loadSaved(): Song | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? validateSong(JSON.parse(raw)) : null;
    } catch {
      return null;
    }
  }

  private fromAudio(m: FromWorklet) {
    if (m.type === 'pos') {
      this.play = { playing: m.playing, order: m.order, pattern: m.pattern, row: m.row };
      this.emit('play', this.play);
    } else {
      if (this.play.playing !== m.playing) {
        this.play = { ...this.play, playing: m.playing };
        this.emit('play', this.play);
      }
      this.emit('meters', { peaks: m.peaks, master: m.master, voices: m.voices, bpm: m.bpm });
    }
  }

  status(text: string) {
    this.emit('status', text);
  }

  /** Changes the song, with undo. Edits sharing a key within a second count as one step. */
  mutate(fn: (s: Song) => void, key = '', structural = false) {
    const now = performance.now();
    const top = this.undoStack[this.undoStack.length - 1];
    if (!(key && top && top.key === key && now - top.time < 1000)) {
      this.undoStack.push({ song: cloneSong(this.song), key, time: now });
      if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    } else {
      top.time = now;
    }
    this.redoStack = [];
    fn(this.song);
    this.afterChange(structural);
  }

  /** A sound parameter changed: tell the engine right away, without resending the song. */
  setParam(inst: number, id: string, value: number, key: string) {
    const i = this.song.instruments[inst];
    if (!i) return;
    const now = performance.now();
    const top = this.undoStack[this.undoStack.length - 1];
    if (!(top && top.key === key && now - top.time < 1500)) {
      this.undoStack.push({ song: cloneSong(this.song), key, time: now });
      if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    } else top.time = now;
    this.redoStack = [];
    i.patch = { ...i.patch, [id]: value };
    this.audio.setPatch(inst, i.patch);
    this.scheduleSave();
  }

  /**
   * A small change from a knob or fader (mix, effects, song settings): saved and sent
   * to the engine, with undo, but without asking the views to redraw mid-drag.
   */
  tweak(fn: (s: Song) => void, key: string) {
    const now = performance.now();
    const top = this.undoStack[this.undoStack.length - 1];
    if (!(top && top.key === key && now - top.time < 1500)) {
      this.undoStack.push({ song: cloneSong(this.song), key, time: now });
      if (this.undoStack.length > HISTORY_LIMIT) this.undoStack.shift();
    } else top.time = now;
    this.redoStack = [];
    fn(this.song);
    this.queueSync();
    this.scheduleSave();
  }

  private afterChange(structural: boolean) {
    this.clampState();
    this.emit('song', { structural });
    this.queueSync();
    this.scheduleSave();
  }

  private queueSync() {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      this.audio.setSong(cloneSong(this.song));
    });
  }

  private scheduleSave() {
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.song));
      } catch {
        this.status('Could not autosave: browser storage is full');
      }
    }, 800);
  }

  undo() {
    const prev = this.undoStack.pop();
    if (!prev) return this.status('Nothing to undo');
    this.redoStack.push(cloneSong(this.song));
    this.song = prev.song;
    this.afterChange(true);
    this.status('Undone');
  }

  redo() {
    const next = this.redoStack.pop();
    if (!next) return this.status('Nothing to redo');
    this.undoStack.push({ song: cloneSong(this.song), key: '', time: 0 });
    this.song = next;
    this.afterChange(true);
    this.status('Redone');
  }

  /** Replaces the whole song (new, open, demo); the old one can be undone back. */
  replaceSong(song: Song, message: string) {
    this.stop();
    this.undoStack.push({ song: cloneSong(this.song), key: '', time: 0 });
    this.redoStack = [];
    this.song = song;
    this.inst = 0;
    this.pattern = song.order[0] ?? 0;
    this.orderPos = 0;
    this.cursor = { row: 0, track: 0, col: 0 };
    this.sel = null;
    this.afterChange(true);
    this.emit('inst', undefined);
    this.emit('cursor', undefined);
    this.status(message);
  }

  private clampState() {
    const s = this.song;
    this.inst = Math.min(this.inst, s.instruments.length - 1);
    this.pattern = Math.min(this.pattern, s.patterns.length - 1);
    this.orderPos = Math.min(this.orderPos, s.order.length - 1);
    const rows = s.patterns[this.pattern].rows;
    this.cursor.row = Math.min(this.cursor.row, rows - 1);
    this.cursor.track = Math.min(this.cursor.track, s.tracks.length - 1);
  }

  get currentPattern() {
    return this.song.patterns[this.pattern];
  }

  setView(v: View) {
    this.view = v;
    this.emit('view', undefined);
  }

  selectInst(i: number) {
    this.inst = Math.max(0, Math.min(i, this.song.instruments.length - 1));
    this.emit('inst', undefined);
  }

  selectPattern(p: number) {
    this.pattern = Math.max(0, Math.min(p, this.song.patterns.length - 1));
    this.sel = null;
    this.clampState();
    this.emit('song', { structural: true });
    this.emit('cursor', undefined);
  }

  selectOrder(pos: number) {
    this.orderPos = Math.max(0, Math.min(pos, this.song.order.length - 1));
    this.selectPattern(this.song.order[this.orderPos]);
  }

  // ── Transport ──────────────────────────────────────────────────────────
  async ensureAudio() {
    if (!this.audio.running) await this.audio.start();
  }

  async playSong(fromStart = false) {
    await this.ensureAudio();
    if (this.loopPattern) this.audio.play('pattern', this.orderPos, this.pattern, 0);
    else this.audio.play('song', fromStart ? 0 : this.orderPos, this.pattern, 0);
  }

  async playFromCursor() {
    await this.ensureAudio();
    this.audio.play('pattern', this.orderPos, this.pattern, this.cursor.row);
  }

  stop() {
    this.audio.stop();
  }

  togglePlay() {
    if (this.play.playing) this.stop();
    else void this.playSong();
  }

  async noteOn(note: number, vel = 0.8, inst = this.inst) {
    await this.ensureAudio();
    this.audio.noteOn(inst, note, vel);
    this.held.add(note);
    this.emit('notes', undefined);
  }

  noteOff(note: number, inst = this.inst) {
    this.audio.noteOff(inst, note);
    this.held.delete(note);
    this.emit('notes', undefined);
  }
}

export const store = new Store();
