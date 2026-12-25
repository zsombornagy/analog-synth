/** Takes a slot out of the song order and puts it back so that it ends up at `to`. */
export function moveSlot(order: number[], from: number, to: number) {
  order.splice(to, 0, ...order.splice(from, 1));
}

/** Where a slot is after one was moved. */
export function slotAfterMove(slot: number, from: number, to: number): number {
  if (slot === from) return to;
  const without = slot > from ? slot - 1 : slot;
  return without >= to ? without + 1 : without;
}

/** The part that differs between two orders: it starts at `start` in both, and is this long in each. */
function changedPart(before: number[], after: number[]) {
  const shorter = Math.min(before.length, after.length);
  let start = 0;
  while (start < shorter && before[start] === after[start]) start++;
  let end = 0;
  while (end < shorter - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  return { start, was: before.length - start - end, is: after.length - start - end };
}

/** Which slot was moved where, if that is all that happened between two orders. */
export function movedSlot(before: number[], after: number[]): { from: number; to: number } | null {
  const { start, was, is } = changedPart(before, after);
  if (was !== is || was < 2) return null;
  const last = start + was - 1;
  for (const [from, to] of [[start, last], [last, start]]) {
    const moved = [...before];
    moveSlot(moved, from, to);
    if (moved.every((pattern, i) => pattern === after[i])) return { from, to };
  }
  return null;
}

/** Where a slot is after the order was changed, as far as can be told: it makes no difference which of two equal ones is meant. */
export function followSlot(before: number[], after: number[], slot: number): number {
  const { start, was, is } = changedPart(before, after);
  if (slot < start) return slot;
  if (slot >= start + was) return slot + is - was;
  const move = movedSlot(before, after);
  if (move) return slotAfterMove(slot, move.from, move.to);
  // One of several slots in a row with the same pattern was taken out: which one makes no difference.
  if (is < was && after[slot] !== before[slot] && slot > 0 && after[slot - 1] === before[slot]) return slot - 1;
  return Math.max(0, Math.min(slot, after.length - 1));
}
