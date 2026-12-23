/** Rational tanh approximation: smooth, monotonic, exact at 0, saturates to ±1. */
export function tanh(x: number): number {
  if (x > 4.97) return 1;
  if (x < -4.97) return -1;
  const x2 = x * x;
  return (x * (135135 + x2 * (17325 + x2 * (378 + x2)))) / (135135 + x2 * (62370 + x2 * (3150 + x2 * 28)));
}

/**
 * Gentle asymmetric saturation, a little like a tired tape machine or a hot transistor:
 * unity gain for quiet signals, rounding off and adding even harmonics as it gets louder.
 */
export function warm(x: number, amount: number): number {
  if (amount <= 0) return x;
  const a = Math.min(amount, 1) * 0.85;
  const bias = amount * 0.2;
  return x * (1 - a) + a * (tanh(x + bias) - tanh(bias)) / (1 - tanh(bias) * tanh(bias));
}

export const mtof = (note: number) => 440 * Math.pow(2, (note - 69) / 12);

/** Small, fast, seedable random numbers, so renders are repeatable. */
export class Rng {
  private s: number;
  constructor(seed = 0x9e3779b9) {
    this.s = seed >>> 0 || 1;
  }
  /** 0..1 */
  next(): number {
    let x = this.s;
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    this.s = x >>> 0;
    return this.s / 4294967296;
  }
  /** -1..1 */
  bi(): number {
    return this.next() * 2 - 1;
  }
}

/**
 * Slowly wandering random value in -1..1: random targets every period, followed
 * through a smooth curve. This is the "drift" of old oscillators and envelopes.
 */
export class Wander {
  private a = 0;
  private b = 0;
  private t = 1;
  private step: number;
  constructor(
    private rng: Rng,
    rateHz: number,
    sampleRate: number,
  ) {
    this.step = rateHz / sampleRate;
    this.b = rng.bi();
    this.t = rng.next();
  }
  /** Advances by n samples and returns the value. */
  tick(n: number): number {
    this.t += this.step * n * (0.7 + 0.6 * this.rng.next());
    if (this.t >= 1) {
      this.t -= Math.floor(this.t);
      this.a = this.b;
      this.b = this.rng.bi();
    }
    const s = this.t * this.t * (3 - 2 * this.t);
    return this.a + (this.b - this.a) * s;
  }
}

export const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x);

/** One-pole coefficient for a time constant in seconds. */
export const onePoleCoef = (seconds: number, sampleRate: number) =>
  seconds <= 0 ? 1 : 1 - Math.exp(-1 / (seconds * sampleRate));
