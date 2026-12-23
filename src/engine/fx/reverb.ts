import { OnePole } from '../dsp/filter';

// A lush hall: input diffusion through four all-passes, then an eight-line feedback
// delay network mixed with a Hadamard matrix. Each line's length slowly wanders, which
// smears the tail into a soft, chorused cloud instead of a metallic ring.

const LINES = 8;
// Mutually prime-ish base lengths in milliseconds.
const BASE_MS = [41.3, 47.9, 53.7, 61.1, 67.9, 73.3, 83.1, 91.7];
const DIFFUSE_MS = [4.7, 6.1, 8.9, 12.3];

class Allpass {
  buf: Float32Array;
  i = 0;
  constructor(len: number) {
    this.buf = new Float32Array(Math.max(1, len));
  }
  process(x: number, g: number) {
    const d = this.buf[this.i];
    const v = x + d * g;
    this.buf[this.i] = v;
    this.i = this.i + 1 === this.buf.length ? 0 : this.i + 1;
    return d - v * g;
  }
}

export class Reverb {
  private lines: Float32Array[] = [];
  private w = new Int32Array(LINES);
  private lens = new Float64Array(LINES);
  private gains = new Float64Array(LINES);
  private damp = new Float64Array(LINES);
  private modPhase = new Float64Array(LINES);
  private diffL: Allpass[];
  private diffR: Allpass[];
  private pre: Float32Array;
  private preW = 0;
  private inHP = new OnePole();
  private inLP = new OnePole();
  private size = -1;
  private decay = -1;
  private v = new Float64Array(LINES);

  constructor(private sr: number) {
    const maxLen = Math.ceil(((BASE_MS[LINES - 1] * 2.4) / 1000) * sr) + 64;
    for (let i = 0; i < LINES; i++) {
      this.lines.push(new Float32Array(maxLen));
      this.modPhase[i] = i / LINES;
    }
    this.diffL = DIFFUSE_MS.map((ms) => new Allpass(Math.round((ms * sr) / 1000)));
    this.diffR = DIFFUSE_MS.map((ms) => new Allpass(Math.round((ms * 1.13 * sr) / 1000)));
    this.pre = new Float32Array(Math.ceil(sr * 0.05));
    this.inHP.set(160, sr);
    this.inLP.set(9000, sr);
  }

  private configure(size: number, decay: number) {
    if (size === this.size && decay === this.decay) return;
    this.size = size;
    this.decay = decay;
    const scale = 0.5 + size * 1.8;
    for (let i = 0; i < LINES; i++) {
      this.lens[i] = (BASE_MS[i] * scale * this.sr) / 1000;
      // Gain so this line falls 60 dB in `decay` seconds.
      this.gains[i] = Math.pow(10, (-3 * this.lens[i]) / (Math.max(decay, 0.2) * this.sr));
    }
  }

  process(
    inL: Float32Array,
    inR: Float32Array,
    outL: Float32Array,
    outR: Float32Array,
    n: number,
    size: number,
    decay: number,
    dampAmt: number,
    modAmt: number,
  ) {
    this.configure(size, decay);
    const sr = this.sr;
    const dampCoef = 0.05 + (1 - dampAmt) * 0.9;
    const modDepth = modAmt * 0.0016 * sr; // up to 1.6 ms of movement
    const modInc = 0.11 / sr;
    const predelay = Math.round(0.022 * sr);
    const v = this.v;
    const lines = this.lines;
    for (let s = 0; s < n; s++) {
      // Predelay, band-limit, diffuse.
      const mono = (inL[s] + inR[s]) * 0.5;
      this.pre[this.preW] = mono;
      let ri = this.preW - predelay;
      if (ri < 0) ri += this.pre.length;
      this.preW = this.preW + 1 === this.pre.length ? 0 : this.preW + 1;
      const x = this.inLP.lp(this.inHP.hp(this.pre[ri]));
      let xl = x;
      let xr = x;
      for (let k = 0; k < 4; k++) {
        xl = this.diffL[k].process(xl, 0.62);
        xr = this.diffR[k].process(xr, 0.62);
      }

      // Read each line (modulated), damp and attenuate it.
      for (let i = 0; i < LINES; i++) {
        const buf = lines[i];
        const size = buf.length;
        let d = this.lens[i];
        if (modDepth > 0 && (i & 1) === 0) {
          this.modPhase[i] += modInc * (1 + i * 0.37);
          if (this.modPhase[i] >= 1) this.modPhase[i] -= 1;
          d += Math.sin(this.modPhase[i] * 6.2832) * modDepth;
        }
        let r = this.w[i] - d;
        if (r < 0) r += size;
        const ii = r | 0;
        const f = r - ii;
        const a = buf[ii];
        const b = buf[ii + 1 === size ? 0 : ii + 1];
        const y = a + (b - a) * f;
        this.damp[i] += (y - this.damp[i]) * dampCoef;
        v[i] = this.damp[i] * this.gains[i];
      }

      const oL = v[0] + v[2] + v[4] + v[6];
      const oR = v[1] + v[3] + v[5] + v[7];

      // Fast Hadamard transform (8 points), normalised.
      for (let h = 1; h < LINES; h <<= 1) {
        for (let i = 0; i < LINES; i += h << 1) {
          for (let j = i; j < i + h; j++) {
            const a = v[j];
            const b = v[j + h];
            v[j] = a + b;
            v[j + h] = a - b;
          }
        }
      }
      const norm = 0.35355339; // 1/sqrt(8)
      for (let i = 0; i < LINES; i++) {
        const buf = lines[i];
        const inj = i & 1 ? xr : xl;
        buf[this.w[i]] = v[i] * norm + inj * (i < 4 ? 0.5 : -0.5);
        this.w[i] = this.w[i] + 1 === buf.length ? 0 : this.w[i] + 1;
      }
      outL[s] += oL * 0.6;
      outR[s] += oR * 0.6;
    }
  }
}
