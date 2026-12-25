import { AudioHost } from '../audio/host';
import type { FromWorklet } from '../engine/protocol';
import type { Keys } from '../engine/strip';
import { compareSongs, type Change } from '../song/compare';
import { deleteInstrument, type Region } from '../song/edit';
import type { Moved } from '../song/moved';
import { MAX_NOTE, MIN_NOTE } from '../song/notes';
import { followSlot, moveSlot, slotAfterMove } from '../song/order';
import { cloneSong, isInstrumentAudible } from '../song/song';
import { MAX_INSTRUMENTS, MAX_SLOTS, type Instrument, type Pattern, type Song } from '../song/types';
import { SONGS } from '../songs';
import { Emitter } from './emitter';
import { History, type Step } from './history';
import { PLAIN_MIDI, renumber, sideOf, type MidiHalf, type MidiSetup, type MidiSide } from './midi-setup';
import { MY_SONGS, SongLibrary, newId, type Backup } from './song-library';

export type View = 'tracker' | 'synth' | 'mixer';

export interface Cursor {
  row: number;
  track: number;
  /** Position within the cell, see COLUMN in ui/tracker/columns.ts. */
  col: number;
}

export interface Transport {
  playing: boolean;
  /** When the row began, in seconds on the clock of the sound. */
  time: number;
  order: number;
  pattern: number;
  row: number;
}

export interface Meters {
  /** One per instrument. */
  peaks: number[];
  /** The keys the song plays on each. */
  keys: Keys[];
  /** Left, right, and how much the compressor is holding back. */
  master: [number, number, number];
  voices: number;
  bpm: number;
}

interface Events {
  /** The song changed. `cells` means only notes in the current pattern did. */
  song: 'all' | 'cells';
  /** Another song was opened, or the saved songs and cassettes changed. */
  library: void;
  /** The cursor, selection, edit mode, octave or step moved. */
  cursor: void;
  /** Edit mode was paused or came back by itself. The page stays where it is. */
  editing: void;
  instrument: void;
  view: void;
  transport: void;
  /** Someone changes the open song, more than by listening to it, or keeps it. */
  work: void;
  /** The song has played to its end, which happens only after `playOnce`. */
  ended: void;
  meters: Meters;
  status: string;
  /** Which live notes are held. */
  notes: void;
  /** A MIDI keyboard was plugged in or out, or set up differently. */
  midi: void;
}

interface ChangeOptions {
  /** Changes sharing a key in quick succession undo as one step. */
  merge?: string;
  /** They do so also with pauses in between. */
  lasting?: boolean;
  /** Pass 'cells' when only notes in the current pattern change, for a cheaper redraw. */
  scope?: Events['song'];
  /** Part of listening, such as muting a track: it does not turn a built-in song into one of your own. */
  listening?: boolean;
}

/** Where someone was in a song they left. */
interface Place extends Pick<Store, 'instrumentIndex' | 'patternIndex' | 'orderPos' | 'cursor' | 'midi'> {
  id: string;
  history: History<Song>;
}

const NO_ROOM = 'There is no room left in the browser to save this song. Press Save to keep it as a file, or empty the trash under Songs.';
const AUTOSAVE_MS = 800;

/** What is added to the keys of the MIDI keyboard, to tell them from the notes played on this computer. */
const MIDI_KEYS = 128;

const clampIndex = (i: number, length: number) => Math.max(0, Math.min(i, length - 1));

/** The numbers of the instruments after one of them is deleted. */
const without = (deleted: number) => (i: number) => (i === deleted ? null : i > deleted ? i - 1 : i);

const EDITING = 'Edit mode: keys write into the pattern';
const RECORDING = 'Recording: keys write into the row that plays';
const NO_SOUND = 'The sound could not start. Check the connection and try again.';

/**
 * The app's state, and the only place that changes it. Views read from here, call its
 * methods, and redraw on its events. It keeps the audio engine and autosave up to date.
 */
class Store extends Emitter<Events> {
  song: Song = SONGS[0].make();
  /** Which saved song this is. Null for a built-in or new one that has not been changed yet, and is not kept. */
  songId: string | null = null;
  readonly library = new SongLibrary();
  readonly audio = new AudioHost();

  // What is being looked at and edited.
  view: View = 'tracker';
  instrumentIndex = 0;
  patternIndex = 0;
  orderPos = 0;
  cursor: Cursor = { row: 0, track: 0, col: 0 };
  selection: Region | null = null;
  editing = false;
  /** Edit mode was on when the song started, and comes back when it stops. */
  private editingLater = false;
  octave = 4;
  step = 1;

  // Playback.
  transport: Transport = { playing: false, time: 0, order: 0, pattern: 0, row: 0 };
  follow = true;
  /** Opening a part of a playing song switched following off, until the next start. */
  private strayed = false;
  loopPattern = false;
  /** Whether what plays, or played last, is one pattern over and over. */
  playsPattern = false;
  /** Edit mode was on when the song was paused, for a recording. */
  private pausedRecording = false;

  /**
   * Live notes being held, by the key that plays them, and the instrument each one started on. Notes played on this
   * computer have their own number as the key. The keys of a MIDI keyboard come after those.
   */
  readonly held = new Map<number, { instrument: number; note: number }>();

  /** The MIDI keyboard. */
  midi = PLAIN_MIDI;
  midiConnected = false;
  /** The next key that is pressed there, or on the piano on the screen, becomes the split point. */
  midiSplitting = false;

  private history = new History<Song>();
  private syncQueued = false;
  /** Where the slots and instruments that the engine knows are now, if they have moved since it got the song. */
  private moved: Moved = {};
  private saveTimer = 0;
  private unsaved = false;
  /** The changes that the browser has no room for are in a file. */
  private inFile = false;
  /** The cassette the open song goes on, if it is not saved yet. */
  private tape = MY_SONGS.id;
  /** Whether the open song is the one being worked on, rather than looked at or listened to. */
  private workingHere = false;
  /** The song being worked on, while another is open. */
  private workingOn: Place | null = null;

  constructor() {
    super();
    this.library.importOld((song) => SONGS.some(({ make }) => JSON.stringify(make()) === JSON.stringify(song)));
    this.songId = this.library.lastOpen();
    if (this.songId) {
      this.song = this.library.load(this.songId)!;
      this.workingHere = true;
      this.library.rememberOpen(this.songId);
    }
    this.audio.setSong(cloneSong(this.song));
    this.audio.onMessage = (m) => this.fromAudio(m);
    this.audio.onLost = () => {
      this.transport = { ...this.transport, playing: false };
      this.resumeEditing();
      this.emit('transport');
      this.status(NO_SOUND);
    };
    // The page may be about to close. A phone only says that it is being hidden.
    window.addEventListener('pagehide', () => this.saveNow());
    document.addEventListener('visibilitychange', () => document.hidden && this.saveNow());
    window.addEventListener('storage', (e) => this.changedInAnotherTab(e.key));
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
  change(fn: (s: Song) => void, { merge = '', lasting = false, scope = 'all', listening = false }: ChangeOptions = {}) {
    if (!listening) this.workHere();
    this.history.record(this.song, merge, undefined, { lasting });
    fn(this.song);
    this.songChanged(scope);
  }

  /** A change from a knob or fader being dragged: undoable, but views are not redrawn under the pointer. */
  tweak(fn: (s: Song) => void, gesture: string) {
    this.workHere();
    this.history.record(this.song, gesture);
    fn(this.song);
    this.queueSync();
    this.queueSave();
  }

  /** A sound parameter of the current instrument. Goes straight to the engine, without resending the song. */
  setParam(id: string, value: number, gesture: string) {
    this.workHere();
    this.history.record(this.song, gesture);
    this.instrument.patch = { ...this.instrument.patch, [id]: value };
    this.audio.setPatch(this.instrumentIndex, this.instrument.patch);
    this.queueSave();
  }

  /** Takes back the last change, says what it was, and goes to where it shows. */
  undo() {
    const step = this.history.undo(this.song);
    // A deleted instrument is back in its place, and the ones after it move down again.
    if (!step) return this.status('Nothing to undo');
    const { deleted } = step;
    if (deleted !== null) this.followInstruments((i) => (i >= deleted ? i + 1 : i));
    this.restore(step, 'Undone', compareSongs(step.state, this.song));
  }

  redo() {
    const step = this.history.redo(this.song);
    if (!step) return this.status('Nothing to redo');
    if (step.deleted !== null) this.followInstruments(without(step.deleted));
    this.restore(step, 'Redone', compareSongs(this.song, step.state));
  }

  private restore({ state: song, lasting }: Step<Song>, done: string, change: Change) {
    const before = this.song.order;
    this.followSlots((slot) => followSlot(before, song.order, slot));
    this.song = song;
    this.clampPosition();
    // After a recording, the cursor stays in the track that was chosen for it, for another try.
    this.goTo(change, lasting ? this.cursor.track : undefined);
    this.songChanged('all');
    this.status(`${done}: ${change.text}`);
  }

  /** Shows the place of a change. While following a playing song, its page stays: the song would turn it back at once. */
  private goTo({ pages, pattern, region, instrument }: Change, track = region?.t0) {
    if (instrument !== undefined && instrument !== this.instrumentIndex) this.selectInstrument(instrument);
    if (pattern !== undefined && this.transport.playing && this.follow && pattern !== this.transport.pattern) return;
    if (pattern !== undefined && pattern !== this.patternIndex && this.song.patterns[pattern]) {
      const slot = this.song.order.indexOf(pattern);
      if (slot >= 0) this.orderPos = slot;
      this.selectPattern(pattern);
    }
    if (pages.length && !pages.includes(this.view)) this.setView(pages[0]);
    if (!region) return;
    const { r0, r1, t0, t1 } = region;
    this.moveCursor({ row: r0, track }, r0 === r1 && t0 === t1 ? null : region);
  }

  /** Moves a slot of the song order. What is selected and what is playing stay the same parts of the song. */
  moveSlot(from: number, to: number) {
    this.change((s) => {
      moveSlot(s.order, from, to);
      this.followSlots((slot) => slotAfterMove(slot, from, to));
    });
  }

  /** Takes out a slot of the song order. The selected one stays selected, or the one after it. */
  removeSlot(pos: number) {
    this.change((s) => {
      s.order.splice(pos, 1);
      this.followSlots((slot) => (slot > pos ? slot - 1 : slot));
    });
    this.selectOrder(this.orderPos);
  }

  /** Keeps the selected slot, and the light on the one that plays, on the same parts of the song. */
  private followSlots(newPlace: (slot: number) => number) {
    this.moved.slots = (this.moved.slots ?? Array.from({ length: MAX_SLOTS }, (_, slot) => slot)).map(newPlace);
    this.orderPos = newPlace(this.orderPos);
    this.transport = { ...this.transport, order: newPlace(this.transport.order) };
  }

  /** Keeps the sound, the keys that are down and the MIDI keyboard on the same instruments when those get other numbers. */
  private followInstruments(newNumber: (instrument: number) => number | null) {
    this.moved.instruments = (this.moved.instruments ?? Array.from({ length: MAX_INSTRUMENTS }, (_, i) => i)).map((i) => (i === null ? null : newNumber(i)));
    this.renumberMidi(newNumber);
    // A key that is down has to let go of the same instrument later.
    for (const [key, playing] of this.held) {
      const instrument = newNumber(playing.instrument);
      if (instrument === null) this.held.delete(key);
      else playing.instrument = instrument;
    }
    this.emit('notes');
  }

  /** Deletes an instrument that no note uses. The ones after it move up. */
  deleteInstrument(index: number) {
    const selected = this.instrumentIndex - (index < this.instrumentIndex ? 1 : 0);
    this.workHere();
    this.history.record(this.song, '', undefined, { deleted: index });
    deleteInstrument(this.song, index);
    this.followInstruments(without(index));
    this.songChanged('all');
    this.selectInstrument(selected);
  }

  // ── Opening songs ──────────────────────────────────────────────────────

  /** Opens a built-in or empty song to look at. The first change makes it one of your own, on `tape`. */
  visit(song: Song, message: string, tape = MY_SONGS.id): boolean {
    if (!this.leave()) return false;
    this.tape = tape;
    this.show(song, null, message);
    return true;
  }

  /** Opens one of the saved songs. */
  openSaved(id: string, message = ''): boolean {
    if (id === this.songId) {
      this.status(message);
      return true;
    }
    const song = this.library.load(id);
    if (!song) this.status('That song is no longer here');
    if (!song || !this.leave()) return false;
    this.show(song, id, message || `Opened "${song.title}"`);
    return true;
  }

  /** Makes the open song one of your own without changing it. Returns false if there is no room for it. */
  keep(): boolean {
    const again = this.songId !== null;
    this.workHere();
    this.queueSave();
    const saved = this.saveNow();
    if (saved && again) this.status(`"${this.song.title}" is saved now`);
    this.emit('library');
    return saved;
  }

  /** The cassette that the open song goes on, if it is kept. */
  keepOn(tape: string) {
    if (!this.songId || !this.library.find(this.songId)) this.tape = tape;
  }

  /** Whether the open song has changes that are not saved, or not yet. */
  get isUnsaved() {
    return this.unsaved;
  }

  /** Keeps a song from a file or a link, next to the others, and opens it. `findTape` may make the cassette for it. */
  openNew(song: Song, findTape: () => string, message: string): boolean {
    let id: string;
    try {
      id = this.library.add(song, findTape());
    } catch {
      return this.visit(song, 'There is no room in the browser to keep this song, but you can listen to it');
    }
    const opened = this.openSaved(id, message);
    this.emit('library');
    return opened;
  }

  /** The song being worked on, while another one is open to listen to. */
  get songToReturnTo(): { id: string; title: string } | null {
    const saved = this.workingOn && this.library.find(this.workingOn.id);
    return saved && !saved.deleted ? { id: saved.id, title: saved.song.title } : null;
  }

  /** Moves a song to the trash. If it is open, another one opens. One with changes that there is no room for stays. */
  trashSong(id: string) {
    if (id === this.songId && !this.saveNow() && !this.inFile) return;
    this.library.trash(id);
    if (id === this.workingOn?.id) this.workingOn = null;
    if (id === this.songId) {
      this.settled();
      this.songId = null;
      this.workingHere = false;
      const next = this.songToReturnTo?.id ?? this.library.songs().find((s) => this.library.load(s.id))?.id;
      if (next) this.openSaved(next, 'Moved to the trash');
      else this.visit(SONGS[0].make(), 'Moved to the trash');
    }
    this.emit('library');
  }

  /** Saves the open song and remembers the place in it. Returns false if it would be lost. */
  private leave(): boolean {
    if (!this.saveNow()) {
      if (!this.inFile) return false;
      // The file has the changes. What is stored here is older, and not a place to return to.
      this.settled();
      this.workingOn = null;
      return true;
    }
    const { songId: id, history, instrumentIndex, patternIndex, orderPos, cursor, midi } = this;
    if (id && this.workingHere) this.workingOn = { id, history, instrumentIndex, patternIndex, orderPos, cursor, midi };
    return true;
  }

  private show(song: Song, id: string | null, message: string) {
    // Another song may start to play at once, and nobody has asked to write into it.
    this.editing = this.editingLater = false;
    this.stop();
    this.moved = { another: true };
    const back = id !== null && id === this.workingOn?.id ? this.workingOn : null;
    if (back) this.workingOn = null;
    this.workingHere = back !== null;
    this.song = song;
    this.songId = id;
    this.history = back?.history ?? new History();
    this.instrumentIndex = back?.instrumentIndex ?? 0;
    this.orderPos = back?.orderPos ?? 0;
    this.patternIndex = back?.patternIndex ?? song.order[0];
    this.cursor = back?.cursor ?? { row: 0, track: 0, col: 0 };
    this.selection = null;
    // Another song has other instruments. The place of the split stays.
    this.setMidi(back?.midi ?? { ...PLAIN_MIDI, splitAt: this.midi.splitAt });
    if (id) this.library.rememberOpen(id);
    this.clampPosition();
    this.queueSync();
    this.emit('library');
    this.emit('song', 'all');
    this.emit('instrument');
    this.emit('cursor');
    this.status(message);
  }

  /** The open song is being changed: it is the one being worked on now, and is kept from here on. */
  private workHere() {
    this.emit('work');
    if (this.workingHere) return;
    this.workingHere = true;
    this.workingOn = null;
    if (!this.songId) {
      this.songId = newId();
      this.song.title = this.library.freeTitle(this.song.title);
      this.library.rememberOpen(this.songId);
      this.status(`"${this.song.title}" is now one of your songs, and is saved automatically`);
    }
    this.emit('library');
  }

  /** Another tab has saved something. If it was this song, shows how it is now, unless it was just changed here too. */
  private changedInAnotherTab(key: string | null) {
    const { songId } = this;
    if (songId && !this.unsaved && this.library.isEntryOf(key, songId)) {
      const song = this.library.load(songId);
      // Safari also reports what this page itself saved just before it was reloaded.
      if (song && JSON.stringify(song) !== JSON.stringify(this.song)) {
        this.history.record(this.song);
        this.song = song;
        this.clampPosition();
        this.queueSync();
        this.emit('song', 'all');
        this.status('This song was changed in another tab');
      }
    }
    this.emit('library');
  }

  private songChanged(scope: Events['song']) {
    this.clampPosition();
    this.emit('song', scope);
    this.queueSync();
    this.queueSave();
  }

  /** Keeps everything that points into the song inside it. */
  private clampPosition() {
    const { song, cursor, selection } = this;
    this.instrumentIndex = clampIndex(this.instrumentIndex, song.instruments.length);
    this.patternIndex = clampIndex(this.patternIndex, song.patterns.length);
    this.orderPos = clampIndex(this.orderPos, song.order.length);
    this.cursor = { ...cursor, row: clampIndex(cursor.row, this.pattern.rows), track: clampIndex(cursor.track, song.tracks.length) };
    if (selection && (Math.max(selection.r0, selection.r1) >= this.pattern.rows || Math.max(selection.t0, selection.t1) >= song.tracks.length)) this.selection = null;
    this.renumberMidi((i) => (i < song.instruments.length ? i : null));
  }

  /** Several changes in one go send the song to the engine once. */
  private queueSync() {
    if (this.syncQueued) return;
    this.syncQueued = true;
    queueMicrotask(() => {
      this.syncQueued = false;
      this.audio.setSong(cloneSong(this.song), this.moved);
      this.moved = {};
    });
  }

  private queueSave() {
    this.unsaved = this.songId !== null;
    this.inFile = false;
    clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => this.saveNow(), AUTOSAVE_MS);
  }

  /** The open song was saved as a file, so it may be left even if there is no room for it here. */
  savedAsFile() {
    this.inFile = true;
  }

  /** All songs, for a backup file, with the open one as it is now. */
  backup(): Backup {
    const { songId: id, song, tape } = this;
    return this.library.backup(this.saveNow() || !id ? undefined : { id, song, tape });
  }

  private settled() {
    clearTimeout(this.saveTimer);
    this.unsaved = false;
  }

  /** Writes the changes that are waiting to be saved, if any. Returns false if there is no room for them. */
  saveNow(): boolean {
    if (!this.unsaved || !this.songId) return true;
    clearTimeout(this.saveTimer);
    try {
      this.library.save(this.songId, this.song, this.tape);
    } catch {
      this.status(NO_ROOM);
      return false;
    }
    this.settled();
    return true;
  }

  // ── Moving around ──────────────────────────────────────────────────────

  setView(view: View) {
    this.view = view;
    this.emit('view');
  }

  /** Notes that are played are written where the song is, and not at the cursor. */
  get recording() {
    return this.editing && this.transport.playing && this.follow && this.view === 'tracker';
  }

  setEditing(on: boolean) {
    this.editing = on;
    this.editingLater = false;
    this.status(!on ? 'Edit mode off: keys only play' : this.recording ? RECORDING : EDITING);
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
    // After a pause the song goes on from the part that was opened.
    if (this.paused && pos !== this.transport.order) this.stop();
    if (this.transport.playing && this.follow) {
      this.setFollow(false);
      this.strayed = true;
      this.status('Follow is off: this part stays open while the song continues');
    }
    this.selectOrder(pos);
  }

  // ── Playing ────────────────────────────────────────────────────────────

  /** Browsers allow sound only after a click or key press; this waits until it is running. */
  async ensureAudio() {
    if (this.audio.running) return true;
    try {
      await this.audio.start();
    } catch {
      if (!this.transport.playing) this.resumeEditing();
      this.status(NO_SOUND);
      return false;
    }
    return true;
  }

  /** Plays from the selected slot of the song order, or loops the pattern if that is switched on. */
  play() {
    this.pauseEditing();
    return this.start();
  }

  /** Plays the same way, and writes what is played into the song. */
  async record() {
    this.setView('tracker');
    this.setFollow(true);
    this.setEditing(true);
    const { song } = this;
    if (this.paused) {
      this.pausedRecording = true;
      if (!(await this.resume())) return;
    }
    if (!this.transport.playing && !(await this.start())) return;
    if (this.editing && this.song === song) this.status(RECORDING);
  }

  /** The song that starts is there to be heard. Without this, playing along would write into it by accident. */
  private pauseEditing() {
    if (this.transport.playing || !this.editing) return;
    this.editing = false;
    this.editingLater = true;
    this.status('Edit mode is off while the song plays. The record button switches it on');
    this.emit('editing');
  }

  private resumeEditing() {
    if (!this.editingLater) return;
    this.editing = true;
    this.editingLater = false;
    this.status(EDITING);
    this.emit('editing');
  }

  /** Counts starts and stops, so that a start which had to wait for the sound knows whether it is still wanted. */
  private wish = 0;

  private async start() {
    const wish = ++this.wish;
    if (this.strayed && !this.transport.playing) this.setFollow(true);
    const sounds = await this.ensureAudio();
    if (wish !== this.wish) return false;
    this.playsPattern = this.loopPattern;
    this.audio.play(this.loopPattern ? 'pattern' : 'song', this.orderPos, this.patternIndex);
    return sounds;
  }

  /** Plays from a slot of the song order, also in the middle of a song, and follows along. */
  playSlot(pos: number) {
    this.setFollow(true);
    this.selectOrder(pos);
    return this.play();
  }

  async playFromCursor() {
    this.pauseEditing();
    const wish = ++this.wish;
    await this.ensureAudio();
    if (wish !== this.wish) return;
    this.playsPattern = true;
    this.emit('transport');
    this.audio.play('pattern', this.orderPos, this.patternIndex, this.cursor.row);
  }

  stop() {
    this.wish++;
    this.audio.stop();
    // It had not begun yet, so nothing will say that it stopped.
    if (!this.transport.playing) this.resumeEditing();
  }

  /** Whether the song stands still in the middle, and would go on from there. For everything else it is a song that stopped. */
  get paused() {
    return this.audio.paused;
  }

  pause() {
    this.wish++;
    if (this.paused) {
      // It may have been about to go on.
      this.resumeEditing();
      return;
    }
    const { place } = this.audio;
    if (!place) {
      // It may have been waiting for the sound.
      this.stop();
      return;
    }
    this.pausedRecording = this.editing;
    this.audio.setPaused(true);
    // Right after the start, only the sound knows where that was.
    const { order, pattern, row } = this.transport.playing ? this.transport : place;
    this.transport = { ...this.transport, order, pattern, row, playing: false };
    this.resumeEditing();
    this.emit('transport');
  }

  /** Goes on after a pause, or starts the song. Returns whether it does. */
  async resume(): Promise<boolean> {
    if (!this.paused) {
      // A call may have silenced a song that still plays, as far as anyone here knows.
      if (this.transport.playing) {
        this.audio.wake();
        return this.ensureAudio();
      }
      return this.play();
    }
    // Who was recording goes on doing so. Otherwise it is as when a song starts.
    if (!this.pausedRecording) this.pauseEditing();
    const wish = ++this.wish;
    if (!(await this.ensureAudio()) || !this.paused || wish !== this.wish) return false;
    if (!this.audio.running) {
      this.resumeEditing();
      this.status('The sound cannot start at the moment. The song is still paused.');
      return false;
    }
    this.audio.setPaused(false);
    // The song may have been changed in the meantime.
    const { order, pattern } = this.transport;
    this.transport = { ...this.transport, playing: true, pattern: this.playsPattern ? pattern : (this.song.order[order] ?? pattern), time: this.audio.now };
    this.emit('transport');
    return true;
  }

  togglePlay() {
    if (this.paused) void this.resume();
    else if (this.transport.playing) this.stop();
    else void this.play();
  }

  /** Whether songs stop at their end, instead of starting again. */
  playOnce(on: boolean) {
    this.audio.setOnce(on);
  }

  setLoopPattern(on: boolean) {
    this.loopPattern = this.playsPattern = on;
    // In a pause it is a setting for later. A loop is of the pattern on the page, so if that is another one, it starts there.
    if (this.paused && on && this.patternIndex !== this.transport.pattern) this.stop();
    else if (this.paused) this.audio.setMode(on ? 'pattern' : 'song');
    this.emit('transport');
    if (this.transport.playing) void this.play();
  }

  /** Plays a note live until noteOff, on the selected instrument unless told otherwise. */
  async noteOn(note: number, velocity = 0.8, { key = note, instrument = this.instrumentIndex } = {}) {
    // While the song stands still, nothing sounds, and so the key would not either.
    if (this.paused) this.stop();
    this.noteOff(key);
    const playing = { instrument, note };
    this.held.set(key, playing);
    if (!isInstrumentAudible(this.song, instrument)) this.status(`${this.song.instruments[instrument].name} is silent: see its M and S buttons in the mixer`);
    this.emit('notes');
    await this.ensureAudio();
    // The key may have come up while the audio was starting.
    if (this.held.get(key) === playing) this.audio.noteOn(playing.instrument, key, note, velocity);
  }

  noteOff(key: number) {
    const playing = this.held.get(key);
    if (!playing) return;
    this.held.delete(key);
    this.audio.noteOff(playing.instrument, key);
    this.emit('notes');
  }

  // ── The MIDI keyboard ──────────────────────────────────────────────────

  /** Plays a key of the MIDI keyboard. Returns what it played, or null if that is not a note. */
  midiNoteOn(key: number, velocity: number): { key: number; note: number; instrument: number } | null {
    if (this.midiSplitting) {
      this.splitMidiAt(key);
      return null;
    }
    const { instrument, octaves } = this.midi[sideOf(this.midi, key)];
    const played = { key: MIDI_KEYS + key, note: key + octaves * 12, instrument: instrument ?? this.instrumentIndex };
    if (played.note < MIN_NOTE || played.note > MAX_NOTE) return null;
    void this.noteOn(played.note, velocity, { key: played.key, instrument: played.instrument });
    return played;
  }

  midiNoteOff(key: number) {
    this.noteOff(MIDI_KEYS + key);
  }

  setMidiConnected(on: boolean) {
    if (on === this.midiConnected) return;
    this.midiConnected = on;
    this.midiSplitting = false;
    // Nobody can let go of a key that is unplugged.
    if (!on) for (const key of [...this.held.keys()]) if (key >= MIDI_KEYS) this.noteOff(key);
    this.emit('midi');
  }

  setMidiHalf(side: MidiSide, changes: Partial<MidiHalf>) {
    this.setMidi({ ...this.midi, [side]: { ...this.midi[side], ...changes } });
  }

  setMidiSplit(split: boolean) {
    this.setMidi({ ...this.midi, split });
  }

  /** Waits for a key to split the keyboard at, or stops waiting. */
  askForMidiSplit(on: boolean) {
    this.midiSplitting = on;
    if (on) this.status('Press the lowest key of the right half, on the MIDI keyboard or on the piano on the screen');
    this.emit('midi');
  }

  splitMidiAt(key: number) {
    this.setMidi({ ...this.midi, splitAt: key });
  }

  /** Keeps the MIDI keyboard on its instruments when those get other numbers. */
  private renumberMidi(newNumber: (instrument: number) => number | null) {
    const { left, right } = this.midi;
    if ([left, right].some(({ instrument: i }) => i !== null && newNumber(i) !== i)) this.setMidi(renumber(this.midi, newNumber));
  }

  private setMidi(midi: MidiSetup) {
    this.midi = midi;
    this.midiSplitting = false;
    this.emit('midi');
  }

  private fromAudio(m: FromWorklet) {
    if (m.type === 'pos') {
      const { playing, order, pattern, row, time } = m;
      // The last rows before a pause may still be on their way.
      this.transport = { playing: playing && !this.paused, order, pattern, row, time };
      if (!playing) this.resumeEditing();
      this.emit('transport');
      return;
    }
    if (m.type === 'ended') {
      this.transport = { ...this.transport, playing: false };
      this.resumeEditing();
      this.emit('transport');
      this.emit('ended');
      return;
    }
    const playing = m.playing && !this.paused;
    if (this.transport.playing !== playing) {
      this.transport = { ...this.transport, playing };
      if (!playing) this.resumeEditing();
      this.emit('transport');
    }
    this.emit('meters', m);
  }
}

export const store = new Store();
