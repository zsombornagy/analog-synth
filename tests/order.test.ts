import { describe, expect, it } from 'vitest';
import { followSlot, moveSlot, movedSlot, slotAfterMove } from '../src/song/order';

const moved = (order: number[], from: number, to: number) => {
  const after = [...order];
  moveSlot(after, from, to);
  return after;
};

describe('the song order', () => {
  it('moves a slot to where it should end up', () => {
    expect(moved([0, 1, 2, 3], 0, 2)).toEqual([1, 2, 0, 3]);
    expect(moved([0, 1, 2, 3], 3, 1)).toEqual([0, 3, 1, 2]);
  });

  it('finds out which slot was moved', () => {
    expect(movedSlot([0, 1, 2, 3], [1, 2, 0, 3])).toEqual({ from: 0, to: 2 });
    expect(movedSlot([0, 1, 2, 3], [0, 3, 1, 2])).toEqual({ from: 3, to: 1 });
    expect(movedSlot([0, 1, 2], [0, 1, 2])).toBeNull();
    expect(movedSlot([0, 1, 2], [0, 5, 2])).toBeNull();
    expect(movedSlot([0, 1, 2], [0, 2])).toBeNull();
  });

  it('stays with a slot wherever others are moved, added or taken out', () => {
    const order = [4, 5, 6, 7, 8];
    for (let from = 0; from < 5; from++) {
      for (let to = 0; to < 5; to++) {
        const after = moved(order, from, to);
        order.forEach((pattern, slot) => {
          expect(after[followSlot(order, after, slot)]).toBe(pattern);
          expect(after[slotAfterMove(slot, from, to)]).toBe(pattern);
        });
      }
    }
    expect(followSlot(order, [4, 6, 7, 8], 3)).toBe(2);
    expect(followSlot(order, [4, 5, 9, 6, 7, 8], 2)).toBe(3);
    // The slot itself is gone, or got another pattern.
    expect(followSlot(order, [4, 5, 6, 7], 4)).toBe(3);
    expect(followSlot(order, [4, 5, 9, 7, 8], 2)).toBe(2);
    expect(followSlot([1, 1, 2], [1, 2], 1)).toBe(0);
    expect(followSlot([1, 1, 2], [1, 2, 2], 1)).toBe(1);
  });
});
