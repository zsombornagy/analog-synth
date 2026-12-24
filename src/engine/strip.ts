import type { Instrument } from '../song/types';
import { StereoBus } from './bus';
import { isLive, type InstrumentEngine } from './instruments/instrument';

/** Mute and solo fade this fast, in seconds, so that they do not click. */
const GATE_TIME = 0.005;

/** When an instrument goes to another machine, the old one fades out under it over this many seconds. */
const HANDOVER_TIME = 0.04;

/** Where a strip sends its sound: the mix, and a part of it to the echo and the hall. */
export interface Outputs {
  L: Float32Array;
  R: Float32Array;
  delay: StereoBus;
  reverb: StereoBus;
}

/** The keys of an instrument that the song is playing, or its arpeggio. */
export interface Keys {
  down: number[];
  /** The ones struck since the last look, also if they are up again. */
  struck: number[];
  /** The ones a bend passed through since then, without a new stroke. */
  bent: number[];
}

/** One instrument in the mixer: the machine that plays it, and its way to the outputs. */
export class Strip {
  /** Pan set by the P effect, or null to use the instrument's own. */
  panMod: number | null = null;
  peak = 0;
  /** The machine it was switched from, how loud that still is, and a bus of its own, clear of the effects of the new one. */
  private leaving: { engine: InstrumentEngine; level: number; bus: StereoBus } | null = null;
  private readonly struck = new Set<number>();
  private readonly bent = new Set<number>();

  constructor(
    private readonly sr: number,
    /** Which of the machines it is, by id. */
    readonly machine: string,
    readonly engine: InstrumentEngine,
    /** 1 while the mixer lets it through, 0 while it is muted or another is soloed. */
    private gate: number,
  ) {
    engine.onStrike = (ch, note) => !isLive(ch) && this.struck.add(note);
  }

  /** Which keys are played, without those of someone playing live. */
  takeKeys(): Keys {
    const down = this.sounding.filter((n) => !isLive(n.ch)).map((n) => n.note + Math.round(n.bend));
    const keys = { down, struck: [...this.struck], bent: [...this.bent] };
    this.struck.clear();
    this.bent.clear();
    return keys;
  }

  private get sounding() {
    return this.engine.sounding ?? this.engine.held;
  }

  /** Bends a note, and remembers the key it gets to: an effect may be there for a moment only. */
  setBend(ch: number, semis: number) {
    this.engine.setBend(ch, semis);
    const note = this.engine.noteAt?.(ch);
    if (note !== undefined) this.bent.add(note + Math.round(semis));
  }

  /**
   * Goes on where the machine before it was: with what the song has set by effects, and if it `holds` notes, with those.
   * The old machine fades from as loud as it was, so one that was muted stays silent.
   */
  takeOver(old: Strip, holds: boolean) {
    this.panMod = old.panMod;
    Object.assign(this.engine.mods, old.engine.mods);
    if (holds) for (const { ch, note, vel } of old.engine.held) this.engine.noteOn(ch, note, vel);
    this.leaving = { engine: old.engine, level: old.gate, bus: new StereoBus() };
  }

  /** Forgets what the effects of a song have set. */
  resetMods() {
    Object.assign(this.engine.mods, { cutoff: 0, reso: 0, mod: 0 });
    this.panMod = null;
  }

  /** Adds n samples to the outputs, from `off`. `open` is whether the mixer lets it through, and `dry` a bus to work in. */
  render({ pan, volume, delaySend, reverbSend }: Instrument, open: boolean, dry: StereoBus, { L, R, delay, reverb }: Outputs, off: number, n: number) {
    dry.clear(n);
    this.engine.render(dry.L, dry.R, 0, n);
    if (this.leaving) this.addLeaving(dry, n);
    const { L: dryL, R: dryR } = dry;
    const { L: delayL, R: delayR } = delay;
    const { L: reverbL, R: reverbR } = reverb;
    const place = this.panMod ?? pan;
    // Volume knob law: 0.7 is unity gain, full is +6 dB.
    const gain = volume * volume * 2;
    const left = gain * Math.min(1, 1 - place);
    const right = gain * Math.min(1, 1 + place);
    const gateStep = 1 / (GATE_TIME * this.sr);
    let { peak, gate } = this;
    for (let j = 0; j < n; j++) {
      if (open ? gate < 1 : gate > 0) gate = open ? Math.min(1, gate + gateStep) : Math.max(0, gate - gateStep);
      const l = dryL[j] * left * gate;
      const r = dryR[j] * right * gate;
      L[off + j] += l;
      R[off + j] += r;
      if (delaySend > 0) {
        delayL[off + j] += l * delaySend;
        delayR[off + j] += r * delaySend;
      }
      if (reverbSend > 0) {
        reverbL[off + j] += l * reverbSend;
        reverbR[off + j] += r * reverbSend;
      }
      peak = Math.max(peak, Math.abs(l), Math.abs(r));
    }
    this.peak = peak;
    this.gate = gate;
  }

  /** Adds what is left of the machine it was switched from. */
  private addLeaving({ L, R }: StereoBus, n: number) {
    const leaving = this.leaving!;
    const { bus } = leaving;
    bus.clear(n);
    leaving.engine.render(bus.L, bus.R, 0, n);
    const step = 1 / (HANDOVER_TIME * this.sr);
    for (let j = 0; j < n; j++) {
      leaving.level = Math.max(0, leaving.level - step);
      L[j] += bus.L[j] * leaving.level;
      R[j] += bus.R[j] * leaving.level;
    }
    if (leaving.level === 0) this.leaving = null;
  }
}
