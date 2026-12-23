import { OnePole } from '../dsp/filter';
import { Rng, warm } from '../dsp/util';
import { read } from './chorus';

// The master bus: a gentle glue compressor, tape-style saturation and a soft limiter,
// so many voices piled up stay warm instead of clipping. "Age" plays the mix back
// off an old tape: slow wow and fast flutter in pitch, softened highs, and a little
// hiss that follows the music (so silence stays silent).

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
  private tapeL: Float32Array;
  private tapeR: Float32Array;
  private tw = 0;
  private wow = 0;
  private flutter = 0;
  private ageLpL = new OnePole();
  private ageLpR = new OnePole();
  private hissLp = new OnePole();
  private rng = new Rng(0x7a9e);
  private lastAge = -1;

  constructor(private sr: number) {
    this.tapeL = new Float32Array(Math.ceil(sr * 0.02));
    this.tapeR = new Float32Array(Math.ceil(sr * 0.02));
    this.hissLp.set(6000, sr);
    this.atk = 1 - Math.exp(-1 / (0.008 * sr));
    this.rel = 1 - Math.exp(-1 / (0.25 * sr));
    this.dcL.set(12, sr);
    this.dcR.set(12, sr);
  }

  process(L: Float32Array, R: Float32Array, n: number, tape: number, volume: number, age = 0) {
    if (age !== this.lastAge) {
      this.lastAge = age;
      const lp = 20000 * Math.pow(0.4, age);
      this.ageLpL.set(lp, this.sr);
      this.ageLpR.set(lp, this.sr);
    }
    if (age > 0.001) this.ageing(L, R, n, age);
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

  private ageing(L: Float32Array, R: Float32Array, n: number, age: number) {
    const sr = this.sr;
    const size = this.tapeL.length;
    const centre = sr * 0.0025;
    const wowDepth = age * 0.0009 * sr;
    const flDepth = age * 0.00007 * sr;
    const hiss = age * 0.0035;
    for (let i = 0; i < n; i++) {
      this.tapeL[this.tw] = L[i];
      this.tapeR[this.tw] = R[i];
      this.wow += 0.53 / sr;
      if (this.wow >= 1) this.wow -= 1;
      this.flutter += 7.1 / sr;
      if (this.flutter >= 1) this.flutter -= 1;
      const d = centre + Math.sin(this.wow * 6.2832) * wowDepth + Math.sin(this.flutter * 6.2832) * flDepth;
      let l = this.ageLpL.lp(read(this.tapeL, this.tw, d, size));
      let r = this.ageLpR.lp(read(this.tapeR, this.tw, d, size));
      this.tw = this.tw + 1 === size ? 0 : this.tw + 1;
      // Hiss rides on the programme level, like tape noise you only notice under the music.
      const h = this.hissLp.lp(this.rng.bi()) * hiss * Math.min(1, this.env * 4);
      l += h;
      r += h * 0.9;
      L[i] = l;
      R[i] = r;
    }
  }
}

export function softLimit(x: number): number {
  const a = Math.abs(x);
  if (a <= 0.8) return x;
  const over = a - 0.8;
  const y = 0.8 + 0.2 * (over / (over + 0.2));
  return x < 0 ? -y : y;
}
