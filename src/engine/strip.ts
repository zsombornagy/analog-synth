import { KNOB_COMMANDS, type Instrument, type KnobCommand } from '../song/types';
import { GLIDING, setByHand, turnKnobs, type Turned, type TurnedStrip } from '../song/knobs';
import { fromNorm, toNorm } from '../song/param-spec';
import type { Patch } from '../song/params';
import { StereoBus } from './bus';
import { isLive, takeNotes, type InstrumentEngine, type Mods } from './instruments/instrument';

/** Mute and solo fade this fast, in seconds, and so do volume and sends, so that they do not click. */
const GATE_TIME = 0.005;

/** When an instrument goes to another machine, the old one fades out under it over this many seconds. */
const HANDOVER_TIME = 0.04;

/** A knob that a command turns goes from one end to the other in this many seconds, in steps of so many samples. */
const TURN_TIME = 0.01;
const TURN_STEP = 16;

/** What is quieter than this has died away. */
const SILENCE = 1e-4;

/** A volume knob below this leaves next to nothing to hear. */
const CLOSED = 0.05;

/** One step from `from` towards `to`. */
const near = (from: number, to: number, step: number) => (from < to ? Math.min(to, from + step) : Math.max(to, from - step));

const isSilent = ({ L, R }: StereoBus, n: number) => {
  for (let j = 0; j < n; j++) if (Math.abs(L[j]) > SILENCE || Math.abs(R[j]) > SILENCE) return false;
  return true;
};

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

/** What the effects of a song have changed on an instrument, and which lasts until the next one. */
export type Settings = Mods & { pan: number | null; turned: Turned };

const NOTHING_SET: Settings = { cutoff: 0, reso: 0, mod: 0, pan: null, turned: {} };

/** One instrument in the mixer: the machine that plays it, and its way to the outputs. */
export class Strip {
  /** Pan set by the P effect, or null to use the instrument's own. */
  panMod: number | null = null;
  /** How far the song has turned the knobs that were chosen for its commands. */
  turned: Turned = {};
  /** The song has stopped or jumped, and what it has set goes when the notes that still ring are gone. */
  private lettingGo = false;
  /** Where the knobs with a command were set by hand. */
  private byHand: Partial<Record<KnobCommand, number>> = {};
  /** It was heard in the last block, or something may have been. */
  private sounds = false;
  /** What the machine is set to in the end, and the knobs that are on the way there, from 0 to 1. */
  private goal: Patch | null = null;
  private readonly moving = new Map<string, number>();
  /** What the commands make of the volume and the sends. */
  private over: Partial<TurnedStrip> = {};
  /** The volume, the sends and the pan as they are now: they move to a new setting without a click. */
  private now: (TurnedStrip & { place: number }) | null = null;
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

  /**
   * Sets its machine and its volume as the instrument says, and then as the song has turned them.
   * With `gently`, the knobs move there, so that notes that sound do not click.
   */
  set(inst: Instrument, gently = false) {
    // After the song, a knob that is turned by hand follows the hand at once.
    const before = this.byHand;
    this.byHand = Object.fromEntries(KNOB_COMMANDS.map((c) => [c, setByHand(inst, c)]));
    if (this.lettingGo) {
      const kept = Object.entries(this.turned).filter(([c]) => before[c as KnobCommand] === this.byHand[c as KnobCommand]);
      if (kept.length < Object.keys(this.turned).length) gently = true;
      this.turned = Object.fromEntries(kept);
    }
    const any = Object.keys(this.turned).length > 0;
    const { patch, strip } = any ? turnKnobs(inst, this.turned) : { patch: inst.patch, strip: {} };
    this.over = strip;
    const from = this.goal;
    this.goal = patch;
    if (gently && from && (this.sounds || this.engine.activeVoices > 0)) {
      for (const [id, spec] of GLIDING) {
        if (patch[id] !== from[id] && !this.moving.has(id)) this.moving.set(id, toNorm(spec, from[id]));
      }
    }
    this.moveKnobs(0);
  }

  /** Moves the knobs that are on their way on by n samples. */
  private moveKnobs(n: number) {
    const goal = this.goal!;
    if (this.moving.size === 0) return this.engine.setPatch(goal);
    const patch = { ...goal };
    for (const [id, from] of this.moving) {
      const spec = GLIDING.get(id)!;
      const to = toNorm(spec, goal[id]);
      const at = near(from, to, n / (TURN_TIME * this.sr));
      if (at === to) this.moving.delete(id);
      else {
        this.moving.set(id, at);
        patch[id] = fromNorm(spec, at);
      }
    }
    this.engine.setPatch(patch);
  }

  /** Turns the knob that the instrument has for a command, from 0 to 1. */
  turn(inst: Instrument, command: KnobCommand, at: number) {
    // To the end, since two commands may have the same knob.
    const { [command]: before, ...others } = this.turned;
    if (before === at && Object.keys(this.turned).at(-1) === command) return;
    this.turned = { ...others, [command]: at };
    this.set(inst, true);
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
    this.turned = old.turned;
    this.lettingGo = old.lettingGo;
    this.byHand = old.byHand;
    this.sounds = old.sounds;
    this.now = old.now;
    Object.assign(this.engine.mods, old.engine.mods);
    if (holds) takeNotes(this.engine, old.engine.held);
    this.leaving = { engine: old.engine, level: old.gate, bus: new StereoBus() };
  }

  /** What the effects of a song have set, for another engine to go on with. */
  get settings(): Settings {
    if (this.lettingGo) return NOTHING_SET;
    return { ...this.engine.mods, pan: this.panMod, turned: this.turned };
  }

  goOnWith(inst: Instrument, { pan, turned, ...mods }: Settings, gently = false) {
    this.lettingGo = false;
    Object.assign(this.engine.mods, mods);
    this.panMod = pan;
    this.turned = turned;
    this.set(inst, gently);
  }

  /** What the effects of a song have set is over, but not yet for the notes that ring: a chord that was faded out would be back. */
  letGo() {
    this.engine.songOver();
    this.lettingGo = true;
  }

  /** Forgets what the effects have set, if the song has let go of it. To be called before anything new is played or set. */
  startAfresh(inst: Instrument) {
    if (!this.lettingGo) return;
    // Nobody hears these notes, and nobody should when the volume is back.
    if ((this.now?.volume ?? 1) < CLOSED && inst.volume >= CLOSED) this.cut();
    this.goOnWith(inst, NOTHING_SET, true);
  }

  /** Silences what rings, but not the keys that someone holds down. */
  cut() {
    this.engine.cut();
    this.leaving = null;
  }

  /** Nothing gets through any more. */
  get closed() {
    return this.gate === 0;
  }

  /** Adds n samples to the outputs, from `off`. `open` is whether the mixer lets it through, and `dry` a bus to work in. */
  render(inst: Instrument, open: boolean, dry: StereoBus, { L, R, delay, reverb }: Outputs, off: number, n: number) {
    if (this.lettingGo && !this.engine.ringing && (this.engine.activeVoices > 0 || !this.sounds)) this.startAfresh(inst);
    dry.clear(n);
    for (let pos = 0; pos < n; ) {
      const k = this.moving.size > 0 ? Math.min(TURN_STEP, n - pos) : n - pos;
      if (this.moving.size > 0) this.moveKnobs(k);
      this.engine.render(dry.L, dry.R, pos, k);
      pos += k;
    }
    if (this.leaving) this.addLeaving(dry, n);
    this.sounds = this.engine.activeVoices > 0 || !isSilent(dry, n);
    const { L: dryL, R: dryR } = dry;
    const { L: delayL, R: delayR } = delay;
    const { L: reverbL, R: reverbR } = reverb;
    const gateStep = 1 / (GATE_TIME * this.sr);
    const to = { volume: inst.volume, delaySend: inst.delaySend, reverbSend: inst.reverbSend, ...this.over, place: this.panMod ?? inst.pan };
    let { volume, delaySend, reverbSend, place } = this.now ?? to;
    if (!this.sounds) place = to.place;
    let { peak, gate } = this;
    for (let j = 0; j < n; j++) {
      if (open ? gate < 1 : gate > 0) gate = open ? Math.min(1, gate + gateStep) : Math.max(0, gate - gateStep);
      if (volume !== to.volume) volume = near(volume, to.volume, gateStep);
      if (delaySend !== to.delaySend) delaySend = near(delaySend, to.delaySend, gateStep);
      if (reverbSend !== to.reverbSend) reverbSend = near(reverbSend, to.reverbSend, gateStep);
      if (place !== to.place) place = near(place, to.place, gateStep);
      const left = Math.min(1, 1 - place);
      const right = Math.min(1, 1 + place);
      // Volume knob law: 0.7 is unity gain, full is +6 dB.
      const gain = volume * volume * 2;
      const l = dryL[j] * (gain * left) * gate;
      const r = dryR[j] * (gain * right) * gate;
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
    this.now = { volume, delaySend, reverbSend, place };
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
