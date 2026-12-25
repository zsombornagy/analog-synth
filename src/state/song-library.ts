// The songs people make, kept in this browser on cassettes. Nothing here deletes a song except `purge`, and that takes
// only songs that are in the trash.

import { withoutShelves } from '../song/machines';
import { packSong, unpackSong, type PackedSong } from '../song/pack';
import { validateSong } from '../song/validate';
import type { Song } from '../song/types';
import { TAPES } from '../songs';
import { storageKey } from '../version';
import { MemoryStorage, allowed, type Store } from './storage';

/** A folder of songs. */
export interface Tape {
  id: string;
  name: string;
  created: number;
  /** The ids of its songs in the order they were put in. Those that are not in it come last, the newest at the end. */
  order?: string[];
}

export interface SavedSong {
  id: string;
  /** The cassette it is on. */
  tape: string;
  created: number;
  updated: number;
  /** When it went to the trash. */
  deleted?: number;
  /** The `updated` it had when it came from a backup or was found in one. Until it changes, it is safe there. */
  inBackup?: number;
  song: PackedSong;
}

/** A file with every song and cassette in it. */
export interface Backup {
  app: 'afterglow';
  kind: 'backup';
  format: number;
  exported: string;
  tapes: Tape[];
  songs: SavedSong[];
}

/** The cassette that is always there. A song whose own cassette is gone is on this one. */
export const MY_SONGS: Tape = { id: 'mine', name: 'My songs', created: 0 };
/** Appears with the first song opened from a link. */
export const FROM_FRIENDS: Omit<Tape, 'created'> = { id: 'friends', name: 'From friends' };

// One entry per song, so that two open tabs with different songs leave each other's alone.
const SONG_KEY = storageKey('songs.v1.');
const TAPE_KEY = storageKey('tapes.v1.');
const OPEN_KEY = storageKey('open.v1');
const BACKUP_KEY = storageKey('lastBackup.v1');
const SUGGESTED_KEY = storageKey('backupSuggested.v1');
const DAY = 24 * 3600 * 1000;
/** Between two suggestions to make a backup. */
const REST_DAYS = 3;
/** The only song that versions before 0.14 kept. */
const OLD_KEY = storageKey('song.v1');
const BACKUP_FORMAT = 1;

/** `title`, or `title 2`, `title 3`… whichever is free. A number that belongs to the title stays: `Channel 7 (2)`. */
export function uniqueTitle(title: string, taken: Iterable<string>): string {
  const titles = new Set(taken);
  if (!titles.has(title)) return title;
  const plain = title.replace(/ \(\d+\)$/, '');
  const stem = plain.replace(/ \d+$/, '');
  const ownNumber = plain !== title || (stem !== title && !titles.has(stem));
  const copy = (n: number) => (ownNumber ? `${plain} (${n})` : `${stem} ${n}`);
  for (let n = 2; ; n++) if (!titles.has(copy(n))) return copy(n);
}

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const isTape = (t: Tape | null): t is Tape => typeof t?.id === 'string' && typeof t.name === 'string';
const isSavedSong = (s: SavedSong | null): s is SavedSong =>
  typeof s?.id === 'string' && typeof s.song?.title === 'string' && Array.isArray(s.song.patterns) && Array.isArray(s.song.instruments);
export const isBackup = (data: unknown): data is Backup => {
  const d = data as Partial<Backup> | null;
  return d?.app === 'afterglow' && d.kind === 'backup';
};

/**
 * Finds the same music, whatever it is called. What there is to know about `packed` is worked out once, for a whole
 * library of songs to be compared with it. Those may be from before some of today's controls existed.
 */
function sameMusicAs(packed: PackedSong): (saved: PackedSong) => boolean {
  const textOf = (song: PackedSong) => JSON.stringify({ ...song, title: '' });
  const text = textOf(packed);
  const patterns = JSON.stringify(packed.patterns);
  return (saved) => {
    if (textOf(saved) === text) return true;
    // Reading a song takes time, so only one with the same notes is worth it.
    if (JSON.stringify(saved.patterns) !== patterns) return false;
    try {
      return textOf(packSong(unpackSong(saved))) === text;
    } catch {
      return false;
    }
  };
}

const hasShelf = (song: PackedSong) => song.instruments.some((inst) => inst.shelf);

/** Methods that store something throw if the browser has no room for it. */
export class SongLibrary {
  /** False when nothing is left after the page closes. */
  readonly durable: boolean;
  private readonly storage: Store;
  /** The last backup, for when there was no room to remember it. */
  private madeAt = 0;

  constructor(
    storage: Store | null = allowed('localStorage'),
    /** What this tab alone remembers. */
    private readonly tab: Store | null = allowed('sessionStorage'),
    private readonly now: () => number = Date.now,
  ) {
    this.durable = storage !== null;
    this.storage = storage ?? new MemoryStorage();
  }

  // ── Songs ──────────────────────────────────────────────────────────────

  /** All songs outside the trash, the last changed first. */
  songs(): SavedSong[] {
    return this.everySong().filter((s) => !s.deleted).sort((a, b) => b.updated - a.updated);
  }

  /** The songs in the trash, the last deleted first. */
  trashed(): SavedSong[] {
    return this.everySong().filter((s) => s.deleted).sort((a, b) => b.deleted! - a.deleted!);
  }

  private everySong(): SavedSong[] {
    return this.all<SavedSong>(SONG_KEY).filter(isSavedSong);
  }

  find(id: string): SavedSong | null {
    const saved = this.read<SavedSong>(SONG_KEY + id);
    return isSavedSong(saved) ? saved : null;
  }

  /** The song itself, or null if it is gone, in the trash or damaged. */
  load(id: string): Song | null {
    const saved = this.find(id);
    if (!saved || saved.deleted) return null;
    try {
      return unpackSong(saved.song);
    } catch {
      return null;
    }
  }

  /** Stores a song as it is now. One that is not there, or no longer, is added to `tape`. */
  save(id: string, song: Song, tape = MY_SONGS.id) {
    this.write(this.entry(id, song, tape));
  }

  private entry(id: string, song: Song, tape: string): SavedSong {
    const now = this.now();
    const { deleted: _, ...before } = this.find(id) ?? { id, tape, created: now };
    // In the same form as one that was read back, so that the two can be compared.
    return { ...before, updated: now, song: packSong(validateSong(song)) };
  }

  /** Adds a song that came from elsewhere, and returns its id. If the same music is already here, that is the one. */
  add(song: Song, tape = MY_SONGS.id): string {
    const packed = packSong(song);
    // What came by link has no shelf, and is still the same song.
    const shelf = hasShelf(packed);
    const isSame = sameMusicAs(packed);
    const same = this.songs().find((s) => isSame(shelf ? s.song : withoutShelves(s.song)));
    if (same) return same.id;
    const id = newId();
    this.save(id, { ...song, title: this.freeTitle(song.title) }, tape);
    return id;
  }

  copy(id: string) {
    const saved = this.find(id);
    if (!saved) return;
    const now = this.now();
    this.write({ ...saved, id: newId(), created: now, updated: now, song: { ...saved.song, title: this.freeTitle(saved.song.title) } });
  }

  /** Puts a song on another cassette, at the end. */
  move(id: string, tape: string) {
    const saved = this.find(id);
    if (!saved || this.tapeOf(saved) === tape) return;
    const order = this.inOrder(tape).map((s) => s.id);
    this.write({ ...saved, tape });
    this.tryOrder(tape, [...order, id]);
  }

  trash(id: string) {
    const saved = this.find(id);
    if (saved) this.write({ ...saved, deleted: this.now() });
  }

  restore(id: string) {
    const saved = this.find(id);
    if (!saved) return;
    const { deleted: _, ...rest } = saved;
    this.write({ ...rest, song: { ...saved.song, title: this.freeTitle(saved.song.title) } });
  }

  /** Deletes a song in the trash for good. */
  purge(id: string) {
    if (this.find(id)?.deleted) this.storage.removeItem(SONG_KEY + id);
  }

  freeTitle(title: string): string {
    return uniqueTitle(title, this.songs().map((s) => s.song.title));
  }

  // ── Cassettes ──────────────────────────────────────────────────────────

  tapes(): Tape[] {
    const stored = this.all<Tape>(TAPE_KEY).filter(isTape).sort((a, b) => a.created - b.created);
    return stored.some((t) => t.id === MY_SONGS.id) ? stored : [MY_SONGS, ...stored];
  }

  /** The name of a cassette, also of one that comes with the app. */
  tapeName(id: string): string {
    return [...TAPES, ...this.tapes()].find((t) => t.id === id)?.name ?? MY_SONGS.name;
  }

  /** The id of the cassette a song is on. */
  tapeOf(saved: SavedSong, tapes = this.tapes()): string {
    return tapes.some((t) => t.id === saved.tape) ? saved.tape : MY_SONGS.id;
  }

  /** The songs on a cassette, in its order. */
  songsOn(id: string): SavedSong[] {
    return this.inOrder(id).filter((s) => !s.deleted);
  }

  /** With those in the trash, which come back to their places. */
  private inOrder(id: string): SavedSong[] {
    const tapes = this.tapes();
    const order = tapes.find((t) => t.id === id)?.order ?? [];
    const place = ({ id: song }: SavedSong) => (order.includes(song) ? order.indexOf(song) : order.length);
    return this.everySong().filter((s) => this.tapeOf(s, tapes) === id).sort((a, b) => place(a) - place(b) || a.created - b.created);
  }

  private writeOrder(id: string, order: string[]) {
    const tape = this.tapes().find((t) => t.id === id);
    if (tape) this.writeTape({ ...tape, order });
  }

  /** For when the order is not what someone asked for. Without room for it, the songs still show, only elsewhere. */
  private tryOrder(id: string, order: string[]) {
    try {
      this.writeOrder(id, order);
    } catch {
      // Full.
    }
  }

  /** Moves a song up or down on its cassette, to the place where the song `to` is. */
  moveOnTape(id: string, to: string) {
    const saved = this.find(id);
    if (!saved || id === to) return;
    const tape = this.tapeOf(saved);
    const order = this.inOrder(tape).map((s) => s.id);
    const [from, at] = [order.indexOf(id), order.indexOf(to)];
    if (at < 0) return;
    order.splice(from, 1);
    order.splice(at, 0, id);
    this.writeOrder(tape, order);
  }

  addTape(name: string, id = newId(), order?: string[]): string {
    this.writeTape({ id, name: uniqueTitle(name, this.tapes().map((t) => t.name)), created: this.now(), ...(order ? { order } : {}) });
    return id;
  }

  renameTape(id: string, name: string) {
    const tape = this.tapes().find((t) => t.id === id);
    if (tape && name && name !== tape.name) this.writeTape({ ...tape, name });
  }

  /** Removes a cassette. Its songs are then on My songs. */
  removeTape(id: string) {
    if (id === MY_SONGS.id) return;
    const order = [MY_SONGS.id, id].flatMap((tape) => this.inOrder(tape).map((s) => s.id));
    const songs = this.everySong().filter((s) => s.tape === id);
    for (const s of songs) this.write({ ...s, tape: MY_SONGS.id });
    this.storage.removeItem(TAPE_KEY + id);
    if (songs.length) this.tryOrder(MY_SONGS.id, order);
  }

  /** The cassette for songs from links. */
  friendsTape(): string {
    const { id, name } = FROM_FRIENDS;
    return this.tapes().some((t) => t.id === id) ? id : this.addTape(name, id);
  }

  // ── Which song was open ────────────────────────────────────────────────

  /** The song to start with: this tab's last one, else the last one of any tab, else the last changed. */
  lastOpen(): string | null {
    let mine: string | null = null;
    try {
      mine = this.tab?.getItem(OPEN_KEY) ?? null;
    } catch {
      // Blocked.
    }
    const candidates = [mine, this.storage.getItem(OPEN_KEY), ...this.songs().map((s) => s.id)];
    return candidates.find((id) => id !== null && this.load(id)) ?? null;
  }

  rememberOpen(id: string) {
    for (const storage of [this.tab, this.storage]) {
      try {
        storage?.setItem(OPEN_KEY, id);
      } catch {
        // It only decides which song opens first next time.
      }
    }
  }

  /** Whether a change in the browser's storage, made by another tab, was to this song. */
  isEntryOf(key: string | null, id: string): boolean {
    return key === SONG_KEY + id;
  }

  // ── Backups ────────────────────────────────────────────────────────────

  /** Everything, the trash included. A song that there was no room to save can come along as it is now. */
  backup(unsaved?: { id: string; song: Song; tape: string }): Backup {
    let songs = this.everySong();
    if (unsaved) songs = [...songs.filter((s) => s.id !== unsaved.id), this.entry(unsaved.id, unsaved.song, unsaved.tape)];
    return { app: 'afterglow', kind: 'backup', format: BACKUP_FORMAT, exported: new Date(this.now()).toISOString(), tapes: this.tapes(), songs };
  }

  /** When the last backup was made, or 0. */
  get lastBackup(): number {
    return Math.max(this.madeAt, Number(this.storage.getItem(BACKUP_KEY)) || 0);
  }

  backupMade() {
    this.madeAt = this.now();
    this.storage.setItem(BACKUP_KEY, String(this.madeAt));
  }

  /**
   * How many songs are not in the last backup as they are now, if it is time to say so. It is not in the first days
   * after a backup or after the last time, and not before one of the songs is a day old.
   */
  needsBackup(restDays = REST_DAYS): number {
    if (!this.durable) return 0;
    const now = this.now();
    const last = Math.max(this.lastBackup, Number(this.storage.getItem(SUGGESTED_KEY)) || 0);
    if (now - last < restDays * DAY) return 0;
    const missing = this.songs().filter((s) => s.updated > this.lastBackup && s.updated !== s.inBackup);
    return missing.some((s) => now - s.created > DAY) ? missing.length : 0;
  }

  backupSuggested() {
    try {
      this.storage.setItem(SUGGESTED_KEY, String(this.now()));
    } catch {
      // Without room for it, it is suggested again next time, when a backup is needed all the more.
    }
  }

  /**
   * Adds what is in a backup and not here yet, and takes songs back out of the trash. A song that is here but different
   * comes in next to it. Opening the same backup again adds nothing.
   */
  restoreBackup(backup: Backup): { added: number; already: number; broken: number; noRoom: number } {
    if (!(backup.format <= BACKUP_FORMAT)) throw new Error('it was made with a newer version. Reload the page to update');
    if (!Array.isArray(backup.songs) || !Array.isArray(backup.tapes)) throw new Error('the backup is damaged');
    this.restoreTapes(backup.tapes);
    const count = { added: 0, already: 0, broken: 0, noRoom: 0 };
    for (const s of backup.songs) count[this.restoreSong(s)]++;
    return count;
  }

  private restoreTapes(tapes: Tape[]) {
    const here = new Map(this.tapes().map((t) => [t.id, t]));
    for (const t of tapes) {
      if (!isTape(t)) continue;
      const name = t.name.slice(0, 24);
      try {
        const order = Array.isArray(t.order) ? t.order.filter((id) => typeof id === 'string') : undefined;
        if (!here.has(t.id)) this.addTape(name, t.id, order);
        // My songs is always here, but may have got its name there.
        else if (t.id === MY_SONGS.id && this.tapes().some((mine) => mine.id === t.id && mine.name === MY_SONGS.name)) this.renameTape(t.id, name);
        // Songs that were never put in order here get the one they had there.
        if (order && here.has(t.id) && !here.get(t.id)!.order) this.writeOrder(t.id, order);
      } catch {
        // No room for a label. The songs then go on My songs.
      }
    }
  }

  private restoreSong(s: SavedSong): 'added' | 'already' | 'broken' | 'noRoom' {
    let song: PackedSong;
    try {
      if (!isSavedSong(s)) return 'broken';
      song = packSong(unpackSong(s.song));
    } catch {
      return 'broken';
    }
    const sameId = this.find(s.id);
    // It may have come in next to a changed one before, under an id of its own.
    const isSame = sameMusicAs(song);
    const same = sameId && [sameId, ...this.songs(), ...this.trashed()].find((other) => isSame(other.song));
    if (same && (!same.deleted || s.deleted)) {
      try {
        if (same.inBackup !== same.updated) this.write({ ...same, inBackup: same.updated });
      } catch {
        // Then a backup may be suggested without need.
      }
      return 'already';
    }
    const time = (t: unknown) => (typeof t === 'number' && Number.isFinite(t) ? t : this.now());
    const updated = time(s.updated);
    try {
      if (same) {
        this.restore(same.id);
        this.write({ ...this.find(same.id)!, inBackup: this.find(same.id)!.updated });
      }
      else this.write({
        id: sameId ? newId() : s.id,
        tape: String(s.tape),
        created: time(s.created),
        updated,
        inBackup: updated,
        ...(s.deleted ? { deleted: time(s.deleted) } : {}),
        song: s.deleted ? song : { ...song, title: this.freeTitle(song.title) },
      });
      return 'added';
    } catch {
      return 'noRoom';
    }
  }

  /** Brings in the one song that earlier versions kept, unless it is one of the built-in ones. Returns its id. */
  importOld(isBuiltIn: (song: Song) => boolean): string | null {
    const old = this.storage.getItem(OLD_KEY);
    if (!old) return null;
    try {
      const song = validateSong(JSON.parse(old));
      const id = isBuiltIn(song) ? null : this.add(song);
      this.storage.removeItem(OLD_KEY);
      return id;
    } catch {
      // Unreadable, or no room: it stays where it is.
      return null;
    }
  }

  // ── Storage ────────────────────────────────────────────────────────────

  private read<T>(key: string): T | null {
    try {
      return JSON.parse(this.storage.getItem(key) ?? 'null') as T | null;
    } catch {
      return null;
    }
  }

  private all<T>(prefix: string): (T | null)[] {
    const keys = Array.from({ length: this.storage.length }, (_, i) => this.storage.key(i));
    return keys.filter((k) => k?.startsWith(prefix)).map((k) => this.read<T>(k!));
  }

  private write(saved: SavedSong) {
    this.storage.setItem(SONG_KEY + saved.id, JSON.stringify(saved));
  }

  private writeTape(tape: Tape) {
    this.storage.setItem(TAPE_KEY + tape.id, JSON.stringify(tape));
  }
}
