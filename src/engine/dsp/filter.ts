// The simple filters that everything else is built from. The ones that shape a note are in voice-filter.ts.

/** The highest a cutoff may go, as a share of the sample rate. */
const TOP = 0.45;

/** How far a filter opens for a cutoff in Hz: the one number all of these are tuned by. */
export const opening = (cutoff: number, sampleRate: number) => Math.tan((Math.PI * Math.min(cutoff, sampleRate * TOP)) / sampleRate);

/** As far as any filter opens. */
export const WIDE_OPEN = Math.tan(Math.PI * TOP);

/** Two-pole state-variable filter giving low, band and high outputs. */
export class Svf {
  private ic1 = 0;
  private ic2 = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  /** Damping: 2 does not ring at all, and near 0 it rings on and on. */
  private k = 2;
  lp = 0;
  bp = 0;
  hp = 0;

  set(cutoff: number, q: number, sampleRate: number) {
    this.tune(opening(cutoff, sampleRate), 1 / Math.max(q, 0.05));
  }

  tune(g: number, k: number) {
    this.k = k;
    this.a1 = 1 / (1 + g * (g + k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
  }

  reset() {
    this.ic1 = this.ic2 = 0;
  }

  process(x: number): void {
    const v3 = x - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    this.ic1 = 2 * v1 - this.ic1;
    this.ic2 = 2 * v2 - this.ic2;
    this.lp = v2;
    this.bp = v1;
    this.hp = x - this.k * v1 - v2;
  }
}

/** One-pole low-pass (TPT form). */
export class OnePole {
  private s = 0;
  private G = 0;
  set(cutoff: number, sampleRate: number) {
    const g = opening(cutoff, sampleRate);
    this.G = g / (1 + g);
  }
  lp(x: number): number {
    const v = this.G * (x - this.s);
    const y = v + this.s;
    this.s = y + v;
    return y;
  }
  hp(x: number): number {
    return x - this.lp(x);
  }
}
