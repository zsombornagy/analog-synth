import type { Patch } from '../song/params';
import { OnePole, Svf } from './dsp/filter';
import { Rng, warm } from './dsp/util';
import type { InstrumentEngine } from './instrument';

// An analog drum machine, every sound built from oscillators and noise like the
// classic boxes. Notes choose the drum by pitch class:
//   C kick, C# rim, D snare, D# clap, E closed hat, F low tom,
//   F# open hat, G mid tom, G# shaker, A high tom, A# cowbell, B cymbal

export const KICK = 0;
export const RIM = 1;
export const SNARE = 2;
export const CLAP = 3;
export const HAT = 4;
export const TOM_L = 5;
export const OPEN_HAT = 6;
export const TOM_M = 7;
export const SHAKER = 8;
export const TOM_H = 9;
export const COWBELL = 10;
export const CYMBAL = 11;

// Six square-wave partials, the metallic source of hats and cymbals.
const METAL = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

class DrumVoice {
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

/** A tiny stereo room: a few short combs and an all-pass per side. */
class Room {
  private combs: { buf: Float32Array; i: number; lp: number }[] = [];
  private ap: { buf: Float32Array; i: number }[] = [];
  constructor(sr: number) {
    const ms = [23.1, 27.7, 31.3, 36.9, 25.3, 29.9, 33.7, 38.3];
    for (const m of ms) this.combs.push({ buf: new Float32Array(Math.round((m * sr) / 1000)), i: 0, lp: 0 });
    for (const m of [5.1, 6.7]) this.ap.push({ buf: new Float32Array(Math.round((m * sr) / 1000)), i: 0 });
  }
  process(L: Float32Array, R: Float32Array, off: number, n: number, amount: number) {
    if (amount <= 0.001) return;
    const fb = 0.72;
    for (let s = off; s < off + n; s++) {
      const x = (L[s] + R[s]) * 0.15;
      let outL = 0;
      let outR = 0;
      for (let c = 0; c < 8; c++) {
        const cb = this.combs[c];
        const y = cb.buf[cb.i];
        cb.lp = y * 0.55 + cb.lp * 0.45;
        cb.buf[cb.i] = x + cb.lp * fb;
        cb.i = cb.i + 1 === cb.buf.length ? 0 : cb.i + 1;
        if (c < 4) outL += y;
        else outR += y;
      }
      for (let a = 0; a < 2; a++) {
        const ap = this.ap[a];
        const inp = a === 0 ? outL : outR;
        const d = ap.buf[ap.i];
        const y = d - inp * 0.5;
        ap.buf[ap.i] = inp + y * 0.5;
        ap.i = ap.i + 1 === ap.buf.length ? 0 : ap.i + 1;
        if (a === 0) outL = y;
        else outR = y;
      }
      L[s] += outL * amount * 0.5;
      R[s] += outR * amount * 0.5;
    }
  }
}

// Fixed stereo placement, like a mixed drum machine.
const PAN = [0, 0.1, 0, -0.05, 0.25, -0.35, 0.25, 0.05, -0.3, 0.4, 0.15, -0.2];

export class DrumMachine implements InstrumentEngine {
  private voices: DrumVoice[] = [];
  private P: Patch;
  private rng = new Rng(0xd2a3);
  private bufL: Float32Array;
  private bufR: Float32Array;
  private toneL = new OnePole();
  private toneR = new OnePole();
  private room: Room;
  private live = 0;
  mods = { cutoff: 0, reso: 0, mod: 0 };

  constructor(
    private sr: number,
    patch: Patch,
  ) {
    for (let i = 0; i < 14; i++) this.voices.push(new DrumVoice(sr, this.rng));
    this.P = patch;
    this.bufL = new Float32Array(1024);
    this.bufR = new Float32Array(1024);
    this.room = new Room(sr);
    this.setPatch(patch);
  }

  setPatch(patch: Patch) {
    this.P = patch;
  }

  noteOn(ch: number, note: number, vel: number) {
    const kind = ((note % 12) + 12) % 12;
    // The octave nudges the tuning: C-4 is as set, each octave a few semitones away.
    const shift = Math.pow(2, (Math.floor(note / 12) - 5) * (3 / 12));
    if (kind === HAT || kind === OPEN_HAT) {
      for (const v of this.voices) if (!v.done && v.kind === OPEN_HAT) v.chokeIt();
    }
    let voice = this.voices.find((v) => v.done);
    if (!voice) voice = this.voices.reduce((a, b) => (a.t > b.t ? a : b));
    voice.start(kind, Math.max(0.05, vel), ch, this.P, shift);
  }

  noteOff() {
    // Drums are one-shots: they ring out on their own.
  }
  glideTo(ch: number, note: number, _seconds: number, vel: number) {
    this.noteOn(ch, note, vel);
  }
  setBend() {}
  setVelocity() {}
  allOff(hard = false) {
    if (hard) for (const v of this.voices) v.done = true;
  }

  get activeVoices() {
    return this.voices.reduce((a, v) => a + (v.done ? 0 : 1), 0);
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    const any = this.voices.some((v) => !v.done);
    if (any) this.live = this.sr * 1.5;
    else if (this.live <= 0) return;
    this.live -= n;
    if (this.bufL.length < n) {
      this.bufL = new Float32Array(n);
      this.bufR = new Float32Array(n);
    }
    const bl = this.bufL;
    const br = this.bufR;
    bl.fill(0, 0, n);
    br.fill(0, 0, n);
    for (const v of this.voices) if (!v.done) v.render(bl, br, 0, n, PAN[v.kind] ?? 0);
    const P = this.P;
    this.toneL.set(2500 * Math.pow(8, P.drumTone), this.sr);
    this.toneR.set(2500 * Math.pow(8, P.drumTone), this.sr);
    const drive = P.drumDrive;
    this.room.process(bl, br, 0, n, P.drumRoom);
    for (let i = 0; i < n; i++) {
      L[off + i] += warm(this.toneL.lp(bl[i]), drive) * 0.8;
      R[off + i] += warm(this.toneR.lp(br[i]), drive) * 0.8;
    }
  }
}
