import { HAT, KICK, OPEN_HAT, SNARE, TOM_H, TOM_L, TOM_M, CYMBAL } from '../../../song/drum-map';
import type { Patch } from '../../../song/params';
import { Svf } from '../../dsp/filter';
import { type Rng, tanh } from '../../dsp/util';
import type { Mode, Noise, Recipe } from './recipes';

const MAX_MODES = 8;
const MAX_NOISES = 2;
const STEP = 32; // Samples between updates of pitch and filters.
const LONGEST = 8; // Seconds.
const STRIKE_FADE = 0.003;

/** What the panel's knobs do to a recipe. 1 leaves it as written. */
interface Bend {
  pitch: number;
  decay: number;
  bright: number;
  noise: number;
  drop: number;
  level: number;
}

function bendFor(kind: number, P: Patch): Bend {
  const none = { pitch: 1, decay: 1, bright: 1, noise: 1, drop: 1 };
  switch (kind) {
    case KICK:
      return { ...none, pitch: P.kickTune / 48, decay: P.kickDecay / 0.5, drop: P.kickPunch * 2, noise: 0.4 + P.kickPunch * 1.2, level: P.kickLevel };
    case SNARE:
      return { ...none, pitch: P.snareTune / 180, decay: P.snareDecay / 0.22, noise: 0.25 + P.snareSnappy * 1.25, bright: 0.7 + P.snareSnappy * 0.5, level: P.snareLevel };
    case HAT:
    case OPEN_HAT:
      return { ...none, bright: Math.pow(2, (P.hatTone - 0.6) * 1.5), decay: kind === HAT ? P.hatDecay / 0.06 : P.openDecay / 0.06, level: P.hatLevel };
    case TOM_L:
    case TOM_M:
    case TOM_H:
      return { ...none, pitch: (P.tomTune / 110) * (kind === TOM_L ? 1 : kind === TOM_M ? 1.34 : 1.78), decay: P.tomDecay / 0.4, level: P.percLevel };
    case CYMBAL:
      return { ...none, decay: P.openDecay / 0.45, level: P.percLevel };
    default:
      return { ...none, level: P.percLevel };
  }
}

/** A tone that rings and fades: a point turning on a shrinking circle. */
class Ringing {
  private x = 0;
  private y = 0;
  private stepX = 0;
  private stepY = 0;
  private hz = 0;
  private fade = 0;

  start(hz: number, seconds: number, level: number, sr: number) {
    this.x = level;
    this.y = 0;
    this.hz = hz < sr * 0.45 ? hz : 0;
    this.fade = Math.exp(-4.6 / (Math.max(seconds, 0.004) * sr));
  }
  tune(ratio: number, sr: number) {
    const turn = (2 * Math.PI * this.hz * ratio) / sr;
    this.stepX = Math.cos(turn) * this.fade;
    this.stepY = Math.sin(turn) * this.fade;
  }
  next(): number {
    const x = this.x * this.stepX - this.y * this.stepY;
    this.y = this.x * this.stepY + this.y * this.stepX;
    this.x = x;
    return this.y;
  }
  get level() {
    return Math.abs(this.x) + Math.abs(this.y);
  }
}

/** A layer of filtered noise with its own envelope. */
class NoiseLayer {
  private spec!: Noise;
  private filter = new Svf();
  private t = 0;
  private env = 0;
  private fade = 0;
  private strikeFade = 0;
  private strikes: number[] = [];
  private ringsFrom = 0;
  private peaksAt = 0;
  private hz = 0;
  private to = 0;
  private level = 0;
  private grainChance = 0;
  private sweep = 0;
  done = true;

  constructor(
    private sr: number,
    private rng: Rng,
  ) {}

  start(spec: Noise, bend: Bend, bright: number, shift: number) {
    const { sr } = this;
    this.spec = spec;
    this.t = 0;
    this.env = 0;
    this.done = false;
    // A little loose, so no two claps are the same.
    this.strikes = (spec.strikes ?? [0]).map((ms) => (ms ? Math.round((ms * (0.85 + this.rng.next() * 0.3) * sr) / 1000) : 0));
    const last = this.strikes[this.strikes.length - 1];
    this.peaksAt = Math.max(1, (spec.attack ?? 0.0004) * sr);
    this.ringsFrom = last + this.peaksAt + (spec.hold ?? 0) * bend.decay * sr;
    const seconds = Math.max(0.004, spec.decay * bend.decay);
    this.fade = Math.exp(-4.6 / (seconds * sr));
    this.strikeFade = Math.exp(-1 / (STRIKE_FADE * sr));
    this.sweep = Math.exp(-STEP / (seconds * 0.35 * sr));
    this.hz = spec.hz * bright * shift;
    this.to = (spec.to ?? spec.hz) * bright * shift;
    this.grainChance = (spec.grains ?? 0) / sr;
    // Few grains carry little energy, and a narrow band lets little through.
    this.level = spec.level * bend.noise * (spec.grains ? 1.4 * Math.pow(this.grainChance, -0.42) : 1.6);
  }

  tune() {
    this.filter.set(this.hz, this.spec.q ?? 0.7, this.sr);
    this.hz = this.to + (this.hz - this.to) * this.sweep;
  }

  next(): number {
    const { rng, filter } = this;
    const t = this.t++;
    let x: number;
    if (this.grainChance) x = rng.next() < this.grainChance ? rng.bi() : 0;
    else x = rng.bi();
    filter.process(x);
    const { pass } = this.spec;
    const y = pass === 'low' ? filter.lp : pass === 'high' ? filter.hp : filter.bp;
    if (this.strikes.length > 1 && t < this.strikes[this.strikes.length - 1]) this.env = this.strikes.includes(t) ? 1 : this.env * this.strikeFade;
    else {
      const since = t - this.strikes[this.strikes.length - 1];
      if (since < this.peaksAt) this.env = Math.max(this.env, (since + 1) / this.peaksAt);
      else if (t > this.ringsFrom) this.env *= this.fade;
      if (this.env < 1e-4 && t > this.ringsFrom) this.done = true;
    }
    return y * this.env * this.level;
  }
}

/** One hit of a drum described by a recipe. */
export class StruckVoice {
  kind = -1;
  t = 0;
  ch = -1;
  done = true;
  private modes = Array.from({ length: MAX_MODES }, () => new Ringing());
  private ringing = 0;
  private noises: NoiseLayer[];
  private hissing = 0;
  private gain = 1;
  private drive = 0;
  private drop = 0;
  private dropFade = 0;
  private choke = 1;
  private choking = false;

  constructor(
    private sr: number,
    private rng: Rng,
  ) {
    this.noises = Array.from({ length: MAX_NOISES }, () => new NoiseLayer(sr, rng));
  }

  start(recipe: Recipe, kind: number, vel: number, ch: number, P: Patch, shift: number) {
    const { sr, rng } = this;
    const bend = bendFor(kind, P);
    const about = (spread: number) => 1 + rng.bi() * spread;
    this.kind = kind;
    this.ch = ch;
    this.t = 0;
    this.done = false;
    this.choke = 1;
    this.choking = false;
    this.gain = recipe.gain * bend.level * vel;
    this.drive = recipe.drive ?? 0;
    const [octaves, seconds] = recipe.drop ?? [0, 0.01];
    this.drop = octaves * bend.drop;
    this.dropFade = Math.exp(-STEP / (seconds * sr));

    // No two hits land on the same spot: the pitch hardly moves, the balance of the tones does.
    const hz = (recipe.hz ?? 0) * bend.pitch * shift * about(0.006);
    const modes: Mode[] = recipe.modes ?? [];
    this.ringing = modes.length;
    modes.forEach(([ratio, ring, level], i) => {
      // A soft hit wakes the high tones less.
      const soft = i ? 0.45 + 0.55 * vel : 1;
      this.modes[i].start(hz * ratio, ring * bend.decay, level * soft * (i ? about(0.2) : 1), sr);
    });
    const bright = bend.bright * (0.7 + 0.3 * vel) * about(0.06);
    const noises = recipe.noise ?? [];
    this.hissing = noises.length;
    noises.forEach((spec, i) => this.noises[i].start(spec, bend, bright, shift));
  }

  chokeIt() {
    this.choking = true;
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number, pan: number) {
    const { sr, modes, noises, ringing, hissing, drive } = this;
    const left = 1 - Math.max(0, pan);
    const right = 1 + Math.min(0, pan);
    const chokeFade = Math.exp(-1 / (0.006 * sr));
    const push = 1 + drive * 3;
    const back = 1 / Math.pow(push, 0.7);
    for (let i = 0; i < n; i++) {
      if (this.t % STEP === 0) {
        const pitch = Math.pow(2, this.drop);
        this.drop *= this.dropFade;
        for (let m = 0; m < ringing; m++) modes[m].tune(pitch, sr);
        for (let k = 0; k < hissing; k++) noises[k].tune();
      }
      this.t++;
      let y = 0;
      for (let m = 0; m < ringing; m++) y += modes[m].next();
      for (let k = 0; k < hissing; k++) if (!noises[k].done) y += noises[k].next();
      if (drive) y = tanh(y * push) * back;
      if (this.choking) this.choke *= chokeFade;
      y *= this.gain * this.choke;
      L[off + i] += y * left;
      R[off + i] += y * right;
    }
    let level = 0;
    for (let m = 0; m < ringing; m++) level = Math.max(level, modes[m].level);
    for (let k = 0; k < hissing; k++) if (!noises[k].done) level = 1;
    if (level * this.choke < 1e-4 || this.t > sr * LONGEST) this.done = true;
  }
}
