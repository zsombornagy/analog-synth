const LIMIT = 150;
/** Changes with the same key count as one step while they keep coming within this time. */
const MERGE_MS = 1500;

/** Undo and redo by keeping copies of the whole state. Songs are small, so this stays simple and always right. */
export class History<T> {
  private past: { state: T; key: string; time: number }[] = [];
  private future: T[] = [];

  /** Call before a change. A non-empty key merges a run of changes, such as a knob turn, into one step. */
  record(state: T, key = '', now = performance.now()) {
    this.future = [];
    const top = this.past.at(-1);
    if (key && top?.key === key && now - top.time < MERGE_MS) {
      top.time = now;
      return;
    }
    this.past.push({ state: structuredClone(state), key, time: now });
    if (this.past.length > LIMIT) this.past.shift();
  }

  /** The state before the last change, or null when there is none. */
  undo(current: T): T | null {
    const step = this.past.pop();
    if (!step) return null;
    this.future.push(structuredClone(current));
    return step.state;
  }

  redo(current: T): T | null {
    const next = this.future.pop();
    if (next === undefined) return null;
    this.past.push({ state: structuredClone(current), key: '', time: 0 });
    return next;
  }
}
