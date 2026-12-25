import { describe, expect, it } from 'vitest';
import { History } from '../src/state/history';

/** A counter with undo, changed at given times. */
function counter() {
  const history = new History<{ n: number }>();
  let state = { n: 0 };
  return {
    add(by: number, key = '', at = 0) {
      history.record(state, key, at);
      state.n += by;
    },
    undo: () => (state = history.undo(state)?.state ?? state).n,
    redo: () => (state = history.redo(state)?.state ?? state).n,
  };
}

describe('history', () => {
  it('steps back and forward', () => {
    const c = counter();
    c.add(1);
    c.add(2);
    expect([c.undo(), c.undo(), c.undo()]).toEqual([1, 0, 0]);
    expect([c.redo(), c.redo(), c.redo()]).toEqual([1, 3, 3]);
  });

  it('merges one gesture into one step, until it pauses or another starts', () => {
    const c = counter();
    c.add(1, 'knob', 0);
    c.add(1, 'knob', 1000);
    c.add(1, 'knob', 2000);
    c.add(10, 'fader', 2100);
    c.add(100, 'fader', 9000);
    expect([c.undo(), c.undo(), c.undo()]).toEqual([13, 3, 0]);
  });

  it('knows which steps deleted an instrument, in both directions', () => {
    const history = new History<number>();
    history.record(0, '', 0, 3);
    history.record(1);
    expect([history.undo(2), history.undo(1)].map((s) => s?.deleted)).toEqual([null, 3]);
    expect([history.redo(0), history.redo(1)].map((s) => s?.deleted)).toEqual([3, null]);
    history.undo(2);
    expect(history.undo(1)?.deleted).toBe(3);
  });

  it('forgets what was undone once something new happens', () => {
    const c = counter();
    c.add(1);
    c.undo();
    c.add(5);
    expect(c.redo()).toBe(5);
  });
});
