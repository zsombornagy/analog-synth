const LIMIT = 150;
/** Changes with the same key count as one step while they keep coming within this time. */
const MERGE_MS = 1500;

export interface Step<T> {
  state: T;
  /** The number of the instrument that the change deleted, if it did: the ones after it are renumbered by going back. */
  deleted: number | null;
  /** Whether it was made of changes that count as one however long the pauses are, such as a recording. */
  lasting: boolean;
  /** Whether it was only part of listening, such as muting a track. */
  listening: boolean;
}

/** Undo and redo by keeping copies of the whole state. Songs are small, so this stays simple and always right. */
export class History<T> {
  private past: (Step<T> & { key: string; time: number })[] = [];
  private future: Step<T>[] = [];

  /**
   * Call before a change. A non-empty key merges a run of changes, such as a knob turn, into one step. With `lasting`,
   * it does so however long the pauses are.
   */
  record(state: T, key = '', now = performance.now(), { deleted = null, lasting = false, listening = false }: Partial<Omit<Step<T>, 'state'>> = {}) {
    this.future = [];
    const top = this.past.at(-1);
    if (key && top?.key === key && (lasting || now - top.time < MERGE_MS)) {
      top.time = now;
      return;
    }
    this.past.push({ state: structuredClone(state), key, time: now, deleted, lasting, listening });
    if (this.past.length > LIMIT) this.past.shift();
  }

  /** The state before the last change, or null when there is none. */
  undo(current: T): Step<T> | null {
    const step = this.past.pop();
    if (!step) return null;
    this.future.push({ state: structuredClone(current), deleted: step.deleted, lasting: step.lasting, listening: step.listening });
    return step;
  }

  /** The state after the change that was undone last, or null when there is none. */
  redo(current: T): Step<T> | null {
    const next = this.future.pop();
    if (!next) return null;
    this.past.push({ state: structuredClone(current), key: '', time: 0, deleted: next.deleted, lasting: next.lasting, listening: next.listening });
    return next;
  }
}
