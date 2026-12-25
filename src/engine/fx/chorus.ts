import { OnePole } from '../dsp/filter';

// A bucket-brigade style stereo chorus: one delay line read by a triangle LFO, with the
// left and right taps moving in opposite directions, and a dark, slightly soft wet path.
// Mode I is slow and gentle, II a little faster and deeper, I+II a fast shimmer.

const MODES = [
  { rate: 0, depth: 0, centre: 0 },
  { rate: 0.513, depth: 1.85, centre: 3.6 },
  { rate: 0.863, depth: 2.0, centre: 3.9 },
  { rate: 9.75, depth: 0.35, centre: 3.3 },
];

export class Chorus {
  private buf: Float32Array;
  private w = 0;
  private phase = 0;
  private mode = 0;
  private lpL = new OnePole();
  private lpR = new OnePole();
  private hp = new OnePole();
  /** Samples of tail left to play after the input goes silent. */
  tail = 0;

  constructor(private sr: number) {
    this.buf = new Float32Array(Math.ceil(sr * 0.03));
    this.lpL.set(7500, sr);
    this.lpR.set(7500, sr);
    this.hp.set(90, sr);
  }

  setMode(m: number) {
    this.mode = m;
  }

  /** Forgets what it has heard. */
  clear() {
    this.buf.fill(0);
    this.tail = 0;
  }

  process(L: Float32Array, R: Float32Array, off: number, n: number, mix: number, input: boolean) {
    const m = MODES[this.mode] ?? MODES[1];
    const sr = this.sr;
    const buf = this.buf;
    const size = buf.length;
    const inc = m.rate / sr;
    const wet = mix * 0.9;
    const dry = 1 - mix * 0.35;
    if (input) this.tail = size;
    else this.tail = Math.max(0, this.tail - n);
    for (let i = off; i < off + n; i++) {
      const x = this.hp.hp((L[i] + R[i]) * 0.5);
      buf[this.w] = x;
      this.phase += inc;
      if (this.phase >= 1) this.phase -= 1;
      const tri = this.phase < 0.5 ? this.phase * 4 - 1 : 3 - this.phase * 4;
      const dL = ((m.centre + tri * m.depth) * sr) / 1000;
      const dR = ((m.centre - tri * m.depth) * sr) / 1000;
      const yL = this.lpL.lp(read(buf, this.w, dL, size));
      const yR = this.lpR.lp(read(buf, this.w, dR, size));
      this.w = (this.w + 1) % size;
      L[i] = L[i] * dry + yL * wet;
      R[i] = R[i] * dry + yR * wet;
    }
  }
}

/** Reads `delay` samples behind write index w, with linear interpolation. */
export function read(buf: Float32Array, w: number, delay: number, size: number): number {
  let r = w - delay;
  while (r < 0) r += size;
  const i = r | 0;
  const f = r - i;
  const a = buf[i];
  const b = buf[i + 1 === size ? 0 : i + 1];
  return a + (b - a) * f;
}
