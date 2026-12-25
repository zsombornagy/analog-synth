import { KEY_TO_SEMI, MAX_NOTE, MIN_NOTE } from '../song/notes';
import { store } from '../state/store';

/** The computer keyboard as a piano: remembers which note each key started, so it stops the right one. */
class LiveKeys {
  private down = new Map<string, number>();

  /** The note a key plays in the current octave, or null if it is not a piano key. */
  noteFor(e: KeyboardEvent): number | null {
    if (e.metaKey || e.ctrlKey || e.altKey) return null;
    const semitone = KEY_TO_SEMI[e.code];
    if (semitone === undefined) return null;
    const note = (store.octave + 1) * 12 + semitone;
    return note >= MIN_NOTE && note <= MAX_NOTE ? note : null;
  }

  /** Plays the key's note. Returns it, or null if the key is not a piano key. */
  press(e: KeyboardEvent): number | null {
    const note = this.noteFor(e);
    if (note === null || e.repeat) return note;
    this.down.set(e.code, note);
    void store.live.noteOn(note);
    return note;
  }

  release(e: KeyboardEvent) {
    const note = this.down.get(e.code);
    if (note === undefined) return;
    this.down.delete(e.code);
    store.live.noteOff(note);
  }

  releaseAll() {
    for (const note of this.down.values()) store.live.noteOff(note);
    this.down.clear();
  }
}

export const liveKeys = new LiveKeys();
