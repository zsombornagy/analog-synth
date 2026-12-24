import { Envelope } from '../../dsp/envelope';
import { OnePole, SvfHP, TWIN, VoiceFilter } from '../../dsp/filter';
import { Osc, SAW } from '../../dsp/osc';
import { Rng, Wander, clamp, mtof, tanh } from '../../dsp/util';
import type { Mods } from '../instrument';
import { CHARACTER, POLY, type VoiceParams } from './voice-params';

/** How much of a voice's error is new on each note, when notes go round the voices. The rest is how it was built. */
const PER_NOTE = 0.25;

const TAU = Math.PI * 2;

/** How long a voice takes to move to another place in the stack, in seconds. */
const SETTLE = 0.01;

/**
 * Feedback at its highest: how much of a quiet sound is left after one time round, and the most that comes back of a loud
 * one. If it came back louder than it went in, the filter would start to play notes of its own.
 */
const FEEDBACK = 0.9;
const FEEDBACK_MOST = 0.25;

/**
 * One voice: up to three oscillators, sub and noise into a filter, a high-pass and an amplifier,
 * with its own envelopes and drift. With two layers, oscillator 2 has all of that to itself.
 * No two voices are built quite alike.
 */
export class Voice {
  readonly osc1: Osc;
  readonly osc2: Osc;
  readonly osc3: Osc;
  readonly filter = new VoiceFilter();
  private readonly hp2 = new SvfHP();
  private readonly hp1 = new OnePole();
  private readonly hpBack = new OnePole();
  private readonly fenv = new Envelope();
  private readonly aenv = new Envelope();
  // The second layer.
  private layered = false;
  private readonly filterB = new VoiceFilter();
  private readonly hp2B = new SvfHP();
  private readonly hp1B = new OnePole();
  private readonly fenvB = new Envelope();
  private readonly aenvB = new Envelope();
  private readonly rng: Rng;
  private readonly driftA: Wander;
  private readonly driftB: Wander;
  private readonly driftC: Wander;
  private readonly driftD: Wander;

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
  /** What is left of rounding off the sub's last edge. */
  private subEdge = 0;
  private lastV2 = 0;
  private lastOut = 0;
  private lfoFade = 1;
  /** Stack position: detune in semitones and pan -1..1 */
  private offset = 0;
  private pan = 0;
  /** Where it is going. It takes a moment, as a jump would click. */
  offsetTo = 0;
  panTo = 0;
  /**
   * What is off about this voice, -1..1: it was built that way and stays so, like one drum of a kit. As notes go round
   * the voices, a repeated note sounds a little different each time, and the same again when its turn comes.
   */
  readonly quirk: { pitch: number; cutoff: number; time: number; place: number };
  // How far off it is on this note.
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
    this.osc3 = new Osc(this.rng.next());
    this.driftD = new Wander(this.rng, 0.31, sr);
    this.quirk = { pitch: this.rng.bi(), cutoff: this.rng.bi(), time: this.rng.bi(), place: this.rng.bi() };
  }

  get active() {
    return this.aenv.active || (this.layered && this.aenvB.active);
  }

  /** Let go of, and only fading. */
  get releasing() {
    return this.active && !this.gated;
  }

  /** How far open its amplifier is, 0..1. */
  get level() {
    return this.layered ? Math.max(this.aenv.value, this.aenvB.value) : this.aenv.value;
  }

  /** Silent at once, and free for another note, with nothing left in the envelopes to start it from. */
  stop() {
    for (const e of [this.aenv, this.fenv, this.aenvB, this.fenvB]) e.stop();
    this.channel = -1;
    this.gated = false;
    this.gain = 0;
  }

  start(channel: number, note: number, velocity: number, P: VoiceParams, glide: number, stamp: number, retrigger = true, from?: number) {
    const wasActive = this.active;
    if (!wasActive) {
      this.stop();
      this.settle();
    }
    this.channel = channel;
    this.stamp = stamp;
    this.velocity = velocity;
    this.target = note;
    this.glideTime = glide;
    this.bend = 0;
    if (from !== undefined) this.pitch = from;
    else if (!wasActive || glide <= 0) this.pitch = note;
    if (!wasActive) {
      this.filter.reset();
      this.filterB.reset();
      this.lastOut = 0;
    }
    const { drift, detune } = CHARACTER[P.model];
    const v = P.vintage * drift;
    // In mono and unison the same voices play every note, so all of it is new. Otherwise every note would be off alike.
    const fresh = P.mode === POLY ? PER_NOTE : 1;
    const off = (fixed: number) => (fixed * (1 - fresh) + this.rng.bi() * fresh) * v;
    this.pitchErr = off(this.quirk.pitch) * detune * 0.06;
    this.cutErr = Math.pow(2, off(this.quirk.cutoff) * 0.25);
    this.envErr = 1 + off(this.quirk.time) * 0.15;
    this.layered = P.layered;
    this.configureEnvelopes(P);
    if (retrigger || !this.gated) {
      for (const e of [this.fenv, this.aenv, this.fenvB, this.aenvB]) e.gateOn();
      this.lfoFade = P.lfoDelay > 0 ? 0 : 1;
    }
    this.gated = true;
  }

  /** Takes its place in the stack at once, for a note that was not heard before. */
  settle() {
    if (this.gain > 0) return;
    this.offset = this.offsetTo;
    this.pan = this.panTo;
  }

  configureEnvelopes(P: VoiceParams) {
    const e = this.envErr;
    this.fenv.set(P.fA * e, P.fD * e, P.fS, P.fR * e, this.sr);
    this.aenv.set(P.aA * e, P.aD * e, P.aS, P.aR * e, this.sr);
    this.fenvB.set(P.f2A * e, P.f2D * e, P.f2S, P.f2R * e, this.sr);
    this.aenvB.set(P.a2A * e, P.a2D * e, P.a2S, P.a2R * e, this.sr);
    // A note that is only ringing on keeps its layers until it has faded.
    if (this.gated) this.layered = P.layered;
  }

  release() {
    this.gated = false;
    for (const e of [this.fenv, this.aenv, this.fenvB, this.aenvB]) e.gateOff();
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number, P: VoiceParams, lfo: number, mods: Mods) {
    const sr = this.sr;
    const ch = CHARACTER[P.model];
    const near = 1 - Math.exp(-n / (SETTLE * sr));
    this.offset += (this.offsetTo - this.offset) * near;
    this.pan += (this.panTo - this.pan) * near;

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
    const dA = this.driftA.tick(n) * drift * ch.detune * 0.1;
    const dB = this.driftB.tick(n) * drift * ch.detune * 0.1;
    const dC = this.driftC.tick(n);
    const vib = lfoV * (P.lfoPitch + mods.mod * 0.6) * 2;
    const base = this.pitch + this.bend + this.offset + this.pitchErr + vib;
    const n2 = base + P.oct2 * 12 + P.semi2 + P.det2 / 100 + dB;
    const dt2 = Math.min(0.45, mtof(n2) / sr);
    const l3 = P.l3;
    const n3 = base + P.oct3 * 12 + P.semi3 + P.det3 / 100 + this.driftD.tick(n) * drift * ch.detune * 0.1;
    const dt3 = Math.min(0.45, mtof(n3) / sr);
    const pwm = lfoV * P.lfoPW * 0.45;
    const pw2 = clamp(P.pw2 - pwm, 0.03, 0.97);

    // Filter envelope runs per sample, but the cutoff follows it per control block.
    let fe = 0;
    for (let i = 0; i < n; i++) fe = this.fenv.process();
    const n1 = base + P.oct1 * 12 + dA + P.envPitch * fe;
    const dt1 = Math.min(0.45, mtof(n1) / sr);
    const width1 = P.pw1 + pwm + P.envPW * fe * 0.45;
    const pw1 = clamp(width1, 0.03, 0.97);
    const vel = this.velocity;
    // Where a filter stands, in octaves from its cutoff knob, before its own envelope.
    const octs =
      P.ktrack * ((this.pitch - 60) / 12) +
      P.velCut * (vel - 0.7) * 1.5 +
      lfoV * P.lfoCutoff * 3 +
      mods.cutoff +
      P.brill * 1.3 +
      dC * drift * 0.12;
    const envOcts = 6 + P.velCut * (vel - 0.6) * 4;
    const tune = (f: VoiceFilter, cutoff: number, reso: number, env: number) => {
      const hz = clamp(cutoff * this.cutErr * ch.bright * Math.pow(2, octs + env * envOcts), 15, sr * 0.45);
      f.type = P.ftype;
      f.gentle = P.gentle;
      f.set(hz, clamp(reso + mods.reso, 0, 1), P.drive + ch.sat, P.fmode, sr);
    };
    tune(this.filter, P.cutoff, P.reso, P.fenv * fe);
    if (P.ftype === TWIN) this.hp2.set(P.hpf, P.hpfReso, sr);
    else this.hp1.set(P.hpf, sr);
    const layered = this.layered;
    if (layered) {
      let feB = 0;
      for (let i = 0; i < n; i++) feB = this.fenvB.process();
      tune(this.filterB, P.cutoff2, P.resonance2, P.filterEnv2 * feB);
      if (P.ftype === TWIN) this.hp2B.set(P.hpf2, P.hpfReso2, sr);
      else this.hp1B.set(P.hpf2, sr);
    }

    const velGain = 1 - P.velAmp + P.velAmp * vel;
    const trem = 1 - P.lfoAmp * 0.5 * (1 + lfoV);
    const targetGain = velGain * trem * 0.45;
    const gStep = (targetGain - this.gain) / n;
    const panL = Math.cos((this.pan + 1) * Math.PI * 0.25) * 1.414;
    const panR = Math.sin((this.pan + 1) * Math.PI * 0.25) * 1.414;

    const { osc1, osc2, osc3, filter, filterB, aenv, aenvB } = this;
    const w1 = P.w1;
    const w2 = P.w2;
    const l1 = P.l1;
    const l2 = P.l2;
    // A saw starts low and a pulse high, so together they would cancel out the lowest tone. Upside down, they add up.
    const lp = w1 === SAW ? -P.lp : P.lp;
    const ls = P.sub;
    const ln = P.noise * 0.7;
    const w3 = P.w3;
    const xm = P.xmod * 0.9;
    const xmPW = P.xmodPW * 0.45;
    const xmCut = P.xmodCut * 2.5;
    const sync1 = P.sync && ch.firstFollows;
    const sync2 = P.sync && !ch.firstFollows;
    const twin = P.ftype === TWIN;
    const fb = (P.feedback * FEEDBACK) / (this.filter.boost * (twin ? this.hp2.boost : 1));
    // On the gentle slope the steep output comes back, as the filter rings in step with the other one.
    const steepBack = fb > 0 && P.gentle && filter.isCascade;
    if (steepBack) this.hpBack.set(P.hpf, sr);
    // Oscillator 2 moves the width on every sample, one sample late.
    let width = xmPW > 0 ? clamp(width1 + xmPW * this.lastV2, 0.03, 0.97) : pw1;
    if (xmPW === 0) osc1.widthMoved = osc1.widthMoves = 0;
    // Turned over with a saw, like the pulse above. In sync, the sine follows the oscillator that leads: that is the
    // pitch you hear, and it never jumps.
    const s1 = P.sine1 * (w1 === SAW ? -0.5 : 0.5);
    const s2 = P.sine2 * (w2 === SAW ? -0.5 : 0.5);
    const sine1 = sync1 ? osc2 : osc1;
    const sine2 = sync2 ? osc1 : osc2;
    let gain = this.gain;
    let lastV2 = this.lastV2;
    let lastOut = this.lastOut;
    let subFlip = this.subFlip;
    let subEdge = this.subEdge;
    for (let i = 0; i < n; i++) {
      const step = xm > 0 ? clamp(dt1 * (1 + xm * lastV2), 0, 0.45) : dt1;
      let v2 = sync2 ? lastV2 : osc2.process(w2, dt2, pw2);
      if (xmPW > 0) {
        const next = clamp(width1 + xmPW * v2, 0.03, 0.97);
        osc1.widthMoved = osc1.widthMoves;
        osc1.widthMoves = next - width;
      }
      const pulse = lp !== 0 ? osc1.pulse(step, width) * lp : 0;
      const v1 = osc1.process(w1, step, width);
      let jump = 0;
      if (sync1) {
        jump = osc1.takeTail();
        if (osc2.wrapped) jump += osc1.sync(w1, step, width, osc2.wrapFrac, l1, lp);
      }
      // The sub flips whenever the leading oscillator starts over, with both sides of the edge rounded off.
      const lead = sync1 ? osc2 : osc1;
      let sub = subFlip + subEdge;
      subEdge = 0;
      if (lead.wrapped) {
        const past = Math.min(1, lead.wrapFrac);
        sub -= subFlip * past * past;
        subEdge = subFlip * (1 - past) * (1 - past);
        subFlip = -subFlip;
      }
      if (sync2) {
        v2 = osc2.process(w2, dt2, pw2) + osc2.takeTail();
        if (osc1.wrapped) v2 += osc2.sync(w2, dt2, pw2, osc1.wrapFrac);
      }
      lastV2 = v2;
      width += osc1.widthMoves;
      if (xmCut > 0) filter.shake(Math.pow(2, xmCut * v2));
      let mix = v1 * l1 + jump + pulse;
      if (!layered) mix += v2 * l2;
      if (l3 > 0) mix += osc3.process(w3, dt3, 0.5) * l3;
      if (ls > 0) mix += sub * ls * 0.8;
      if (ln > 0) mix += this.rng.bi() * ln;
      let y = filter.process(mix * 0.5 + (fb > 0 ? FEEDBACK_MOST * tanh((lastOut * fb) / FEEDBACK_MOST) : 0));
      y = twin ? this.hp2.process(y) : this.hp1.hp(y);
      lastOut = steepBack ? this.hpBack.hp(filter.whole) : y;
      gain += gStep;
      if (s1 !== 0) y += Math.sin(TAU * sine1.phase) * s1;
      const sineB = s2 !== 0 ? Math.sin(TAU * sine2.phase) * s2 : 0;
      let out: number;
      if (layered) {
        const x = filterB.process(v2 * l2 * 0.5);
        const b = (twin ? this.hp2B.process(x) : this.hp1B.hp(x)) + sineB;
        out = (y * aenv.process() + b * aenvB.process()) * gain;
      } else {
        out = (y + sineB) * aenv.process() * gain;
      }
      L[off + i] += out * panL;
      R[off + i] += out * panR;
    }
    this.gain = gain;
    this.lastV2 = lastV2;
    this.lastOut = lastOut;
    this.subFlip = subFlip;
    this.subEdge = subEdge;
    if (!this.active) this.stop();
  }
}
