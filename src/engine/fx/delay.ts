import { OnePole } from '../dsp/filter';
import { tanh } from '../dsp/util';
import { MIN_BPM } from '../../song/types';
import { read } from './chorus';

// A tape echo: the delay time glides when changed (the pitch warps like a real tape
// machine), wow and flutter wobble the read heads, and every repeat gets darker,
// thinner and a little saturated. Ping-pong bounces the repeats between the sides.

/** Four beats at the slowest tempo, the longest a song can ask for. */
const LONGEST_SECONDS = (4 * 60) / MIN_BPM;
/** Room for the wow, and for the right side's head, which sits a little later. */
const SPARE_SECONDS = 0.02;
const RIGHT_HEAD_SECONDS = 0.011;

export class TapeDelay {
  private bufL: Float32Array;
  private bufR: Float32Array;
  private w = 0;
  private time = 0; // current delay in samples (smoothed)
  private wow = 0;
  private flutter = 0;
  private lpL = new OnePole();
  private lpR = new OnePole();
  private hpL = new OnePole();
  private hpR = new OnePole();

  constructor(private sr: number) {
    const size = Math.ceil(sr * (LONGEST_SECONDS + SPARE_SECONDS));
    this.bufL = new Float32Array(size);
    this.bufR = new Float32Array(size);
    this.hpL.set(140, sr);
    this.hpR.set(140, sr);
  }

  /**
   * Reads inL/inR, adds the echoes into outL/outR.
   * seconds: delay time, fb: feedback 0..1, tone 0..1, wow 0..1, ping: ping-pong.
   */
  process(
    inL: Float32Array,
    inR: Float32Array,
    outL: Float32Array,
    outR: Float32Array,
    n: number,
    seconds: number,
    fb: number,
    tone: number,
    wow: number,
    ping: boolean,
  ) {
    const sr = this.sr;
    const size = this.bufL.length;
    const target = Math.min(seconds, LONGEST_SECONDS) * sr;
    if (this.time === 0) this.time = target;
    const lpf = 1200 * Math.pow(10, tone);
    this.lpL.set(lpf, sr);
    this.lpR.set(lpf, sr);
    const glide = 1 - Math.exp(-1 / (0.25 * sr));
    const wowInc = 0.6 / sr;
    const flInc = 6.3 / sr;
    const depth = wow * 0.0025 * sr; // up to 2.5 ms of wow
    const fdepth = wow * 0.00025 * sr;
    const feedback = Math.min(fb, 0.97);
    for (let i = 0; i < n; i++) {
      this.time += (target - this.time) * glide;
      this.wow += wowInc;
      if (this.wow >= 1) this.wow -= 1;
      this.flutter += flInc;
      if (this.flutter >= 1) this.flutter -= 1;
      const mod = Math.sin(this.wow * 6.2832) * depth + Math.sin(this.flutter * 6.2832) * fdepth;
      const d = Math.max(1, this.time + mod);
      const yL = read(this.bufL, this.w, d, size);
      const yR = read(this.bufR, this.w, d + (ping ? 0 : sr * RIGHT_HEAD_SECONDS), size);
      const fL = this.hpL.hp(this.lpL.lp(yL));
      const fR = this.hpR.hp(this.lpR.lp(yR));
      let xL: number;
      let xR: number;
      if (ping) {
        const mono = (inL[i] + inR[i]) * 0.5;
        xL = mono + fR * feedback;
        xR = fL * feedback;
      } else {
        xL = inL[i] + fL * feedback;
        xR = inR[i] + fR * feedback;
      }
      this.bufL[this.w] = tanh(xL * 0.9) / 0.9;
      this.bufR[this.w] = tanh(xR * 0.9) / 0.9;
      this.w = this.w + 1 === size ? 0 : this.w + 1;
      outL[i] += fL;
      outR[i] += fR;
    }
  }
}
