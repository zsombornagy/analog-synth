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

/** Keeps the recorder at the place where the song is, for as long as something is being recorded. */
export function followPlaying() {
  let song = store.song;
  let parts: unknown[][] = [];
  const check = () => {
    // Another song was opened, or undo brought back an earlier state: what was played does not belong there. The same
    // goes for a deleted pattern, instrument or track, as the ones after it have other numbers now.
    const { patterns, instruments, tracks } = store.song;
    const now = [patterns, instruments, tracks].map((list) => [...list]);
    if (store.song !== song || parts.some((list, i) => list.some((part, n) => part !== now[i][n]))) recorder.forget();
    song = store.song;
    parts = now;
    if (running && !store.recording) {
      running = false;
      recorder.finish();
    }
    if (!store.recording) return;
    if (!running) {
      running = true;
      take++;
      reported = -1;
    }
    const { pattern, row, time } = store.transport;
    if (time === reported) return;
    reported = time;
    recorder.rowStarted(pattern, row, time, 60 / (tempo * store.song.lpb));
  };
  // The F effect can change the tempo while playing.
  store.on('meters', (m) => (tempo = m.bpm));
  store.on('transport', check);
  store.on('cursor', check);
  store.on('view', check);
  store.on('song', check);
  store.on('notes', () => {
    if (!running) return;
    for (const key of recorder.keysDown) if (!store.held.has(key)) recorder.release(key, store.audio.heardTime);
  });
}

export function recordNote(key: number, note: number, instrument: number, velocity?: number) {
  recorder.press(key, note, instrument, velocity, store.audio.heardTime);
}

/** Ends what sounds on the track of the cursor. */
export function recordNoteOff() {
  recorder.cut(store.audio.heardTime);
}
