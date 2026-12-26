// What plays, and what comes after it: only the open song, the songs of a cassette, or generated songs without end.
// Nothing else decides this. The buttons on the page, on the lock screen and on headphones all come here.

import type { Song } from '../song/types';
import { TAPES, builtInTape } from '../songs';
import { generateSong, newSeed } from '../songs/generate';
import { newRecipe, styleFor } from '../songs/generate/plan';
import { MY_SONGS } from './song-library';
import type { Store } from './store';
import { isWanted, mayFollow, scaleOf } from './style-choice';

/** A new song has no word in common with this many titles before it. */
const APART = 20;

/** What the message about a new song ends with. */
export const ABOUT_PASSING = 'It is discarded when the next one starts, unless it is kept.';

interface Heard {
  /** The number it is generated from. */
  seed: number;
  title: string;
  /** Under which it was saved, if it was kept. */
  id?: string;
}

interface Track {
  /** The id of a saved song, or the title of one that comes with the app. */
  key: string;
  title: string;
  open(message: string): boolean;
}

/** What follows when a song ends: the next one on a cassette, a generated one, or nothing, and then the song repeats. */
type Following = { tape: string } | 'chance' | null;

export class Player {
  private following: Following = null;
  /** The songs generated since the page was opened, to go back to one that was skipped too soon. */
  private readonly heard: Heard[] = [];
  /** Which of them is open, or was the last one. A new one comes after it, so that the way back is always one up. */
  private at = -1;
  /** Whether the open song is that one, kept or not, but not changed. */
  private isFromHeard = false;
  /** The titles in the order they were generated. */
  private readonly titles: string[] = [];
  /** The cassette for generated songs that are kept. */
  private keepingOn = MY_SONGS.id;
  /** While this opens a song. If one is opened otherwise, someone has chosen it, and nothing follows it. */
  private isOpening = false;
  /** Goes up when a song plays. What waited for the end of one is then of no interest any more. */
  private starts = 0;

  /** `whenFree` runs something once nobody is writing in a field, as what they write is about the open song. */
  constructor(private readonly store: Store, whenFree: (run: () => void) => void) {
    store.on('opened', () => {
      if (this.isOpening) return;
      this.isFromHeard = false;
      this.onlyThis();
    });
    store.on('work', (how) => {
      if (this.isFromHeard && store.songId) this.heard[this.at].id = store.songId;
      if (how === 'kept') return;
      // It is a song of their own now, which should not make room for another one.
      this.isFromHeard = false;
      if (this.nonStop) this.setNonStop(false);
      else this.onlyThis();
    });
    // The song that plays may have been taken off its cassette, also in another tab.
    store.on('library', () => !this.isOpening && this.cassette?.number === 0 && this.onlyThis());
    // One pattern that goes round and round has no end for another song to follow.
    store.on('transport', () => {
      if (!this.isOpening && store.playsPattern) this.onlyThis();
      if (store.transport.playing || store.paused) this.starts++;
    });
    store.on('ended', () => {
      const { starts } = this;
      // If there is no room to save the open song, it stays, and the store has said so.
      whenFree(() => this.following && starts === this.starts && this.next());
    });
  }

  // ── What plays ─────────────────────────────────────────────────────────

  get nonStop() {
    return this.following === 'chance';
  }

  /** Whether the open song was generated and has not been kept. */
  get isPassing() {
    return this.store.song.recipe !== undefined && this.store.songId === null;
  }

  /** Whether next and previous go through generated songs, and not through a cassette. */
  get byChance() {
    return this.nonStop || this.isFromHeard;
  }

  /** The cassette that plays, and the number of the song on it. */
  get cassette(): { id: string; name: string; number: number; titles: string[] } | null {
    const { following } = this;
    if (following === null || following === 'chance') return null;
    const tracks = this.tracksOn(following.tape);
    return {
      id: following.tape,
      name: this.store.library.tapeName(following.tape),
      number: this.placeIn(tracks) + 1,
      titles: tracks.map(({ title }) => title),
    };
  }

  /** The songs to choose from, and which one is open: those on the cassette, or the generated ones heard so far. */
  get list(): { titles: string[]; index: number } {
    const { cassette } = this;
    if (cassette) return { titles: cassette.titles, index: cassette.number - 1 };
    if (!this.byChance) return { titles: [], index: -1 };
    const index = this.isFromHeard ? this.at : -1;
    return { titles: this.heard.map(({ title, id }, i) => (i === index ? this.store.song.title : (this.savedTitle(id) ?? title))), index };
  }

  /** Whether there is a song before this one. On a cassette, the last one is before the first. */
  get hasPrevious() {
    return !this.byChance || this.before >= 0;
  }

  /** The one heard before the open song. */
  private get before() {
    return this.isFromHeard ? this.at - 1 : this.at;
  }

  // ── Going to another song ──────────────────────────────────────────────

  next() {
    if (this.byChance) this.surprise();
    else this.changeTrack(1);
  }

  /** The song before this one. If it is the first of the generated ones, it starts again. */
  previous() {
    if (!this.byChance) this.changeTrack(-1);
    else if (this.hasPrevious) this.listen(this.before);
    else void this.store.playSlot(0);
  }

  /**
   * Next (1) or previous (-1) from a button outside the page. `finish` first ends what someone is writing, which can make
   * the open song one of their own. They asked for another song, so it goes on from the place where it was.
   */
  skip(by: 1 | -1, finish: () => void) {
    const { following, isFromHeard, cassette } = this;
    finish();
    const isEnded = following !== null && this.following === null;
    if (isEnded && cassette) this.playTape(cassette.id, cassette.number - 1 + by, by);
    else if (isEnded) {
      Object.assign(this, { following, isFromHeard });
      const isFirst = by < 0 && !this.hasPrevious;
      if (!isFirst && (by > 0 ? this.surprise() : this.listen(this.before))) return;
      // The song stays open, and it is one of their own now.
      this.isFromHeard = false;
      this.follow(null);
      if (isFirst) void this.store.playSlot(0);
    } else if (by > 0) this.next();
    else this.previous();
  }

  /** Plays a song from the list. */
  pick(index: number) {
    const { cassette } = this;
    if (cassette) this.playTape(cassette.id, index);
    else if (this.byChance) this.listen(index);
  }

  /** Goes on with only the open song, which then repeats. */
  onlyThis() {
    if (this.following) this.follow(null);
  }

  // ── A cassette ─────────────────────────────────────────────────────────

  /** Plays a cassette from its first song on, or from another one. A song that cannot be opened is left out. */
  playTape(tape: string, index = 0, by: 1 | -1 = 1): boolean {
    const tracks = this.tracksOn(tape);
    for (let tried = 0; tried < tracks.length; tried++) {
      const at = (((index + tried * by) % tracks.length) + tracks.length) % tracks.length;
      const message = `${this.store.library.tapeName(tape)}, song ${at + 1} of ${tracks.length}`;
      if (this.open({ tape }, false, () => tracks[at].open(message))) return true;
      // The store has said why not.
      if (!this.store.canLeave()) break;
    }
    return false;
  }

  /** Goes on or back on the cassette that plays. If none does, on the one that the open song is on. */
  private changeTrack(by: 1 | -1) {
    const tape = this.cassette?.id ?? this.tapeOfSong();
    const at = this.placeIn(this.tracksOn(tape));
    // One that is new and not saved yet comes before the first, and before that is the last.
    this.playTape(tape, at >= 0 ? at + by : by > 0 ? 0 : -1, by);
  }

  private tapeOfSong(): string {
    const { library, song, songId, tapeOfSong } = this.store;
    const ours = songId ? null : builtInTape(song.title);
    return ours?.id ?? [tapeOfSong, MY_SONGS.id].find((id) => library.songsOn(id).length) ?? TAPES[0].id;
  }

  private tracksOn(tape: string): Track[] {
    const { store } = this;
    const ours = TAPES.find((t) => t.id === tape);
    if (ours) return ours.songs.map(({ title, make }) => ({ key: title, title, open: (message) => store.visit(make(), message) }));
    return store.library.songsOn(tape).map(({ id, song: { title } }) => ({ key: id, title, open: (message) => store.openSaved(id, message) }));
  }

  /** Where the open song is among these, or -1. */
  private placeIn(tracks: Track[]): number {
    const { songId, song } = this.store;
    const key = songId ?? (song.recipe ? null : song.title);
    return tracks.findIndex((track) => track.key === key);
  }

  // ── Generated songs ────────────────────────────────────────────────────

  /** Generates a song and plays it. If it is kept, it goes on the cassette `on`. */
  surprise(on = this.keepingOn): boolean {
    this.keepingOn = on;
    const last = this.heard[this.at];
    const seed = newSeed(this.titles.slice(-APART), (style) => mayFollow(style, last && styleFor(last.seed)));
    const song = generateSong(seed);
    this.titles.push(song.title);
    this.heard.splice(this.at + 1, 0, { seed, title: song.title });
    const isOpen = this.listen(this.at + 1, song);
    if (!isOpen) this.heard.splice(this.at + 1, 1);
    return isOpen;
  }

  /** Generates and plays one song after the other. Returns false if the open song could not be left. */
  playNonStop(on = this.keepingOn): boolean {
    const before = this.following;
    this.following = 'chance';
    const isOpen = this.surprise(on);
    if (!isOpen) this.following = before;
    return isOpen;
  }

  /** Goes on with what plays non-stop, and keeps songs on another cassette from now on. Returns false if nothing does. */
  goOnNonStop(on = this.keepingOn): boolean {
    const { store } = this;
    if (!this.nonStop || !(store.transport.playing || store.paused)) return false;
    this.keepingOn = on;
    store.keepOn(on);
    if (store.paused) void store.resume();
    return true;
  }

  /** Lets another generated song follow the open one, or not. */
  setNonStop(on: boolean) {
    if (on === this.nonStop) return;
    if (on && this.store.playsPattern) this.store.setLoopPattern(false);
    this.follow(on ? 'chance' : null);
    this.store.status(on ? 'Non-stop is on: another song starts when this one ends' : 'Non-stop is off: this song repeats when it ends');
  }

  /** Goes on to the next song at once, if the one that is open is not in the style that was just chosen. */
  styleChosen() {
    const { recipe } = this.store.song;
    if (!recipe || !isWanted(styleFor(recipe.seed))) this.playNonStop();
  }

  /** Plays one of the songs heard, in the version that was kept if there is one. */
  private listen(index: number, song?: Song): boolean {
    const { store, at: before } = this;
    const { seed, title, id } = this.heard[index];
    const about = `a generated song, style: ${styleFor(seed).name.toLowerCase()}, scale: ${scaleOf(newRecipe(seed))}`;
    const message = this.nonStop
      ? `Now playing "${title}", ${about}. ${ABOUT_PASSING}`
      : `"${title}", ${about}. It is discarded when another one is opened, unless it is kept.`;
    this.at = index;
    const isSaved = id !== undefined && store.library.load(id) !== null;
    const isOpen = this.open(this.nonStop ? 'chance' : null, true, () => (isSaved ? store.openSaved(id) : store.visit(song ?? generateSong(seed), message, this.keepingOn)));
    if (!isOpen) this.at = before;
    return isOpen;
  }

  /** The title that a song has now, unless it is in the trash. */
  private savedTitle(id?: string): string | null {
    const saved = id === undefined ? null : this.store.library.find(id);
    return saved && !saved.deleted ? saved.song.title : null;
  }

  // ── For both ───────────────────────────────────────────────────────────

  /** Opens and plays a song, after which `following` comes. If it cannot be opened, everything stays as it was. */
  private open(following: Following, isFromHeard: boolean, run: () => boolean): boolean {
    const before = { following: this.following, isFromHeard: this.isFromHeard };
    // Set first, as the pages look here as soon as the song opens.
    Object.assign(this, { following, isFromHeard });
    this.isOpening = true;
    const isOpen = run();
    if (isOpen && following && this.store.playsPattern) this.store.setLoopPattern(false);
    this.isOpening = false;
    if (!isOpen) {
      Object.assign(this, before);
      return false;
    }
    this.starts++;
    this.follow(following);
    void this.store.playFromStart();
    return true;
  }

  private follow(following: Following) {
    this.following = following;
    this.store.playOnce(following !== null);
    // For everything that shows it.
    this.store.emit('library');
  }
}
