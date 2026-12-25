import type { Song } from '../../song/types';
import { Recorder } from '../../state/recorder';
import { store } from '../../state/store';

/** Another number for each recording, which undo takes back as a whole. */
let take = 0;
let running = false;
let tempo = store.song.bpm;
/** When the row that was reported last began. */
let reported = -1;

const write = (fn: (s: Song) => void) =>
  store.change(fn, { merge: `recording ${take}`, lasting: true, scope: store.transport.pattern === store.patternIndex ? 'cells' : 'all' });

const recorder = new Recorder({
  get song() {
    return store.song;
  },
  get cursorTrack() {
    return store.cursor.track;
  },
  get instrumentIndex() {
    return store.instrumentIndex;
  },
  change: write,
  noRoom: () => store.status('There is no free track for this note, so it sounds but is not written'),
});

/** Whether the open song is another state of this one, as after undo, with everything in the same place. */
const isLike = (song: Song) => {
  const [a, b] = [song, store.song].map(({ title, tracks, instruments, patterns }) => [title, tracks.length, instruments.length, ...patterns.map((p) => p.rows)]);
  return String(a) === String(b);
};

/** Keeps the recorder at the place where the song is, for as long as something is being recorded. */
export function followPlaying() {
  let song = store.song;
  let parts: unknown[][] = [];
  const check = () => {
    // What was played does not belong in another song. The same goes for a song where a pattern, instrument or track was
    // deleted, as the ones after it have other numbers now.
    const { patterns, instruments, tracks } = store.song;
    const now = [patterns, instruments, tracks].map((list) => [...list]);
    if (store.song !== song && isLike(song)) recorder.restored();
    else if (parts.some((list, i) => list.some((part, n) => part !== now[i][n]))) recorder.reset();
    song = store.song;
    parts = now;
    if (running && !store.recording) {
      running = false;
      recorder.finish(store.audio.heardTime);
    }
    const { playing, pattern, row, time } = store.transport;
    if (!playing) {
      reported = -1;
      return recorder.reset();
    }
    if (store.recording && !running) {
      running = true;
      take++;
    }
    // Also when nothing is recorded, to know later what was still sounding.
    if (time === reported) return;
    reported = time;
    recorder.rowStarted(pattern, row, time, 60 / (tempo * store.song.lpb), store.audio.heardTime);
  };
  // The F effect can change the tempo while playing.
  store.on('meters', (m) => (tempo = m.bpm));
  store.on('transport', check);
  store.on('cursor', check);
  store.on('editing', check);
  store.on('view', check);
  store.on('song', check);
  store.on('notes', () => {
    if (!running) return;
    for (const key of recorder.keysDown) if (!store.live.held.has(key)) recorder.release(key, store.audio.heardTime);
  });
}

export function recordNote(key: number, note: number, instrument: number, velocity?: number) {
  recorder.press(key, note, instrument, velocity, store.audio.heardTime);
}

/** Ends what sounds on the track of the cursor. */
export function recordNoteOff() {
  recorder.cut(store.audio.heardTime);
}
