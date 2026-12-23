import { KICK, RIM, SNARE, CLAP, HAT, TOM_L, OPEN_HAT, TOM_M, SHAKER, TOM_H, COWBELL, CYMBAL } from '../../../song/drum-map';
import type { Patch } from '../../../song/params';
import { Svf } from '../../dsp/filter';
import { type Rng, warm } from '../../dsp/util';

// Six square-wave partials, the metallic source of hats and cymbals.
const METAL = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

/** One drum hit: a sine or metallic body and a noise part, each with its own decay. */
export class DrumVoice {
  kind = -1;
  t = 0; // samples since start
  vel = 1;
  ch = -1;
  private phase = 0;
  private phase2 = 0;
  private metal = new Float64Array(6);
  private bp = new Svf();
  private bp2 = new Svf();
  private env = 0;
  private envNoise = 0;
  private dec = 0;
  private decNoise = 0;
  private f0 = 0;
  private f1 = 0;
  private pitchDec = 0;
  private pe = 1;
  private gain = 1;
  private choke = 1;
  private choking = false;
  done = true;

  constructor(
    private sr: number,
    private rng: Rng,
  ) {}

  start(kind: number, vel: number, ch: number, P: Patch, tuneShift: number) {
    const sr = this.sr;
    const k = (s: number) => Math.exp(-1 / (Math.max(s, 0.001) * sr));
    this.kind = kind;
    this.vel = vel;
    this.ch = ch;
    this.t = 0;
    this.done = false;
    this.choking = false;
    this.choke = 1;
    this.env = 1;
    this.envNoise = 1;
    this.phase = 0;
    this.phase2 = 0;
    this.pe = 1;
    this.pitchDec = 1;
    const tomBase = P.tomTune * tuneShift;
    // Sounds without a tonal body or a noise part start those envelopes silent.
    if (kind === CLAP || kind === HAT || kind === OPEN_HAT || kind === CYMBAL || kind === SHAKER) this.env = 0;
    if (kind === COWBELL) this.envNoise = 0;
    switch (kind) {
      case KICK:
        this.f0 = P.kickTune * tuneShift;
        this.f1 = this.f0 * (2.5 + P.kickPunch * 4);
        this.pitchDec = k(0.012 + P.kickPunch * 0.025);
        this.dec = k(P.kickDecay / 4.6);
        this.decNoise = k(0.004);
        this.gain = P.kickLevel * 1.1;
        break;
      case SNARE:
        this.f0 = P.snareTune * tuneShift;
        this.f1 = this.f0 * 1.5;
        this.pitchDec = k(0.01);
        this.dec = k(0.09 / 4.6 + P.snareDecay * 0.05);
        this.decNoise = k(P.snareDecay / 4.6);
        this.bp.set(3400 + P.snareSnappy * 2600, 0.7, sr);
        this.gain = P.snareLevel;
        break;
      case CLAP:
        this.decNoise = k(0.32 / 4.6);
        this.bp.set(1150 * tuneShift, 1.6, sr);
        this.gain = P.percLevel * 1.3;
        break;
      case HAT:
      case OPEN_HAT:
      case CYMBAL: {
        const open = kind === OPEN_HAT;
        const cym = kind === CYMBAL;
        this.decNoise = k((cym ? P.openDecay * 2.2 : open ? P.openDecay : P.hatDecay) / 4.6);
        this.bp.set((cym ? 5200 : 7800 + P.hatTone * 3000) * tuneShift, cym ? 0.8 : 1.4, sr);
        this.bp2.set(cym ? 3000 : 6500, 0.7, sr);
        for (let i = 0; i < 6; i++) this.metal[i] = this.rng.next();
        this.gain = (cym ? P.percLevel * 0.7 : P.hatLevel) * 0.9;
        break;
      }
      case TOM_L:
      case TOM_M:
      case TOM_H:
        this.f0 = tomBase * (kind === TOM_L ? 1 : kind === TOM_M ? 1.34 : 1.78);
        this.f1 = this.f0 * 1.6;
        this.pitchDec = k(0.06);
        this.dec = k(P.tomDecay / 4.6);
        this.decNoise = k(0.02);
        this.gain = P.percLevel * 0.9;
        break;
      case RIM:
        this.f0 = 1680 * tuneShift;
        this.f1 = 520 * tuneShift;
        this.dec = k(0.018);
        this.decNoise = k(0.004);
        this.bp.set(2200, 2.2, sr);
        this.gain = P.percLevel * 0.7;
        break;
      case COWBELL:
        this.f0 = 540 * tuneShift;
        this.f1 = 800 * tuneShift;
        this.dec = k(0.32 / 4.6);
        this.bp.set(2640 * tuneShift, 1.5, sr);
        this.gain = P.percLevel * 0.5;
        break;
      case SHAKER:
        this.decNoise = k(0.07 / 4.6);
        this.bp.set(7000 * tuneShift, 0.8, sr);
        this.gain = P.percLevel * 0.5;
        break;
    }
  }

  chokeIt() {
    this.choking = true;
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number, pan: number) {
    const sr = this.sr;
    const g = this.gain * this.vel;
    const pl = 1 - Math.max(0, pan);
    const pr = 1 + Math.min(0, pan);
    const chokeK = Math.exp(-1 / (0.006 * sr));
    for (let i = 0; i < n; i++) {
      let y = 0;
      const t = this.t++;
      this.pe *= this.pitchDec;
      switch (this.kind) {
        case KICK: {
          // Pitch falls from f1 to f0 along its own envelope.
          const pe = this.pe;
          const freq = this.f0 + (this.f1 - this.f0) * pe;
          this.phase += freq / sr;
          y = Math.sin(this.phase * Math.PI * 2) * this.env;
          // A soft click at the very start, for definition on small speakers.
          y += this.rng.bi() * this.envNoise * 0.25;
          this.env *= this.dec;
          this.envNoise *= this.decNoise;
          y = warm(y * 1.4, 0.5) * 0.9;
          break;
        }
        case SNARE: {
          const pe = this.pe;
          this.phase += (this.f0 * (1 + pe * 0.4)) / sr;
          this.phase2 += (this.f1 * (1 + pe * 0.3)) / sr;
          const body = (Math.sin(this.phase * Math.PI * 2) * 0.7 + Math.sin(this.phase2 * Math.PI * 2) * 0.35) * this.env;
          this.bp.process(this.rng.bi());
          const noise = (this.bp.bp * 1.6 + this.bp.hp * 0.4) * this.envNoise;
          y = body * 0.9 + noise * 0.8;
          this.env *= this.dec;
          this.envNoise *= this.decNoise;
          break;
        }
        case CLAP: {
          // Four quick bursts, then the tail.
          const ms = (t / sr) * 1000;
          const burst = ms < 30 ? Math.exp(-((ms % 10) / 2.2)) : 0;
          this.bp.process(this.rng.bi());
          const tail = ms >= 20 ? this.envNoise : 0;
          y = this.bp.bp * (burst * 1.3 + tail) * 2.2;
          if (ms >= 20) this.envNoise *= this.decNoise;
          break;
        }
        case HAT:
        case OPEN_HAT:
        case CYMBAL: {
          let m = 0;
          const shift = this.kind === CYMBAL ? 0.73 : 1;
          for (let k = 0; k < 6; k++) {
            this.metal[k] += (METAL[k] * shift * 1.95) / sr;
            if (this.metal[k] >= 1) this.metal[k] -= 1;
            m += this.metal[k] < 0.5 ? 1 : -1;
          }
          this.bp.process(m * 0.16 + this.rng.bi() * 0.08);
          this.bp2.process(this.bp.bp);
          y = (this.bp.bp + this.bp2.hp * 0.6) * this.envNoise * 1.8;
          this.envNoise *= this.decNoise;
          break;
        }
        case TOM_L:
        case TOM_M:
        case TOM_H: {
          const pe = this.pe;
          this.phase += (this.f0 * (1 + pe * 0.35)) / sr;
          this.phase2 += (this.f1 * (1 + pe * 0.35)) / sr;
          y = (Math.sin(this.phase * Math.PI * 2) + Math.sin(this.phase2 * Math.PI * 2) * 0.15) * this.env;
          y += this.rng.bi() * this.envNoise * 0.2;
          this.env *= this.dec;
          this.envNoise *= this.decNoise;
          break;
        }
        case RIM: {
          this.phase += this.f0 / sr;
          this.phase2 += this.f1 / sr;
          this.bp.process(Math.sin(this.phase * Math.PI * 2) + (this.phase2 % 1 < 0.5 ? 0.6 : -0.6));
          y = this.bp.bp * this.env * 1.8 + this.rng.bi() * this.envNoise * 0.3;
          this.env *= this.dec;
          this.envNoise *= this.decNoise;
          break;
        }
        case COWBELL: {
          this.phase += this.f0 / sr;
          this.phase2 += this.f1 / sr;
          const sq = (this.phase % 1 < 0.5 ? 1 : -1) + (this.phase2 % 1 < 0.5 ? 1 : -1);
          this.bp.process(sq * 0.5);
          // Fast initial drop, then a longer ring.
          const e = this.env * (0.4 + 0.6 * Math.exp(-t / (0.015 * sr)));
          y = this.bp.bp * e * 1.6;
          this.env *= this.dec;
          break;
        }
        case SHAKER: {
          const att = Math.min(1, t / (0.012 * sr));
          this.bp.process(this.rng.bi());
          y = this.bp.hp * att * this.envNoise;
          if (att >= 1) this.envNoise *= this.decNoise;
          break;
        }
      }
      if (this.choking) this.choke *= chokeK;
      y *= g * this.choke;
      L[off + i] += y * pl;
      R[off + i] += y * pr;
    }
    const level = Math.max(this.env, this.envNoise) * this.choke;
    if ((level < 1e-4 && this.t > sr * 0.05) || this.t > sr * 6) this.done = true;
  }
}
