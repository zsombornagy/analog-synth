import { OnePole, Svf, WIDE_OPEN, opening } from './filter';
import { tanh } from './util';

// Six filter characters, all zero-delay-feedback (topology-preserving) designs, so they
// stay stable and in tune right up to the top of the range and under fast modulation.
//
//  0  Ladder 24: transistor ladder, saturating at every stage; resonance eats the bass.
//  1  OTA 24:    cleaner four-pole cascade, saturating only at its input; rounder resonance.
//  2  SVF 12:    two-pole state-variable, sweeps low-pass → band-pass → high-pass.
//  3  Twin 12:   two-pole low-pass, paired with a resonant two-pole high-pass after it.
//  4  Round 24:  four poles that can each only move so fast, so loud highs are rounded off rather than overloaded.
//  5  SVF 24:    two of the SVF 12 in a row, so it is steep and still sweeps from low-pass to high-pass.

export const LADDER = 0;
export const OTA = 1;
export const SVF = 2;
export const TWIN = 3;
export const ROUND = 4;
export const SVF24 = 5;

/** How much the second half of SVF 24 is held back from ringing. */
const SECOND_K = 1.6;

export class VoiceFilter {
  type = LADDER;
  /** For the filters called 24: takes the sound out half-way, for 12 dB per octave. The resonance of the ones with four steps still goes round all of them. */
  gentle = false;
  /** The most it makes a quiet sound louder, at any frequency it lets through in step. For whoever feeds it its own output. */
  boost = 1;
  /** What it would have given on the steep slope. */
  whole = 0;
  // Ladder / OTA stage states
  private s1 = 0;
  private s2 = 0;
  private s3 = 0;
  private s4 = 0;
  // SVF states
  private ic1 = 0;
  private ic2 = 0;
  /** The second half of SVF 24. */
  private readonly second = new Svf();
  // Coefficients
  private g = 0;
  private G = 0;
  private k = 0;
  private a1 = 0;
  private a2 = 0;
  private a3 = 0;
  private drive = 1;
  private makeup = 1;
  private comp = 0;
  private mode = 0;

  reset() {
    this.s1 = this.s2 = this.s3 = this.s4 = 0;
    this.ic1 = this.ic2 = 0;
    this.second.reset();
  }

  /** cutoff in Hz, resonance 0..1, drive 0..1, mode 0..1 (SVF only). */
  set(cutoff: number, resonance: number, drive: number, mode: number, sampleRate: number) {
    const g = opening(cutoff, sampleRate);
    this.drive = 1 + drive * 3;
    // Partial makeup: driving harder gets denser and a bit louder, as on the real thing.
    this.makeup = 1 / Math.pow(this.drive, 0.65);
    this.mode = mode;
    this.g = g;
    if (this.isCascade) {
      this.G = g / (1 + g);
      // A little past 4 so it sings when fully up; the saturation keeps it bounded.
      this.k = resonance * (this.type === LADDER ? 4.15 : this.type === ROUND ? 4.2 : 4.0);
      // Gain makeup for the passband loss resonance causes (only partly: the loss is part of the sound).
      this.comp = this.type === OTA ? 0.75 : 0.45;
      // Its ring comes back upside down, so only the drive counts.
      this.boost = this.drive * this.makeup;
    } else {
      this.k = 2 - 1.96 * Math.min(resonance, 1);
      this.boost = this.drive * this.makeup * Math.max(1, 1.4 / this.k);
      this.solve(g);
    }
  }

  /** Four steps in a row, rather than one filter that does it all. */
  get isCascade() {
    return this.type === LADDER || this.type === OTA || this.type === ROUND;
  }

  private solve(g: number) {
    this.a1 = 1 / (1 + g * (g + this.k));
    this.a2 = g * this.a1;
    this.a3 = g * this.a2;
    if (this.type === SVF24) this.second.tune(g, SECOND_K);
  }

  /** Moves the cutoff for the next sample only, as a multiple of what set() was given. */
  shake(times: number) {
    const g = Math.min(this.g * times, WIDE_OPEN);
    if (this.isCascade) this.G = g / (1 + g);
    else this.solve(g);
  }

  process(x: number): number {
    return this.isCascade ? this.cascade(x) : this.svf(x);
  }

  private cascade(x: number): number {
    const G = this.G;
    const b = 1 - G;
    const k = this.k;
    // Instantaneous response: y4 = G^4 * u + S, solve the feedback loop for u.
    const S = G * G * G * b * this.s1 + G * G * b * this.s2 + G * b * this.s3 + b * this.s4;
    const G4 = G * G * G * G;
    const xin = x * this.drive * (1 + k * this.comp * 0.25);
    let u = (xin - k * S) / (1 + k * G4);
    u = tanh(u);
    let v: number;
    let y: number;
    let half: number;
    if (this.type === LADDER) {
      v = G * (u - this.s1);
      y = v + this.s1;
      this.s1 = y + v;
      const y1 = tanh(y);
      v = G * (y1 - this.s2);
      y = v + this.s2;
      this.s2 = y + v;
      half = y;
      const y2 = tanh(y);
      v = G * (y2 - this.s3);
      y = v + this.s3;
      this.s3 = y + v;
      v = G * (y - this.s4);
      y = v + this.s4;
      this.s4 = y + v;
    } else if (this.type === ROUND) {
      v = G * tanh(u - this.s1);
      y = v + this.s1;
      this.s1 = y + v;
      v = G * tanh(y - this.s2);
      y = v + this.s2;
      this.s2 = y + v;
      half = y;
      v = G * tanh(y - this.s3);
      y = v + this.s3;
      this.s3 = y + v;
      v = G * tanh(y - this.s4);
      y = v + this.s4;
      this.s4 = y + v;
    } else {
      v = G * (u - this.s1);
      y = v + this.s1;
      this.s1 = y + v;
      v = G * (y - this.s2);
      y = v + this.s2;
      this.s2 = y + v;
      half = y;
      v = G * (y - this.s3);
      y = v + this.s3;
      this.s3 = y + v;
      v = G * (y - this.s4);
      y = v + this.s4;
      this.s4 = y + v;
    }
    this.whole = y * this.makeup;
    return this.gentle ? half * this.makeup : this.whole;
  }

  private svf(x: number): number {
    const v0 = tanh(x * this.drive * 0.7) / 0.7;
    const v3 = v0 - this.ic2;
    const v1 = this.a1 * this.ic1 + this.a2 * v3;
    const v2 = this.ic2 + this.a2 * this.ic1 + this.a3 * v3;
    // Saturating the band-pass state tames the peak the way real circuits do.
    this.ic1 = 2 * tanh((2 * v1 - this.ic1) * 0.5);
    this.ic2 = 2 * v2 - this.ic2;
    let out = this.type === TWIN ? v2 : this.between(v2, v1, v0 - this.k * v1 - v2);
    if (this.type === SVF24 && !this.gentle) {
      const { second } = this;
      second.process(out);
      out = this.between(second.lp, second.bp, second.hp);
    }
    return out * this.makeup;
  }

  /** From low-pass through band-pass to high-pass. */
  private between(low: number, band: number, high: number): number {
    if (this.mode <= 0.001) return low;
    const m = this.mode * 2;
    return m < 1 ? low * (1 - m) + band * m * 1.4 : band * (2 - m) * 1.4 + high * (m - 1);
  }
}

/** The high-pass after it: a plain one, or for the Twin 12 one that can ring as well. */
export class HighPass {
  private readonly plain = new OnePole();
  private readonly ringing = new Svf();
  private rings = false;
  /** The most it makes a sound louder. */
  boost = 1;

  set(cutoff: number, resonance: number, rings: boolean, sampleRate: number) {
    this.rings = rings;
    if (!rings) {
      this.boost = 1;
      this.plain.set(cutoff, sampleRate);
      return;
    }
    const k = 2 - 1.9 * Math.min(resonance, 1);
    this.boost = Math.max(1, 1.4 / k);
    this.ringing.tune(opening(cutoff, sampleRate), k);
  }

  process(x: number): number {
    if (!this.rings) return this.plain.hp(x);
    this.ringing.process(x);
    return this.ringing.hp;
  }
}
