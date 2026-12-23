import { expect, it } from 'vitest';
import { Playhead } from '../src/ui/tracker/playhead';

const ROW_MS = 187.5;

/** Plays `rows` rows at 60 frames a second, each reported up to `late` ms late, and returns the position at each frame. */
function play(rows: number, late: number) {
  const head = new Playhead();
  const lateness = (row: number) => (row === 0 ? 0 : (((row * 7) % 5) / 4) * late);
  const seen: number[] = [];
  let row = -1;
  for (let now = 0; now < rows * ROW_MS; now += 1000 / 60) {
    while (now >= (row + 1) * ROW_MS + lateness(row + 1)) head.rowStarted(++row, now);
    seen.push(head.advance(now, ROW_MS));
  }
  return seen;
}

it('moves evenly although the rows are reported unevenly', () => {
  const steps = play(32, 25).map((p, i, all) => (i ? p - all[i - 1] : 0)).slice(1);
  const even = 1000 / 60 / ROW_MS;
  for (const step of steps) expect(Math.abs(step - even)).toBeLessThan(even * 0.35);
});

it('stays with the song', () => {
  play(64, 25).forEach((position, frame) => expect(Math.abs(position - (frame * 1000) / 60 / ROW_MS)).toBeLessThan(0.3));
});

it('jumps when the song does', () => {
  const head = new Playhead();
  head.rowStarted(63, 0);
  head.advance(180, ROW_MS);
  head.rowStarted(0, 190);
  expect(head.position).toBe(0);
});
