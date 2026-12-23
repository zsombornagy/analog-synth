import { OnePole } from '../dsp/filter';
import { warm } from '../dsp/util';

// The master bus: a gentle glue compressor, tape-style saturation and a soft limiter,
// so many voices piled up stay warm instead of clipping.

export class Master {
  private env = 0;
  private dcL = new OnePole();
  private dcR = new OnePole();
  private atk: number;
  private rel: number;
  /** Peak level of the last block, for the meter. */
  peakL = 0;
  peakR = 0;
  reduction = 0;

  constructor(sr: number) {
    this.atk = 1 - Math.exp(-1 / (0.008 * sr));
    this.rel = 1 - Math.exp(-1 / (0.25 * sr));
    this.dcL.set(12, sr);
    this.dcR.set(12, sr);
  }

  process(L: Float32Array, R: Float32Array, n: number, tape: number, volume: number) {
    const thresh = 0.45;
    const ratio = 2;
    let pl = 0;
    let pr = 0;
    let red = 1;
    for (let i = 0; i < n; i++) {
      let l = L[i];
      let r = R[i];
      const lvl = Math.max(Math.abs(l), Math.abs(r));
      this.env += (lvl - this.env) * (lvl > this.env ? this.atk : this.rel);
      let g = 1;
      if (this.env > thresh) g = Math.pow(this.env / thresh, 1 / ratio - 1);
      red = Math.min(red, g);
      l *= g * 1.4;
      r *= g * 1.4;
      l = this.dcL.hp(warm(l, tape));
      r = this.dcR.hp(warm(r, tape));
      // Soft limiter: transparent below 0.8, smoothly approaching 1.
      l = softLimit(l * volume);
      r = softLimit(r * volume);
      L[i] = l;
      R[i] = r;
      const al = Math.abs(l);
      const ar = Math.abs(r);
      if (al > pl) pl = al;
      if (ar > pr) pr = ar;
    }
    this.peakL = pl;
    this.peakR = pr;
    this.reduction = red;
  }
}

export function softLimit(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.8) return x;
  const over = a - 0.8;
  const y = 0.8 + 0.2 * (over / (over + 0.2));
  return x < 0 ? -y : y;
}
