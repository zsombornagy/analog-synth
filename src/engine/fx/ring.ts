import { Envelope } from '../dsp/envelope';

const BLOCK = 16;
const TAU = Math.PI * 2;
/** How far the sweep reaches, in octaves. */
const REACH = 4;
/** Two tones multiplied are quieter than one. */
const MAKEUP = 1.25;

/** A ring modulator: multiplies the sound with a sine, whose speed can sweep away and come back. */
export class Ring {
  private phase = 0;
  private mix = 0;
  private speed = 180;
  private sweep = 0;
  private readonly env = new Envelope();

  constructor(private sr: number) {}

  set(speed: number, sweep: number, attack: number, decay: number) {
    this.speed = speed;
    this.sweep = sweep * REACH;
    this.env.set(attack, decay, 0, 0.01, this.sr);
  }

  /** Starts the sweep. */
  start() {
    this.env.gateOn();
  }

  process(L: Float32Array, R: Float32Array, off: number, n: number, mix: number) {
    if (mix === 0 && this.mix < 1e-4) {
      this.mix = 0;
      for (let i = 0; i < n; i++) this.env.process();
      return;
    }
    for (let pos = 0; pos < n; pos += BLOCK) {
      const m = Math.min(BLOCK, n - pos);
      let e = 0;
      for (let i = 0; i < m; i++) e = this.env.process();
      const inc = Math.min(0.45, (this.speed * Math.pow(2, this.sweep * e)) / this.sr);
      const step = ((mix - this.mix) * 0.1) / m;
      for (let i = off + pos; i < off + pos + m; i++) {
        this.phase += inc;
        if (this.phase >= 1) this.phase -= 1;
        this.mix += step;
        const g = 1 - this.mix + this.mix * MAKEUP * Math.sin(TAU * this.phase);
        L[i] *= g;
        R[i] *= g;
      }
    }
  }
}
