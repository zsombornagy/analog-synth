import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blankSong } from '../src/songs/blank';
import { Player } from '../src/state/player';
import { MemoryStorage } from '../src/state/storage';

// The store wants a page around it, of which it needs very little here.
const page = vi.hoisted(() => {
  const about = { addEventListener() {}, hidden: false, setTimeout, clearTimeout };
  Object.assign(globalThis, { window: about, document: about });
  return Object.assign(about, { localStorage: null as unknown, sessionStorage: null as unknown });
});
const { Store } = await import('../src/state/store');

/** One that can run full. */
class SmallStorage extends MemoryStorage {
  isFull = false;
  constructor() {
    super();
    const write = this.setItem;
    this.setItem = (key, value) => {
      if (this.isFull) throw new Error('Full');
      return write(key, value);
    };
  }
}

let storage: SmallStorage;
let store: InstanceType<typeof Store>;
let player: Player;
let repeats: boolean;
/** What waits until nobody writes in a field any more, while someone does. */
let waiting: (() => void)[] | null;

const mine = () => store.library.songsOn('mine').map((s) => s.id);
const change = () => store.change((s) => (s.bpm = 90 + ((s.bpm + 1) % 60)));
const mute = () => store.change((s) => (s.tracks[0].mute = !s.tracks[0].mute), { listening: true });
/** The song plays to its end, if it does not repeat. */
const end = () => !repeats && store.emit('ended');

beforeEach(() => {
  vi.useFakeTimers();
  storage = new SmallStorage();
  page.localStorage = storage;
  page.sessionStorage = new MemoryStorage();
  store = new Store();
  repeats = true;
  vi.spyOn(store, 'play').mockResolvedValue(true);
  vi.spyOn(store.audio, 'setOnce').mockImplementation((once) => void (repeats = !once));
  waiting = null;
  player = new Player(store, (run) => (waiting ? void waiting.push(run) : run()));
  // The same music would be kept only once.
  ['One', 'Two', 'Three'].forEach((title, i) => store.library.add({ ...blankSong(), title, bpm: 100 + i }));
});
afterEach(() => vi.useRealTimers());

describe('generated songs', () => {
  it('follow one another only non-stop', () => {
    player.surprise();
    const { title } = store.song;
    end();
    expect(store.song.title).toBe(title);
    player.setNonStop(true);
    end();
    expect(store.song.title).not.toBe(title);
    expect(player.list).toEqual({ titles: [title, store.song.title], index: 1 });
  });

  it('go on after one was kept, also after a mute was undone', () => {
    player.playNonStop();
    mute();
    store.undo();
    store.keep();
    const { songId } = store;
    expect(player.nonStop).toBe(true);
    end();
    expect(store.songId).toBeNull();
    player.previous();
    expect(store.songId).toBe(songId);
  });

  it('stop following one that was changed, after which next goes to its cassette', () => {
    player.playNonStop();
    change();
    expect(player.nonStop).toBe(false);
    expect(repeats).toBe(true);
    player.next();
    expect(player.cassette?.id).toBe('mine');
  });

  it('open again as they were changed, or from the start if they are in the trash', () => {
    player.playNonStop();
    const { title } = store.song;
    store.change((s) => (s.title = 'Mine Now'));
    const id = store.songId!;
    player.playNonStop();
    expect(player.list.titles[0]).toBe('Mine Now');
    store.trashSong(id);
    expect(player.list.titles[0]).toBe(title);
    player.pick(0);
    expect(store.songId).toBeNull();
    // Kept again, it is another song, also if the first one comes back.
    store.library.restore(id);
    store.keep();
    const again = store.songId;
    player.next();
    player.previous();
    expect(store.songId).toBe(again);
  });

  it('do not take a copy for the song', () => {
    player.playNonStop();
    const { title } = store.song;
    store.keep();
    const id = store.songId!;
    store.library.copy(id);
    store.trashSong(id);
    expect(player.nonStop).toBe(false);
    player.playNonStop();
    expect(player.list.titles[0]).toBe(title);
  });

  it('wait while there is no room to keep one, and then go on', () => {
    player.playNonStop();
    const { title } = store.song;
    storage.isFull = true;
    store.keep();
    end();
    expect(store.song.title).toBe(title);
    storage.isFull = false;
    end();
    expect(player.list.titles[0]).toBe(title);
    expect(player.list.index).toBe(1);
  });
});

describe('a cassette', () => {
  it('plays from song to song, and starts again after the last', () => {
    player.playTape('mine');
    const ids = mine();
    for (const id of [...ids, ids[0]]) {
      expect(store.songId).toBe(id);
      end();
    }
    player.playTape('mine');
    player.previous();
    expect(store.songId).toBe(ids[2]);
  });

  it('ends when its song is changed, moved or put in the trash, or when another one is opened', () => {
    const ends = [
      change,
      () => store.setLoopPattern(true),
      () => store.openSaved(mine()[1]),
      () => store.library.move(store.songId!, store.library.addTape('Other')),
      () => store.trashSong(store.songId!),
    ];
    for (const run of ends) {
      player.playTape('mine');
      run();
      store.emit('library');
      expect(player.cassette, String(run)).toBeNull();
      expect(repeats).toBe(true);
      store.setLoopPattern(false);
    }
  });

  it('leaves out a damaged song, also when the open one is not saved yet', () => {
    player.playTape('mine');
    const [, damaged, after] = mine();
    const key = [...Array(storage.length).keys()].map((i) => storage.key(i)!).find((k) => k.endsWith(damaged))!;
    const saved = JSON.parse(storage.getItem(key)!);
    storage.setItem(key, JSON.stringify({ ...saved, song: { ...saved.song, patterns: ['?'] } }));
    expect(store.library.load(damaged)).toBeNull();
    mute();
    expect(store.isUnsaved).toBe(true);
    player.next();
    expect(store.songId).toBe(after);
  });

  it('leads back to the place in the song that someone worked on, also after it was played', () => {
    const [first, second] = mine();
    store.openSaved(second);
    store.change((s) => (s.order = [0, 0, 0, 0]));
    store.selectOrder(2);
    player.playTape('mine');
    expect(store.songId).toBe(first);
    player.next();
    expect(store.songId).toBe(second);
    player.next();
    expect(store.songToReturnTo?.id).toBe(second);
    store.openSaved(second);
    expect(store.orderPos).toBe(2);
  });

  it('forgets the place of work once someone goes elsewhere in the song, or undoes something', () => {
    const [first, second] = mine();
    // Another instrument is no other place.
    store.openSaved(second);
    store.change((s) => (s.order = [0, 0, 0, 0]));
    store.selectOrder(2);
    player.playTape('mine', 1);
    store.selectInstrument(1);
    player.next();
    store.openSaved(second);
    expect([store.orderPos, store.instrumentIndex]).toEqual([2, Math.min(1, store.song.instruments.length - 1)]);
    for (const goElsewhere of [() => store.openSlot(3), () => store.moveCursor({ row: 5 }), () => store.undo()]) {
      store.openSaved(second);
      store.change((s) => (s.order = [0, 0, 0, 0]));
      store.change((s) => (s.bpm += 1));
      store.selectOrder(2);
      player.playTape('mine', 1);
      goElsewhere();
      const { orderPos, cursor } = store;
      store.openSaved(first);
      store.openSaved(second);
      expect([store.orderPos, store.cursor], String(goElsewhere)).toEqual([orderPos, cursor]);
    }
  });

  it('and generated songs go on from a button on headphones, also if someone was writing', () => {
    const write = () => store.change((s) => (s.title = 'Written'));
    player.playTape('classics', 1);
    player.skip(1, write);
    expect(player.cassette).toMatchObject({ id: 'classics', number: 3 });
    player.skip(1, () => {});
    expect(player.cassette).toMatchObject({ id: 'classics', number: 4 });
    player.playNonStop();
    player.skip(1, write);
    expect(player.nonStop).toBe(true);
    expect(repeats).toBe(false);
    expect(store.songId).toBeNull();
    player.skip(-1, () => {});
    expect(store.song.title).toMatch(/^Written/);
  });

  it('stays with a song that was just written in, if there is none before it or no room to save it', () => {
    const write = () => store.change((s) => (s.title = 'Written'));
    player.playNonStop();
    player.skip(-1, write);
    expect(store.song.title).toBe('Written');
    expect([player.nonStop, repeats]).toEqual([false, true]);
    player.playNonStop();
    storage.isFull = true;
    const restart = vi.spyOn(store, 'playSlot');
    player.skip(-1, write);
    expect(restart).not.toHaveBeenCalled();
    player.setNonStop(true);
    player.skip(1, write);
    expect(store.song.title).toMatch(/^Written/);
    expect([player.nonStop, repeats]).toEqual([false, true]);
  });

  it('does not go on once the song was started again while someone was writing', () => {
    player.playTape('mine');
    const { songId } = store;
    waiting = [];
    end();
    store.transport = { ...store.transport, playing: true };
    store.emit('transport');
    store.transport = { ...store.transport, playing: false };
    store.emit('transport');
    waiting.forEach((run) => run());
    expect(store.songId).toBe(songId);
    // At the next end it does, and only by one song.
    end();
    waiting.forEach((run) => run());
    expect(player.cassette?.number).toBe(2);
  });

  it('goes on after a mute was undone', () => {
    player.playTape('mine');
    mute();
    store.undo();
    expect(player.cassette?.number).toBe(1);
  });

  it('with a generated song on it is still a cassette, and ends as one', () => {
    player.playNonStop();
    store.keep();
    player.playTape('mine', mine().indexOf(store.songId!));
    expect(player.byChance).toBe(false);
    player.onlyThis();
    expect(player.byChance).toBe(false);
    player.next();
    expect(player.cassette?.id).toBe('mine');
  });

  it('that cannot be played leaves everything as it was', () => {
    player.playNonStop();
    const { title } = store.song;
    expect(player.playTape('nothing here')).toBe(false);
    store.keep();
    expect(player.nonStop).toBe(true);
    player.next();
    expect(player.list.titles[0]).toBe(title);
    player.previous();
    expect(store.songId).not.toBeNull();
  });
});

it.each([1, 2, 3, 4, 5, 6])('always agrees with the open song, whatever is done in whatever order (%i)', (round) => {
  let seed = round * 7919;
  const chance = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);
  const any = <T>(from: T[]): T | undefined => from[chance(from.length)];
  const actions: Record<string, () => void> = {
    surprise: () => player.surprise(),
    playNonStop: () => player.playNonStop(),
    toggle: () => player.setNonStop(!player.nonStop),
    next: () => player.next(),
    previous: () => player.previous(),
    pick: () => player.list.titles.length && player.pick(chance(player.list.titles.length)),
    onlyThis: () => player.onlyThis(),
    playMine: () => player.playTape('mine', chance(5)),
    playClub: () => player.playTape('club', chance(4)),
    end,
    skip: () => player.skip(chance(2) ? 1 : -1, () => chance(2) && change()),
    keep: () => store.keep(),
    change,
    mute,
    undo: () => store.undo(),
    redo: () => store.redo(),
    loop: () => store.setLoopPattern(!store.loopPattern),
    full: () => (storage.isFull = !storage.isFull),
    open: () => store.openSaved(any(mine()) ?? ''),
    back: () => store.songToReturnTo && store.openSaved(store.songToReturnTo.id),
    copy: () => store.songId && !storage.isFull && store.library.load(store.songId) && store.library.copy(store.songId),
    trash: () => !storage.isFull && mine().length > 1 && store.trashSong(any([store.songId ?? '', ...mine()].filter(Boolean))!),
    restore: () => !storage.isFull && store.library.trashed().length && store.library.restore(any(store.library.trashed())!.id),
    // As another tab would, of which this one only hears afterwards.
    elsewhere: () => !storage.isFull && mine().length > 1 && store.library.trash(any(mine())!),
  };
  const done: string[] = [];
  for (let i = 0; i < 100; i++) {
    const name = any(Object.keys(actions))!;
    done.push(name);
    const { title } = store.song;
    const isOnList = player.byChance && player.list.index >= 0;
    actions[name]();
    if (chance(3) === 0) vi.advanceTimersByTime(5000);
    store.emit('library');
    const { cassette, list, nonStop, byChance } = player;
    const where = `${i}: ${done.slice(-6).join(', ')}`;
    expect(cassette && (nonStop || byChance), where).toBeFalsy();
    expect(repeats, where).toBe(!cassette && !nonStop);
    if (cassette) expect(cassette.number, where).toBeGreaterThan(0);
    if (list.index >= 0) expect(list.titles[list.index], where).toBe(store.song.title);
    if (store.playsPattern) expect(repeats, where).toBe(true);
    if (byChance && player.isPassing) expect(list.index, where).toBeGreaterThanOrEqual(0);
    // Kept or not, a generated song stays in its place in the list until it is changed or left.
    if (isOnList && ['keep', 'mute', 'full', 'copy', 'restore', 'toggle'].includes(name)) expect(player.list.index, where).toBeGreaterThanOrEqual(0);
    if (name === 'keep') expect(store.song.title.startsWith(title), where).toBe(true);
  }
});
