/**
 * Where the song is between two rows. The audio thread reports each row as it starts, a little unevenly; this runs its
 * own clock in between and leans it towards those reports, so that what follows it moves evenly.
 */
export class Playhead {
  /** In rows, so 4.5 is halfway through row 4. */
  position = 0;
  private row = 0;
  private rowAt = 0;
  private last = 0;

  /** Call when a row starts to sound. `now` is in milliseconds. */
  rowStarted(row: number, now: number) {
    const next = row === this.row + 1;
    this.row = row;
    this.rowAt = now;
    // Anything but the next row is a jump: another pattern, a loop, or the start.
    if (!next) {
      this.position = row;
      this.last = now;
    }
  }

  /** Call once a frame. Returns the new position. */
  advance(now: number, rowMs: number): number {
    const reported = this.row + Math.min(1, (now - this.rowAt) / rowMs);
    const running = this.position + (now - this.last) / rowMs;
    const drift = reported - running;
    this.last = now;
    // Far off, as after the page was hidden: catch up at once.
    this.position = Math.abs(drift) > 1 ? reported : running + drift * 0.08;
    return this.position;
  }
}
