import { Envelope } from '../../dsp/envelope';
import { OnePole, SvfHP, TWIN, VoiceFilter } from '../../dsp/filter';
import { Osc } from '../../dsp/osc';
import { Rng, Wander, clamp, mtof } from '../../dsp/util';
import type { Mods } from '../instrument';
import { CHARACTER, type VoiceParams } from './voice-params';

/**
 * One voice: two oscillators, sub and noise into a filter, a high-pass and an amplifier,
 * with its own envelopes, drift and small per-note errors.
 */
export class Voice {
  readonly osc1: Osc;
  readonly osc2: Osc;
  readonly filter = new VoiceFilter();
  private readonly hp2 = new SvfHP();
  private readonly hp1 = new OnePole();
  readonly fenv = new Envelope();
  readonly aenv = new Envelope();
  private readonly rng: Rng;
  private readonly driftA: Wander;
  private readonly driftB: Wander;
  private readonly driftC: Wander;

  channel = -1;
  stamp = 0;
  gated = false;
  pitch = 60;
  target = 60;
  glideTime = 0;
  bend = 0;
  velocity = 1;
  private gain = 0;
  private subFlip = 1;
  private lastV2 = 0;
  private lfoFade = 1;
  /** Stack position: detune in semitones and pan -1..1 */
  offset = 0;
  pan = 0;
  // Static per-note imperfections, rolled at every note-on.
  private pitchErr = 0;
  private cutErr = 1;
  private envErr = 1;

  constructor(
    seed: number,
    private sr: number,
  ) {
    this.rng = new Rng(seed);
    this.osc1 = new Osc(this.rng.next());
    this.osc2 = new Osc(this.rng.next());
    this.driftA = new Wander(this.rng, 0.35, sr);
    this.driftB = new Wander(this.rng, 0.27, sr);
    this.driftC = new Wander(this.rng, 0.18, sr);
  }

  get active() {
    return this.aenv.active;
  }

  start(channel: number, note: number, velocity: number, P: VoiceParams, glide: number, stamp: number, retrigger = true) {
    const wasActive = this.active;
    this.channel = channel;
    this.stamp = stamp;
    this.velocity = velocity;
    this.target = note;
    this.glideTime = glide;
    this.bend = 0;
    if (!wasActive || glide <= 0) this.pitch = note;
    if (!wasActive) {
      this.filter.reset();
      this.gain = 0;
    }
    const v = P.vintage * CHARACTER[P.model].drift;
    this.pitchErr = this.rng.bi() * v * 0.06;
    this.cutErr = Math.pow(2, this.rng.bi() * v * 0.25);
    this.envErr = 1 + this.rng.bi() * v * 0.15;
    this.configureEnvelopes(P);
    if (retrigger || !this.gated) {
      this.fenv.gateOn();
      this.aenv.gateOn();
      this.lfoFade = P.lfoDelay > 0 ? 0 : 1;
    }
    this.gated = true;
  }

  configureEnvelopes(P: VoiceParams) {
    const e = this.envErr;
    this.fenv.set(P.fA * e, P.fD * e, P.fS, P.fR * e, this.sr);
    this.aenv.set(P.aA * e, P.aD * e, P.aS, P.aR * e, this.sr);
  }

  release() {
    this.gated = false;
    this.fenv.gateOff();
    this.aenv.gateOff();
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number, P: VoiceParams, lfo: number, mods: Mods) {
    const sr = this.sr;
    const ch = CHARACTER[P.model];

    // Pitch: glide, drift, vibrato, bends.
    if (this.glideTime > 0 && this.pitch !== this.target) {
      const c = 1 - Math.exp((-n * 3) / (this.glideTime * sr));
      this.pitch += (this.target - this.pitch) * c;
      if (Math.abs(this.target - this.pitch) < 0.001) this.pitch = this.target;
    } else {
      this.pitch = this.target;
    }
    if (this.lfoFade < 1) this.lfoFade = Math.min(1, this.lfoFade + n / (P.lfoDelay * sr));
    const lfoV = lfo * this.lfoFade;
    const drift = P.vintage * ch.drift;
    const dA = this.driftA.tick(n) * drift * 0.1;
    const dB = this.driftB.tick(n) * drift * 0.1;
    const dC = this.driftC.tick(n);
    const vib = lfoV * (P.lfoPitch + mods.mod * 0.6) * 2;
    const base = this.pitch + this.bend + this.offset + this.pitchErr + vib;
    const n1 = base + P.oct1 * 12 + dA;
    const n2 = base + P.oct2 * 12 + P.semi2 + P.det2 / 100 + dB;
    const dt1 = mtof(n1) / sr;
    const dt2 = mtof(n2) / sr;
    const pwm = lfoV * P.lfoPW * 0.45;
    const pw1 = clamp(P.pw1 + pwm, 0.03, 0.97);
    const pw2 = clamp(P.pw2 - pwm, 0.03, 0.97);

    // Filter envelope runs per sample, but the cutoff follows it per control block.
    let fe = 0;
    for (let i = 0; i < n; i++) fe = this.fenv.process();
    const vel = this.velocity;
    const octs =
      P.ktrack * ((this.pitch - 60) / 12) +
      P.fenv * fe * (6 + P.velCut * (vel - 0.6) * 4) +
      P.velCut * (vel - 0.7) * 1.5 +
      lfoV * P.lfoCutoff * 3 +
      mods.cutoff +
      P.brill * 1.3 +
      dC * drift * 0.12;
    const cutoff = clamp(P.cutoff * this.cutErr * ch.bright * Math.pow(2, octs), 15, sr * 0.45);
    this.filter.type = P.ftype;
    this.filter.set(cutoff, clamp(P.reso + mods.reso, 0, 1), P.drive + ch.sat, P.fmode, sr);
    if (P.ftype === TWIN) this.hp2.set(P.hpf, P.reso * 0.5, sr);
    else this.hp1.set(P.hpf, sr);

    const velGain = 1 - P.velAmp + P.velAmp * vel;
    const trem = 1 - P.lfoAmp * 0.5 * (1 + lfoV);
    const targetGain = velGain * trem * 0.45;
    const gStep = (targetGain - this.gain) / n;
    const panL = Math.cos((this.pan + 1) * Math.PI * 0.25) * 1.414;
    const panR = Math.sin((this.pan + 1) * Math.PI * 0.25) * 1.414;

    const { osc1, osc2, filter, aenv } = this;
    const w1 = P.w1;
    const w2 = P.w2;
    const l1 = P.l1;
    const l2 = P.l2;
    const ls = P.sub;
    const ln = P.noise * 0.7;
    const xm = P.xmod * 0.9;
    const sync = P.sync;
    const twin = P.ftype === TWIN;
    let gain = this.gain;
    let lastV2 = this.lastV2;
    let subFlip = this.subFlip;
    for (let i = 0; i < n; i++) {
      const v1 = osc1.process(w1, xm > 0 ? dt1 * (1 + xm * lastV2) : dt1, pw1);
      if (osc1.wrapped) subFlip = -subFlip;
      let v2: number;
      if (sync && osc1.wrapped) {
        const corr = osc2.sync(w2, dt2, pw2, osc1.wrapFrac);
        v2 = osc2.process(w2, dt2, pw2) + corr;
      } else {
        v2 = osc2.process(w2, dt2, pw2);
      }
      lastV2 = v2;
      let mix = v1 * l1 + v2 * l2;
      if (ls > 0) mix += subFlip * ls * 0.8;
      if (ln > 0) mix += this.rng.bi() * ln;
      let y = filter.process(mix * 0.5);
      y = twin ? this.hp2.process(y) : this.hp1.hp(y);
      gain += gStep;
      const out = y * aenv.process() * gain;
      L[off + i] += out * panL;
      R[off + i] += out * panR;
    }
    this.gain = gain;
    this.lastV2 = lastV2;
    this.subFlip = subFlip;
    if (!aenv.active) {
      this.channel = -1;
      this.gated = false;
    }
  }
}
