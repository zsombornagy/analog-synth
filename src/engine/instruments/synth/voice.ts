import { retune } from '../../../song/tuning';
import { OnePole } from '../../dsp/filter';
import { Osc, SAW } from '../../dsp/osc';
import { Rng, Wander, clamp, mtof, tanh } from '../../dsp/util';
import { TWIN } from '../../dsp/voice-filter';
import type { Mods } from '../instrument';
import { Layer } from './layer';
import { SubOsc } from './sub-osc';
import { CHARACTER, POLY, type LayerParams, type VoiceParams } from './voice-params';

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

/** The highest pitch and cutoff, as a share of the sample rate. */
const HIGHEST = 0.45;

const pulseWidth = (width: number) => clamp(width, 0.03, 0.97);

/**
 * One voice: up to three oscillators, sub and noise into a layer of filters and envelopes, with a drift of its own.
 * With two layers, oscillator 2 has the second to itself. No two voices are built quite alike.
 */
export class Voice {
  private readonly osc1: Osc;
  private readonly osc2: Osc;
  private readonly osc3: Osc;
  private readonly sub = new SubOsc();
  private readonly first = new Layer();
  private readonly second = new Layer();
  private layered = false;
  /** For what is fed back, if that is not what is heard. */
  private readonly backHighPass = new OnePole();
  private readonly rng: Rng;
  private readonly drift1: Wander;
  private readonly drift2: Wander;
  private readonly drift3: Wander;
  private readonly driftCutoff: Wander;

  channel = -1;
  stamp = 0;
  gated = false;
  pitch = 60;
  target = 60;
  glideTime = 0;
  bend = 0;
  velocity = 1;
  private gain = 0;
  private lfoFade = 1;
  // The last sample of oscillator 2, which bends the next one of oscillator 1, and of what goes back into the filter.
  private last2 = 0;
  private lastOut = 0;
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
    // The order matters: each takes the next random numbers, so another order would change every sound.
    this.rng = new Rng(seed);
    this.osc1 = new Osc(this.rng.next());
    this.osc2 = new Osc(this.rng.next());
    this.drift1 = new Wander(this.rng, 0.35, sr);
    this.drift2 = new Wander(this.rng, 0.27, sr);
    this.driftCutoff = new Wander(this.rng, 0.18, sr);
    this.osc3 = new Osc(this.rng.next());
    this.drift3 = new Wander(this.rng, 0.31, sr);
    this.quirk = { pitch: this.rng.bi(), cutoff: this.rng.bi(), time: this.rng.bi(), place: this.rng.bi() };
  }

  get active() {
    return this.first.amp.active || (this.layered && this.second.amp.active);
  }

  /** Let go of, and only fading. */
  get releasing() {
    return this.active && !this.gated;
  }

  /** How far open its amplifier is, 0..1. */
  get level() {
    return this.layered ? Math.max(this.first.amp.value, this.second.amp.value) : this.first.amp.value;
  }

  /** Silent at once, and free for another note, with nothing left in the envelopes to start it from. */
  stop() {
    this.first.stop();
    this.second.stop();
    this.channel = -1;
    this.gated = false;
    this.gain = 0;
  }

  start(channel: number, note: number, velocity: number, P: VoiceParams, glide: number, stamp: number, retrigger = true, from?: number) {
    const wasActive = this.active;
    if (!wasActive) {
      this.stop();
      this.settle();
      this.first.filter.reset();
      this.second.filter.reset();
      this.lastOut = 0;
    }
    this.channel = channel;
    this.stamp = stamp;
    this.velocity = velocity;
    this.target = note;
    this.glideTime = glide;
    this.bend = 0;
    if (from !== undefined) this.pitch = from;
    else if (!wasActive || glide <= 0) this.pitch = note;
    this.missALittle(P);
    this.layered = P.layered;
    this.configureEnvelopes(P);
    if (retrigger || !this.gated) {
      this.first.gateOn();
      this.second.gateOn();
      this.lfoFade = P.lfo.delay > 0 ? 0 : 1;
    }
    this.gated = true;
  }

  /** Decides how far off this note is. */
  private missALittle(P: VoiceParams) {
    const { drift, detune } = CHARACTER[P.model];
    const v = P.vintage * drift;
    // In mono and unison the same voices play every note, so all of it is new. Otherwise every note would be off alike.
    const fresh = P.mode === POLY ? PER_NOTE : 1;
    const off = (fixed: number) => (fixed * (1 - fresh) + this.rng.bi() * fresh) * v;
    this.pitchErr = off(this.quirk.pitch) * detune * 0.06;
    this.cutErr = Math.pow(2, off(this.quirk.cutoff) * 0.25);
    this.envErr = 1 + off(this.quirk.time) * 0.15;
  }

  /** Takes its place in the stack at once, for a note that was not heard before. */
  settle() {
    if (this.gain > 0) return;
    this.offset = this.offsetTo;
    this.pan = this.panTo;
  }

  configureEnvelopes(P: VoiceParams) {
    this.first.configure(P.first, this.envErr, this.sr);
    this.second.configure(P.second, this.envErr, this.sr);
    // A note that is only ringing on keeps its layers until it has faded.
    if (this.gated) this.layered = P.layered;
  }

  release() {
    this.gated = false;
    this.first.gateOff();
    this.second.gateOff();
  }

  /** Moves the pitch, the place in the stack and the LFO's fade on by n samples. */
  private move(n: number, lfoDelay: number) {
    const { sr } = this;
    const near = 1 - Math.exp(-n / (SETTLE * sr));
    this.offset += (this.offsetTo - this.offset) * near;
    this.pan += (this.panTo - this.pan) * near;
    if (this.glideTime > 0 && this.pitch !== this.target) {
      const c = 1 - Math.exp((-n * 3) / (this.glideTime * sr));
      this.pitch += (this.target - this.pitch) * c;
      if (Math.abs(this.target - this.pitch) < 0.001) this.pitch = this.target;
    } else {
      this.pitch = this.target;
    }
    if (this.lfoFade < 1) this.lfoFade = Math.min(1, this.lfoFade + n / (lfoDelay * sr));
  }

  /** Adds a short block to L and R. All that moves slowly is worked out once for the block, and the rest for each sample. */
  render(L: Float32Array, R: Float32Array, off: number, n: number, P: VoiceParams, lfoNow: number, mods: Mods, cents: number[] | null = null) {
    const { sr, osc1, osc2, osc3, first, second, layered, velocity } = this;
    const model = CHARACTER[P.model];
    this.move(n, P.lfo.delay);
    const lfo = lfoNow * this.lfoFade;

    // Pitch. These four share one source of random numbers, so they have to keep their order.
    const drift = P.vintage * model.drift;
    const astray = (wander: Wander) => wander.tick(n) * drift * model.detune * 0.1;
    const astray1 = astray(this.drift1);
    const astray2 = astray(this.drift2);
    const cutoffDrift = this.driftCutoff.tick(n);
    const astray3 = astray(this.drift3);
    const vibrato = lfo * (P.lfo.pitch + mods.mod * 0.6) * 2;
    // The keys keep their numbers, and only the tone is moved. A chord made by an effect is in tune too.
    const played = this.pitch + this.bend;
    const tuned = cents ? played + retune(cents, played) : played;
    const base = tuned + this.offset + this.pitchErr + vibrato;
    const brightness = first.advance(n);
    const perSample = (note: number) => Math.min(HIGHEST, mtof(note) / sr);
    const dt1 = perSample(base + P.osc1.octave * 12 + astray1 + P.envPitch * brightness);
    const dt2 = perSample(base + P.osc2.octave * 12 + P.osc2.semi + P.osc2.detune / 100 + astray2);
    const dt3 = perSample(base + P.osc3.octave * 12 + P.osc3.semi + P.osc3.detune / 100 + astray3);
    const pwm = lfo * P.lfo.width * 0.45;
    const width1 = P.osc1.width + pwm + P.envWidth * brightness * 0.45;
    const width2 = pulseWidth(P.osc2.width - pwm);

    // Filters. Where they stand, in octaves from the cutoff knob, before their own envelopes.
    const twin = P.filterType === TWIN;
    const octaves =
      P.keyTrack * ((this.pitch - 60) / 12) +
      P.velocity.cutoff * (velocity - 0.7) * 1.5 +
      lfo * P.lfo.cutoff * 3 +
      mods.cutoff +
      P.brilliance * 1.3 +
      cutoffDrift * drift * 0.12;
    const reach = 6 + P.velocity.cutoff * (velocity - 0.6) * 4;
    const tune = ({ filter, highPass }: Layer, set: LayerParams, envelope: number) => {
      const hz = clamp(set.cutoff * this.cutErr * model.bright * Math.pow(2, octaves + set.envelope * envelope * reach), 15, sr * HIGHEST);
      filter.type = P.filterType;
      filter.gentle = P.gentle;
      filter.set(hz, clamp(set.resonance + mods.reso, 0, 1), P.drive + model.sat, P.filterMode, sr);
      highPass.set(set.highPass, set.highPassResonance, twin, sr);
    };
    tune(first, P.first, brightness);
    if (layered) tune(second, P.second, second.advance(n));

    // Loudness and place.
    const loudness = 1 - P.velocity.amp + P.velocity.amp * velocity;
    const tremolo = 1 - P.lfo.amp * 0.5 * (1 + lfo);
    const gainStep = (loudness * tremolo * 0.45 - this.gain) / n;
    const left = Math.cos((this.pan + 1) * Math.PI * 0.25) * 1.414;
    const right = Math.sin((this.pan + 1) * Math.PI * 0.25) * 1.414;

    // What goes into the mix. A saw starts low and a pulse high, so together they would cancel out the lowest tone.
    // Upside down, they add up. The same goes for a saw and its sine.
    const wave1 = P.osc1.wave;
    const wave2 = P.osc2.wave;
    const wave3 = P.osc3.wave;
    const level1 = P.osc1.level;
    const level2 = P.osc2.level;
    const level3 = P.osc3.level;
    const levelPulse = wave1 === SAW ? -P.osc1.pulse : P.osc1.pulse;
    const levelSub = P.sub;
    const levelNoise = P.noise * 0.7;
    const levelSine1 = P.sine1 * (wave1 === SAW ? -0.5 : 0.5);
    const levelSine2 = P.sine2 * (wave2 === SAW ? -0.5 : 0.5);

    // Who bends whom. In sync, the sine follows the oscillator that leads: that is the pitch you hear, and it never jumps.
    const sync1 = P.sync === 2;
    const sync2 = P.sync === 1;
    const lead1 = sync1 ? osc2 : osc1;
    const lead2 = sync2 ? osc1 : osc2;
    const toPitch = P.xmod * 0.9;
    const toWidth = P.xmodWidth * 0.45;
    const toCutoff = P.xmodCutoff * 2.5;
    // Oscillator 2 moves the width on every sample, one sample late.
    let width = toWidth > 0 ? pulseWidth(width1 + toWidth * this.last2) : pulseWidth(width1);
    if (toWidth === 0) osc1.widthMoved = osc1.widthMoves = 0;

    // Feedback. On the gentle slope the steep output goes back, as the filter rings in step with the other one.
    const { filter, highPass, amp } = first;
    const back = (P.feedback * FEEDBACK) / (filter.boost * highPass.boost);
    const steepBack = back > 0 && P.gentle && filter.isCascade;
    if (steepBack) this.backHighPass.set(P.first.highPass, sr);

    let { gain, last2, lastOut } = this;
    for (let i = 0; i < n; i++) {
      const step = toPitch > 0 ? clamp(dt1 * (1 + toPitch * last2), 0, HIGHEST) : dt1;
      let v2 = sync2 ? last2 : osc2.process(wave2, dt2, width2);
      if (toWidth > 0) {
        const next = pulseWidth(width1 + toWidth * v2);
        osc1.widthMoved = osc1.widthMoves;
        osc1.widthMoves = next - width;
      }
      const pulse = levelPulse !== 0 ? osc1.pulse(step, width) * levelPulse : 0;
      const v1 = osc1.process(wave1, step, width);
      let jump = 0;
      if (sync1) {
        jump = osc1.takeTail();
        if (osc2.wrapped) jump += osc1.sync(wave1, step, width, osc2.wrapFrac, level1, levelPulse);
      }
      const sub = this.sub.next(lead1);
      if (sync2) {
        v2 = osc2.process(wave2, dt2, width2) + osc2.takeTail();
        if (osc1.wrapped) v2 += osc2.sync(wave2, dt2, width2, osc1.wrapFrac);
      }
      last2 = v2;
      width += osc1.widthMoves;
      if (toCutoff > 0) filter.shake(Math.pow(2, toCutoff * v2));

      let mix = v1 * level1 + jump + pulse;
      if (!layered) mix += v2 * level2;
      if (level3 > 0) mix += osc3.process(wave3, dt3, 0.5) * level3;
      if (levelSub > 0) mix += sub * levelSub * 0.8;
      if (levelNoise > 0) mix += this.rng.bi() * levelNoise;
      let y = highPass.process(filter.process(mix * 0.5 + (back > 0 ? FEEDBACK_MOST * tanh((lastOut * back) / FEEDBACK_MOST) : 0)));
      lastOut = steepBack ? this.backHighPass.hp(filter.whole) : y;

      if (levelSine1 !== 0) y += Math.sin(TAU * lead1.phase) * levelSine1;
      const sine2 = levelSine2 !== 0 ? Math.sin(TAU * lead2.phase) * levelSine2 : 0;
      gain += gainStep;
      let out: number;
      if (layered) {
        const other = second.highPass.process(second.filter.process(v2 * level2 * 0.5)) + sine2;
        out = (y * amp.process() + other * second.amp.process()) * gain;
      } else {
        out = (y + sine2) * amp.process() * gain;
      }
      L[off + i] += out * left;
      R[off + i] += out * right;
    }
    this.gain = gain;
    this.last2 = last2;
    this.lastOut = lastOut;
    if (!this.active) this.stop();
  }
}
