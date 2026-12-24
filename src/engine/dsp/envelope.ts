// An analog-style ADSR: the attack charges towards a target above full scale (like a
// capacitor aiming past the comparator level), so it curves the way old envelopes do,
// and decay and release are exponential.

const IDLE = 0;
const ATTACK = 1;
const DECAY = 2;
const SUSTAIN = 3;
const RELEASE = 4;

const ATTACK_TARGET = 1.3;
// Attack time = time to rise from 0 to 1 with that target.
const ATTACK_TC = Math.log(ATTACK_TARGET / (ATTACK_TARGET - 1));
// Decay/release time = time to fall to about 1% of the way.
const DECAY_TC = 4.6;

export class Envelope {
  stage = IDLE;
  value = 0;
  private aC = 0;
  private dC = 0;
  private rC = 0;
  private s = 0;

  set(a: number, d: number, s: number, r: number, sampleRate: number) {
    this.aC = 1 - Math.exp(-ATTACK_TC / (Math.max(a, 0.0005) * sampleRate));
    this.dC = 1 - Math.exp(-DECAY_TC / (Math.max(d, 0.001) * sampleRate));
    this.rC = 1 - Math.exp(-DECAY_TC / (Math.max(r, 0.001) * sampleRate));
    this.s = s;
  }

  /** Starts the attack from wherever the envelope is now, like analog retriggering. */
  gateOn() {
    this.stage = ATTACK;
  }

  gateOff() {
    if (this.stage !== IDLE) this.stage = RELEASE;
  }

  /** Silent at once. */
  stop() {
    this.stage = IDLE;
    this.value = 0;
  }

  get active() {
    return this.stage !== IDLE;
  }

  get releasing() {
    return this.stage === RELEASE;
  }

  process(): number {
    switch (this.stage) {
      case ATTACK:
        this.value += (ATTACK_TARGET - this.value) * this.aC;
        if (this.value >= 1) {
          this.value = 1;
          this.stage = DECAY;
        }
        break;
      case DECAY:
        this.value += (this.s - this.value) * this.dC;
        if (Math.abs(this.value - this.s) < 1e-4) {
          this.value = this.s;
          this.stage = SUSTAIN;
        }
        break;
      case SUSTAIN:
        this.value += (this.s - this.value) * this.dC;
        break;
      case RELEASE:
        this.value -= this.value * this.rC;
        if (this.value < 1e-4) {
          this.value = 0;
          this.stage = IDLE;
        }
        break;
    }
    return this.value;
  }
}

// The shapes, in the order of the panel. 0 is a triangle.
const LFO_SINE = 1;
const LFO_SQUARE = 2;
const LFO_SAW = 3;
const LFO_SH = 4;

/** Free-running LFO with an output in -1..1. */
export class Lfo {
  phase = 0;
  private held = 0;
  private smooth = 0;
  constructor(private rand: () => number) {}

  /** Advances by n samples and returns the value. */
  tick(rate: number, shape: number, n: number, sampleRate: number): number {
    this.phase += (rate * n) / sampleRate;
    if (this.phase >= 1) {
      this.phase -= Math.floor(this.phase);
      this.held = this.rand() * 2 - 1;
    }
    const t = this.phase;
    let v: number;
    switch (shape) {
      case LFO_SINE:
        v = Math.sin(t * Math.PI * 2);
        break;
      case LFO_SQUARE:
        v = t < 0.5 ? 1 : -1;
        break;
      case LFO_SAW:
        v = 1 - 2 * t;
        break;
      case LFO_SH:
        v = this.held;
        break;
      default:
        v = t < 0.25 ? t * 4 : t < 0.75 ? 2 - t * 4 : t * 4 - 4;
    }
    // Round the corners a touch, as a real LFO's output stage would.
    this.smooth += (v - this.smooth) * Math.min(1, n / (sampleRate * 0.004));
    return this.smooth;
  }
}
