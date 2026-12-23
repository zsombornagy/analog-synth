import type { Patch } from '../song/params';
import { Envelope, Lfo } from './dsp/envelope';
import { OnePole, SvfHP, TWIN, VoiceFilter } from './dsp/filter';
import { Osc } from './dsp/osc';
import { Rng, Wander, clamp } from './dsp/util';
import { Chorus } from './fx/chorus';
import type { InstrumentEngine } from './instrument';

/** Control values (pitch, cutoff, LFO) are updated every CTRL samples. */
export const CTRL = 16;
const VOICES = 16;

/**
 * Hidden character of each model, on top of the patch: how much the voices drift,
 * how hard the oscillators push the filter, and a small brightness bias.
 */
const CHARACTER = [
  { drift: 1.0, sat: 0.1, bright: 1.0, spread: 1.0 }, // Cinema
  { drift: 1.5, sat: 0.18, bright: 0.92, spread: 1.0 }, // Heirloom
  { drift: 1.15, sat: 0.12, bright: 1.05, spread: 1.4 }, // Colossus
  { drift: 0.45, sat: 0.05, bright: 0.95, spread: 0.8 }, // Reverie (stable DCOs)
  { drift: 0.8, sat: 0.08, bright: 1.1, spread: 1.2 }, // Horizon
  { drift: 1.25, sat: 0.3, bright: 0.9, spread: 0.6 }, // Bedrock
];

/** Patch values copied into fields, so the audio loop never looks up strings. */
class Params {
  model = 1;
  w1 = 0;
  oct1 = 0;
  pw1 = 0.5;
  l1 = 0.8;
  w2 = 0;
  oct2 = 0;
  semi2 = 0;
  det2 = 7;
  pw2 = 0.5;
  l2 = 0.6;
  sync = false;
  xmod = 0;
  sub = 0;
  noise = 0;
  ftype = 0;
  cutoff = 2400;
  reso = 0.2;
  fenv = 0.35;
  ktrack = 0.5;
  fmode = 0;
  hpf = 20;
  drive = 0.15;
  fA = 0.005;
  fD = 0.6;
  fS = 0.3;
  fR = 0.5;
  aA = 0.005;
  aD = 0.8;
  aS = 0.8;
  aR = 0.6;
  lfoRate = 4.5;
  lfoShape = 0;
  lfoDelay = 0.4;
  lfoPitch = 0.04;
  lfoCutoff = 0;
  lfoPW = 0;
  lfoAmp = 0;
  mode = 0;
  stack = 1;
  spread = 0.3;
  glide = 0;
  vintage = 0.35;
  velCut = 0.3;
  velAmp = 0.5;
  brill = 0;
  chorus = 0;
  chorusMix = 0.5;

  load(p: Patch) {
    this.model = p.model | 0;
    this.w1 = p.osc1Wave | 0;
    this.oct1 = p.osc1Oct | 0;
    this.pw1 = p.osc1PW;
    this.l1 = p.osc1Level;
    this.w2 = p.osc2Wave | 0;
    this.oct2 = p.osc2Oct | 0;
    this.semi2 = p.osc2Semi | 0;
    this.det2 = p.osc2Detune;
    this.pw2 = p.osc2PW;
    this.l2 = p.osc2Level;
    this.sync = p.osc2Sync >= 0.5;
    this.xmod = p.xmod;
    this.sub = p.subLevel;
    this.noise = p.noiseLevel;
    this.ftype = p.filterType | 0;
    this.cutoff = p.cutoff;
    this.reso = p.resonance;
    this.fenv = p.filterEnv;
    this.ktrack = p.keyTrack;
    this.fmode = p.filterMode;
    this.hpf = p.hpf;
    this.drive = p.drive;
    this.fA = p.fA;
    this.fD = p.fD;
    this.fS = p.fS;
    this.fR = p.fR;
    this.aA = p.aA;
    this.aD = p.aD;
    this.aS = p.aS;
    this.aR = p.aR;
    this.lfoRate = p.lfoRate;
    this.lfoShape = p.lfoShape | 0;
    this.lfoDelay = p.lfoDelay;
    this.lfoPitch = p.lfoPitch;
    this.lfoCutoff = p.lfoCutoff;
    this.lfoPW = p.lfoPW;
    this.lfoAmp = p.lfoAmp;
    this.mode = p.voiceMode | 0;
    this.stack = p.unison | 0;
    this.spread = p.spread;
    this.glide = p.glide;
    this.vintage = p.vintage;
    this.velCut = p.velCutoff;
    this.velAmp = p.velAmp;
    this.brill = p.brilliance;
    this.chorus = p.chorus | 0;
    this.chorusMix = p.chorusMix;
  }
}

/** Live modulation from the tracker's effect commands. */
export interface Mods {
  cutoff: number; // octaves
  reso: number; // added to resonance
  mod: number; // extra vibrato 0..1
}

class Voice {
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

  start(channel: number, note: number, velocity: number, P: Params, glide: number, stamp: number, retrigger = true) {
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

  configureEnvelopes(P: Params) {
    const e = this.envErr;
    this.fenv.set(P.fA * e, P.fD * e, P.fS, P.fR * e, this.sr);
    this.aenv.set(P.aA * e, P.aD * e, P.aS, P.aR * e, this.sr);
  }

  release() {
    this.gated = false;
    this.fenv.gateOff();
    this.aenv.gateOff();
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number, P: Params, lfo: number, mods: Mods) {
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
    const dt1 = (440 * Math.pow(2, (n1 - 69) / 12)) / sr;
    const dt2 = (440 * Math.pow(2, (n2 - 69) / 12)) / sr;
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

export class PolySynth implements InstrumentEngine {
  private readonly voices: Voice[] = [];
  private readonly P = new Params();
  private readonly lfo: Lfo;
  private readonly chorus: Chorus;
  private readonly rng = new Rng(0x51f15e);
  private stamp = 0;
  /** Held notes in mono and unison modes, most recent last. */
  private monoStack: { ch: number; note: number; vel: number }[] = [];
  mods: Mods = { cutoff: 0, reso: 0, mod: 0 };

  constructor(
    private sr: number,
    patch: Patch,
    seed = 1,
  ) {
    for (let i = 0; i < VOICES; i++) this.voices.push(new Voice(seed * 7919 + i * 104729 + 1, sr));
    this.lfo = new Lfo(() => this.rng.next());
    this.chorus = new Chorus(sr);
    this.setPatch(patch);
  }

  setPatch(patch: Patch) {
    const P = this.P;
    const oldMode = P.mode;
    P.load(patch);
    if (P.mode !== oldMode) this.allOff(true);
    for (const v of this.voices) if (v.active) v.configureEnvelopes(P);
    this.chorus.setMode(P.chorus);
  }

  /** How many voices one note uses, and their spread. */
  private stackSize() {
    const P = this.P;
    if (P.mode === 1) return Math.min(VOICES, Math.max(4, P.stack * 2));
    return P.stack;
  }

  private layout(v: Voice, i: number, count: number) {
    const P = this.P;
    const sp = P.spread * CHARACTER[P.model].spread;
    if (count > 1) {
      const t = (i / (count - 1)) * 2 - 1;
      v.offset = t * sp * 0.22;
      v.pan = clamp(t * sp, -1, 1);
    } else {
      v.offset = 0;
      // Each voice sits in a slightly different place, like a poly with per-voice panning.
      v.pan = clamp(this.rng.bi() * sp * 0.45, -1, 1);
    }
  }

  private allocate(count: number): Voice[] {
    const out: Voice[] = [];
    const taken = new Set<Voice>();
    for (let k = 0; k < count; k++) {
      let best: Voice | null = null;
      let bestScore = Infinity;
      for (const v of this.voices) {
        if (taken.has(v)) continue;
        // Prefer idle voices, then quiet releasing ones, then the oldest.
        const score = !v.active ? -1e9 + v.stamp : v.aenv.releasing ? -1e6 + v.aenv.value * 1e5 : v.stamp;
        if (score < bestScore) {
          bestScore = score;
          best = v;
        }
      }
      if (!best) break;
      taken.add(best);
      out.push(best);
    }
    return out;
  }

  noteOn(ch: number, note: number, vel: number, glide = -1) {
    const P = this.P;
    if (P.mode === 0) {
      this.releaseChannel(ch);
      const count = this.stackSize();
      const vs = this.allocate(count);
      const stamp = ++this.stamp;
      vs.forEach((v, i) => {
        this.layout(v, i, count);
        v.start(ch, note, vel, P, glide >= 0 ? glide : 0, stamp);
      });
      return;
    }
    // Mono / unison: one group of voices, last note wins, legato while keys are held.
    this.monoStack = this.monoStack.filter((e) => e.ch !== ch);
    this.monoStack.push({ ch, note, vel });
    const count = this.stackSize();
    const group = this.voices.slice(0, count);
    const legato = group.some((v) => v.gated);
    const g = glide >= 0 ? glide : P.glide;
    const stamp = ++this.stamp;
    group.forEach((v, i) => {
      this.layout(v, i, count);
      v.start(ch, note, vel, P, g, stamp, !legato);
    });
  }

  private releaseChannel(ch: number) {
    for (const v of this.voices) if (v.channel === ch && v.gated) v.release();
  }

  noteOff(ch: number) {
    const P = this.P;
    if (P.mode === 0) {
      this.releaseChannel(ch);
      return;
    }
    const wasTop = this.monoStack.length > 0 && this.monoStack[this.monoStack.length - 1].ch === ch;
    this.monoStack = this.monoStack.filter((e) => e.ch !== ch);
    const group = this.voices.slice(0, this.stackSize());
    if (this.monoStack.length === 0) {
      for (const v of group) v.release();
    } else if (wasTop) {
      const top = this.monoStack[this.monoStack.length - 1];
      for (const v of group) {
        v.channel = top.ch;
        v.target = top.note;
        v.glideTime = P.glide;
      }
    }
  }

  /** Glide the channel's sounding note to a new one, without retriggering. */
  glideTo(ch: number, note: number, seconds: number, vel: number) {
    const vs = this.voices.filter((v) => v.channel === ch && v.gated);
    if (vs.length === 0) {
      this.noteOn(ch, note, vel, seconds);
      return;
    }
    for (const v of vs) {
      v.target = note;
      v.glideTime = Math.max(seconds, 0.001);
      v.bend = 0;
    }
  }

  setBend(ch: number, semis: number) {
    for (const v of this.voices) if (v.channel === ch) v.bend = semis;
  }

  setVelocity(ch: number, vel: number) {
    for (const v of this.voices) if (v.channel === ch) v.velocity = vel;
  }

  allOff(hard = false) {
    this.monoStack = [];
    for (const v of this.voices) {
      v.release();
      if (hard) {
        v.aenv.value = 0;
        v.aenv.stage = 0;
        v.channel = -1;
      }
    }
  }

  get activeVoices() {
    return this.voices.reduce((a, v) => a + (v.active ? 1 : 0), 0);
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    const P = this.P;
    let any = false;
    for (let pos = 0; pos < n; pos += CTRL) {
      const m = Math.min(CTRL, n - pos);
      const lfo = this.lfo.tick(P.lfoRate, P.lfoShape, m, this.sr);
      for (const v of this.voices) {
        if (!v.active) continue;
        any = true;
        v.render(L, R, off + pos, m, P, lfo, this.mods);
      }
    }
    if (P.chorus > 0 && (any || this.chorus.tail > 0)) this.chorus.process(L, R, off, n, P.chorusMix, any);
  }
}
