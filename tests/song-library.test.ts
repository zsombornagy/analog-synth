import { beforeEach, describe, expect, it } from 'vitest';
import { cloneSong } from '../src/song/song';
import type { Song } from '../src/song/types';
import { ALL_SONGS, SONGS } from '../src/songs';
import { blankSong } from '../src/songs/blank';
import { FROM_FRIENDS, MY_SONGS, SongLibrary, uniqueTitle } from '../src/state/song-library';
import { MemoryStorage } from '../src/state/storage';

let storage: MemoryStorage;
let time: number;
let library: SongLibrary;
const open = (tab = new MemoryStorage()) => new SongLibrary(storage, tab, () => ++time);

const song = (title: string, bpm = 100): Song => ({ ...blankSong(), title, bpm });
const titles = (from = library) => from.songs().map((s) => s.song.title);
const isBuiltIn = (s: Song) => SONGS.some(({ make }) => JSON.stringify(make()) === JSON.stringify(s));

beforeEach(() => {
  storage = new MemoryStorage();
  time = 1000;
  library = open();
});

describe('saved songs', () => {
  it.each(ALL_SONGS)('keeps "$title" exactly as it is', ({ make }) => {
    library.save('a', make());
    expect(open().load('a')).toEqual(make());
  });

  it('keeps many, the last changed first', () => {
    library.save('a', song('One'));
    library.save('b', song('Two'));
    library.save('a', song('One, changed'));
    expect(titles()).toEqual(['One, changed', 'Two']);
  });

  it('gives a song from elsewhere a title of its own, and adds the same one only once', () => {
    const first = library.add(song('Untitled', 90));
    const second = library.add(song('Untitled', 91));
    expect(library.add(song('Untitled', 90))).toBe(first);
    expect(second).not.toBe(first);
    expect(titles()).toEqual(['Untitled 2', 'Untitled']);
  });

  it('counts titles up', () => {
    expect(uniqueTitle('Rain', ['Sun'])).toBe('Rain');
    expect(uniqueTitle('Rain', ['Rain', 'Rain 2'])).toBe('Rain 3');
    expect(uniqueTitle('Rain 2', ['Rain', 'Rain 2'])).toBe('Rain 3');
    // This number is part of the title.
    expect(uniqueTitle('Channel 7', ['Channel 7'])).toBe('Channel 7 (2)');
    expect(uniqueTitle('Channel 7 (2)', ['Channel 7', 'Channel 7 (2)'])).toBe('Channel 7 (3)');
  });

  it('passes over damaged entries and leaves them where they are', () => {
    storage.setItem('afterglow.songs.v1.bad', '{"id":"bad"');
    storage.setItem('afterglow.songs.v1.odd', '{"id":"odd","song":{"title":"Odd","patterns":[1],"instruments":[]}}');
    library.save('a', song('Fine'));
    expect(library.load('odd')).toBeNull();
    expect(titles()).toContain('Fine');
    expect(library.lastOpen()).toBe('a');
    expect(storage.getItem('afterglow.songs.v1.bad')).not.toBeNull();
  });
});

describe('the trash', () => {
  it('gives songs back, and deletes only what is in it', () => {
    library.save('a', song('Rain'));
    library.purge('a');
    expect(titles()).toEqual(['Rain']);
    library.trash('a');
    expect(titles()).toEqual([]);
    expect(library.load('a')).toBeNull();
    library.save('b', song('Rain', 120));
    library.restore('a');
    expect(titles().sort()).toEqual(['Rain', 'Rain 2']);
    library.trash('a');
    library.purge('a');
    expect(library.find('a')).toBeNull();
  });

  it('gives up a song that is changed again, as in another tab', () => {
    library.save('a', song('Rain'));
    library.trash('a');
    library.save('a', song('Rain, changed'));
    expect(titles()).toEqual(['Rain, changed']);
  });
});

describe('the order on a cassette', () => {
  const on = (tape: string = MY_SONGS.id, from = library) => from.songsOn(tape).map((s) => s.id).join(' ');
  beforeEach(() => ['a', 'b', 'c'].forEach((id) => library.save(id, song(id.toUpperCase()))));

  it('is the one they were made in, until they are moved', () => {
    library.save('a', song('A, changed'));
    expect(on()).toBe('a b c');
    library.moveOnTape('c', 'a');
    expect(on()).toBe('c a b');
    library.moveOnTape('c', 'a');
    expect(on()).toBe('a c b');
    library.save('d', song('D'));
    expect(on()).toBe('a c b d');
    expect(on(MY_SONGS.id, open())).toBe('a c b d');
  });

  it('puts a song that comes from another cassette last', () => {
    const tape = library.addTape('Sketches');
    library.move('b', tape);
    library.move('a', tape);
    expect(on(tape)).toBe('b a');
    library.move('b', MY_SONGS.id);
    expect(on()).toBe('c b');
    library.move('b', MY_SONGS.id);
    library.moveOnTape('b', 'c');
    library.removeTape(tape);
    expect(on()).toBe('b c a');
  });

  it('moves songs and removes a cassette also without room for the order', () => {
    const tape = library.addTape('Sketches');
    library.move('a', tape);
    const { setItem } = storage;
    storage.setItem = (key, value) => {
      if (key.includes('tapes')) throw new Error('full');
      setItem.call(storage, key, value);
    };
    library.move('b', tape);
    expect(on(tape)).toBe('a b');
    library.removeTape(tape);
    expect(library.tapes().map((t) => t.id)).toEqual([MY_SONGS.id]);
    expect(on()).toBe('a b c');
  });

  it('gives a song from the trash its place back', () => {
    library.moveOnTape('c', 'a');
    library.trash('a');
    expect(on()).toBe('c b');
    library.moveOnTape('b', 'c');
    library.restore('a');
    expect(on().split(' ').sort()).toEqual(['a', 'b', 'c']);
    library.moveOnTape('a', 'b');
    library.trash('a');
    library.restore('a');
    expect(on()).toBe('a b c');
  });

  it('comes along in a backup, and leaves an order that is there already', () => {
    const tape = library.addTape('Sketches');
    for (const id of ['a', 'b']) library.move(id, tape);
    library.save('d', song('D'));
    library.moveOnTape('b', 'a');
    library.moveOnTape('d', 'c');
    const backup = JSON.parse(JSON.stringify(library.backup()));
    storage = new MemoryStorage();
    const other = open();
    other.restoreBackup(backup);
    expect([on(tape, other), on(MY_SONGS.id, other)]).toEqual(['b a', 'd c']);
    other.moveOnTape('a', 'b');
    other.restoreBackup(backup);
    expect(on(tape, other)).toBe('a b');
  });
});

describe('cassettes', () => {
  it('holds songs, and hands them to My songs when it goes', () => {
    const tape = library.addTape('Night drives');
    library.save('a', song('Rain'), tape);
    library.save('a', song('Rain, changed'));
    expect(library.tapeOf(library.find('a')!)).toBe(tape);
    library.removeTape(tape);
    expect(library.tapeOf(library.find('a')!)).toBe(MY_SONGS.id);
    expect(titles()).toEqual(['Rain, changed']);
  });

  it('can rename all of them, and never removes the first', () => {
    library.renameTape(MY_SONGS.id, 'Sketches');
    library.removeTape(MY_SONGS.id);
    library.addTape('Later');
    expect(open().tapes().map((t) => t.name)).toEqual(['Sketches', 'Later']);
  });

  it('makes one for songs from links, once', () => {
    expect(library.friendsTape()).toBe(library.friendsTape());
    expect(library.tapes().map((t) => t.name)).toEqual([MY_SONGS.name, FROM_FRIENDS.name]);
  });
});

describe('the song to start with', () => {
  it('is the last one of the same tab, then of any', () => {
    const [one, two] = [new MemoryStorage(), new MemoryStorage()];
    library.save('a', song('One'));
    library.save('b', song('Two'));
    open(one).rememberOpen('a');
    open(two).rememberOpen('b');
    expect(open(one).lastOpen()).toBe('a');
    expect(open().lastOpen()).toBe('b');
    library.trash('b');
    expect(open(two).lastOpen()).toBe('a');
  });

  it('is brought in from versions that kept only one', () => {
    const old = song('My only song');
    storage.setItem('afterglow.song.v1', JSON.stringify(old));
    const id = library.importOld(isBuiltIn)!;
    expect(library.load(id)).toEqual(old);
    expect(library.lastOpen()).toBe(id);
    expect(library.importOld(isBuiltIn)).toBeNull();
    expect(titles()).toEqual(['My only song']);
  });

  it('is not an old copy of a built-in song', () => {
    storage.setItem('afterglow.song.v1', JSON.stringify(SONGS[1].make()));
    expect(library.importOld(isBuiltIn)).toBeNull();
    expect(titles()).toEqual([]);
  });

  it('stays in the old place if there is no room for it in the new one', () => {
    storage.setItem('afterglow.song.v1', JSON.stringify(song('My only song')));
    const { setItem } = storage;
    storage.setItem = () => {
      throw new Error('Full');
    };
    expect(library.importOld(isBuiltIn)).toBeNull();
    storage.setItem = setItem;
    expect(library.importOld(isBuiltIn)).not.toBeNull();
  });
});

describe('the suggestion to make a backup', () => {
  const DAY = 24 * 3600 * 1000;

  it('comes when a song has been there for a day, and then rests for three days', () => {
    time = 100 * DAY;
    expect(library.needsBackup()).toBe(0);
    library.save('a', song('One'));
    expect(library.needsBackup()).toBe(0);
    time += 2 * DAY;
    library.save('b', song('Two'));
    expect(library.needsBackup()).toBe(2);
    library.backupSuggested();
    time += 2 * DAY;
    expect(library.needsBackup()).toBe(0);
    time += 2 * DAY;
    expect(library.needsBackup()).toBe(2);
  });

  it('is only about songs that changed since the last backup', () => {
    time = 100 * DAY;
    library.save('a', song('One'));
    library.save('b', song('Two'));
    time += DAY;
    library.backupMade();
    time += 30 * DAY;
    expect(library.needsBackup()).toBe(0);
    library.save('b', song('Two, changed'));
    expect(library.needsBackup()).toBe(1);
    library.trash('b');
    expect(library.needsBackup()).toBe(0);
  });

  it('does not come for songs that were just restored from a backup, until they change', () => {
    time = 100 * DAY;
    library.save('a', song('One'));
    library.save('b', song('Two'));
    const file = JSON.parse(JSON.stringify(library.backup()));
    time += 40 * DAY;
    // Here they were found in it, and elsewhere they came from it.
    library.restoreBackup(file);
    const elsewhere = new SongLibrary(new MemoryStorage(), null, () => ++time);
    elsewhere.restoreBackup(file);
    for (const one of [library, elsewhere]) {
      expect(one.songs().length).toBe(2);
      expect(one.needsBackup()).toBe(0);
      one.save('b', song('Two, changed'));
      expect(one.needsBackup()).toBe(1);
    }
  });

  it('knows about a backup that there was no room to remember', () => {
    time = 100 * DAY;
    library.save('a', song('One'));
    time += 2 * DAY;
    storage.setItem = () => {
      throw new Error('full');
    };
    expect(() => library.backupMade()).toThrow();
    expect(library.needsBackup(0)).toBe(0);
  });

  it('does not come where nothing can be kept', () => {
    const nowhere = new SongLibrary(null, null, () => (time += DAY));
    nowhere.save('a', song('One'));
    expect(nowhere.needsBackup()).toBe(0);
  });
});

describe('a backup', () => {
  /** As it comes back from a file. */
  const file = () => JSON.parse(JSON.stringify(library.backup()));

  it('brings everything to another browser', () => {
    const tape = library.addTape('Night drives');
    library.renameTape(MY_SONGS.id, 'Sketches');
    library.save('a', cloneSong(SONGS[2].make()), tape);
    library.save('b', song('Rain'));
    library.trash('b');
    const backup = file();
    storage = new MemoryStorage();
    const other = open();
    expect(other.restoreBackup(backup)).toEqual({ added: 2, already: 0, broken: 0, noRoom: 0 });
    expect(other.load('a')).toEqual(SONGS[2].make());
    expect(other.tapeOf(other.find('a')!)).toBe(tape);
    expect(other.tapes().map((t) => t.name)).toEqual(['Sketches', 'Night drives']);
    expect(other.trashed().map((s) => s.song.title)).toEqual(['Rain']);
    // Once is enough.
    expect(other.restoreBackup(backup)).toEqual({ added: 0, already: 2, broken: 0, noRoom: 0 });
  });

  it('never replaces a song that has changed since', () => {
    library.save('a', song('Rain', 90));
    const backup = file();
    library.save('a', song('Rain', 120));
    expect(library.restoreBackup(backup).added).toBe(1);
    expect(library.load('a')!.bpm).toBe(120);
    expect(titles().sort()).toEqual(['Rain', 'Rain 2']);
    // Opened again, it adds no more of them.
    expect(library.restoreBackup(backup)).toEqual({ added: 0, already: 1, broken: 0, noRoom: 0 });
  });

  it('knows a song again after a mute was switched on and off', () => {
    const played = song('Rain');
    played.instruments[0].mute = false;
    library.save('a', played);
    expect(library.restoreBackup(file()).already).toBe(1);
  });

  it('knows a song again that was saved before a control existed', () => {
    library.save('a', cloneSong(SONGS[2].make()));
    const old = library.find('a')!;
    for (const inst of old.song.instruments) delete (inst.patch as Record<string, number>).osc3Level;
    storage.setItem([...Array(storage.length)].map((_, i) => storage.key(i)!).find((k) => k.endsWith('.a'))!, JSON.stringify(old));
    library = open();
    expect(library.find('a')!.song.instruments.some((inst) => 'osc3Level' in inst.patch)).toBe(false);
    expect(library.restoreBackup(file())).toEqual({ added: 0, already: 1, broken: 0, noRoom: 0 });
    expect(library.add(SONGS[2].make())).toBe('a');
  });

  it('brings back a copy that is the same music', () => {
    library.save('a', song('Rain'));
    library.copy('a');
    const backup = file();
    storage = new MemoryStorage();
    expect(open().restoreBackup(backup).added).toBe(2);
  });

  it('takes a song back out of the trash', () => {
    library.save('a', song('Rain'));
    const backup = file();
    library.trash('a');
    expect(library.restoreBackup(backup).added).toBe(1);
    expect(titles()).toEqual(['Rain']);
    // One that was in the trash when the backup was made stays there.
    library.trash('a');
    expect(library.restoreBackup(file()).already).toBe(1);
    expect(titles()).toEqual([]);
  });

  it('includes a song that there was no room to save', () => {
    library.save('a', song('Rain'));
    const { songs } = library.backup({ id: 'a', song: song('Rain, changed'), tape: MY_SONGS.id });
    expect(songs.map((s) => s.song.title)).toEqual(['Rain, changed']);
    expect(library.backup({ id: 'b', song: song('Sun'), tape: MY_SONGS.id }).songs).toHaveLength(2);
  });

  it('adds as many songs as fit, and counts the others', () => {
    for (const id of ['a', 'b', 'c']) library.save(id, song(id));
    const backup = file();
    storage = new MemoryStorage();
    const { setItem } = storage;
    storage.setItem = (key, value) => {
      if (storage.length >= 2) throw new Error('Full');
      setItem(key, value);
    };
    expect(open().restoreBackup(backup)).toEqual({ added: 2, already: 0, broken: 0, noRoom: 1 });
  });

  it('skips what it cannot read, and refuses one from a newer version', () => {
    library.save('a', song('Rain'));
    const backup = file();
    storage = new MemoryStorage();
    library = open();
    expect(library.restoreBackup({ ...backup, songs: [null, { id: 'x' }, ...backup.songs] })).toEqual({ added: 1, already: 0, broken: 2, noRoom: 0 });
    expect(() => library.restoreBackup({ ...backup, format: 2 })).toThrow('newer version');
  });
});
