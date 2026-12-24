import { machineOf } from '../song/machines';
import type { Patch } from '../song/params';
import { isInstrumentAudible } from '../song/song';
import type { Instrument, Song } from '../song/types';
import { StereoBus } from './bus';
import { TapeDelay } from './fx/delay';
import { Master } from './fx/master';
import { Reverb } from './fx/reverb';
import { Arpeggiator } from './instruments/arpeggiator';
import { DrumMachine } from './instruments/drums/drum-machine';
import { SAME_TIME, type InstrumentEngine } from './instruments/instrument';
import { PolySynth } from './instruments/synth/poly-synth';
import { Sequencer, type PlayMode, type Position, type SeqSink } from './sequencer';

/** Channels used by the live keyboard, kept clear of tracker tracks. */
export const LIVE_CHANNEL = 1000;

/** Mute and solo fade this fast, in seconds, so that they do not click. */
const GATE_TIME = 0.005;

/** When an instrument goes to another machine, the old one fades out under it over this many seconds. */
const HANDOVER_TIME = 0.04;

interface Slot {
  /** Which of the machines it is, by id. */
  machine: string;
  engine: InstrumentEngine;
  /** Pan set by the P effect, or null to use the instrument's own. */
  panMod: number | null;
  /** 1 while the mixer lets it through, 0 while it is muted or another is soloed. */
  gate: number;
  peak: number;
  /** The machine it was switched from, and how loud that still is. */
  leaving?: { engine: InstrumentEngine; level: number };
}

/**
 * Everything that makes sound: instruments, the tracker, effects and the master bus.
 * Pure TypeScript with no Web Audio, so it runs the same in the AudioWorklet, in a
 * worker rendering a WAV file, and in tests.
 */
export class Engine {
  readonly seq: Sequencer;
  private slots: Slot[] = [];
  private delay: TapeDelay;
  private reverb: Reverb;
  private master: Master;
  /** One instrument at a time, before its volume, pan and sends. */
  private dry = new StereoBus();
  private toDelay = new StereoBus();
  private toReverb = new StereoBus();
  private wet = new StereoBus();
  /** Skips the master bus, for measuring levels in tests and scripts. */
  bypassMaster = false;

  constructor(
    readonly sr: number,
    public song: Song,
  ) {
    const sink: SeqSink = {
      noteOn: (i, ch, note, vel) => this.slots[i]?.engine.noteOn(ch, note, vel),
      noteOff: (i, ch) => this.slots[i]?.engine.noteOff(ch),
      noteComing: (i, ch) => this.slots[i]?.engine.noteComing?.(ch),
      glideTo: (i, ch, note, sec, vel) => this.slots[i]?.engine.glideTo(ch, note, sec, vel),
      setBend: (i, ch, semis) => this.slots[i]?.engine.setBend(ch, semis),
      setVelocity: (i, ch, vel) => this.slots[i]?.engine.setVelocity(ch, vel),
      setMod: (i, kind, value) => {
        const s = this.slots[i];
        if (!s) return;
        if (kind === 'pan') s.panMod = value;
        else s.engine.mods[kind] = value;
      },
    };
    this.seq = new Sequencer(sr, song, sink);
    this.delay = new TapeDelay(sr);
    this.reverb = new Reverb(sr);
    this.master = new Master(sr);
    this.setSong(song);
  }

  private makeEngine(inst: Instrument, index: number): InstrumentEngine {
    return inst.kind === 'drums' ? new DrumMachine(this.sr, inst.patch) : new Arpeggiator(new PolySynth(this.sr, inst.patch, index + 1), inst.patch);
  }

  /** Takes a new song, keeping instrument engines (and their sounding notes) that still fit. */
  setSong(song: Song) {
    this.song = song;
    const next: Slot[] = [];
    song.instruments.forEach((inst, i) => {
      const old = this.slots[i];
      const machine = machineOf(inst).id;
      if (old?.machine === machine) {
        old.engine.setPatch(inst.patch);
        next.push(old);
        return;
      }
      const engine = this.makeEngine(inst, i);
      const slot: Slot = { machine, engine, panMod: null, gate: isInstrumentAudible(song, i) ? 1 : 0, peak: 0 };
      if (old) {
        // Held notes and what the song has set by effects go on. The old machine fades from as loud as it was, so one that was muted stays silent.
        slot.panMod = old.panMod;
        Object.assign(engine.mods, old.engine.mods);
        if (inst.kind === 'synth') for (const { ch, note, vel } of old.engine.held) engine.noteOn(ch, note, vel);
        slot.leaving = { engine: old.engine, level: old.gate };
      }
      next.push(slot);
    });
    this.slots = next;
    this.seq.setSong(song);
  }

  setPatch(index: number, patch: Patch) {
    const inst = this.song.instruments[index];
    if (!inst) return;
    inst.patch = patch;
    this.slots[index]?.engine.setPatch(patch);
  }

  play(mode: PlayMode, order: number, pattern: number, row = 0) {
    this.resetMods();
    this.seq.start(mode, order, pattern, row);
  }

  stop() {
    this.seq.stop();
    this.resetMods();
  }

  private resetMods() {
    for (const s of this.slots) {
      s.engine.mods.cutoff = 0;
      s.engine.mods.reso = 0;
      s.engine.mods.mod = 0;
      s.panMod = null;
    }
  }

  liveNoteOn(inst: number, note: number, vel: number) {
    this.slots[inst]?.engine.noteOn(LIVE_CHANNEL + note, note, vel);
  }

  liveNoteOff(inst: number, note: number) {
    this.slots[inst]?.engine.noteOff(LIVE_CHANNEL + note);
  }

  set onRow(fn: ((p: Position) => void) | null) {
    this.seq.onRow = fn;
  }

  get peaks(): number[] {
    return this.slots.map((s) => s.peak);
  }

  get masterPeak(): [number, number, number] {
    return [this.master.peakL, this.master.peakR, this.master.reduction];
  }

  get voiceCount(): number {
    return this.slots.reduce((a, s) => a + s.engine.activeVoices, 0);
  }

  /** Renders n samples into L and R (overwriting them). */
  render(L: Float32Array, R: Float32Array, n: number) {
    L.fill(0, 0, n);
    R.fill(0, 0, n);
    this.toDelay.clear(n);
    this.toReverb.clear(n);
    this.dry.clear(n);
    for (const s of this.slots) s.peak *= 0.9;
    this.renderPlayback(L, R, n);
    this.renderEffects(L, R, n);
  }

  /** Instruments and tracker, split at the tracker's ticks so notes start on the exact sample. */
  private renderPlayback(L: Float32Array, R: Float32Array, n: number) {
    const seq = this.seq;
    let pos = 0;
    while (pos < n) {
      let k = n - pos;
      if (seq.playing) {
        if (seq.counter <= SAME_TIME) {
          seq.doTick();
          seq.counter += seq.samplesPerTick;
        }
        k = Math.min(k, Math.max(1, Math.ceil(seq.counter - SAME_TIME)));
      }
      const clock = { playing: seq.playing, part: seq.part, beat: seq.beat, perSample: seq.bpm / 60 / this.sr };
      for (const s of this.slots) s.engine.follow?.(clock);
      this.renderInstruments(L, R, pos, k);
      if (seq.playing) seq.counter -= k;
      pos += k;
    }
  }

  private renderEffects(L: Float32Array, R: Float32Array, n: number) {
    const { toDelay, toReverb, wet } = this;
    const fx = this.song.fx;
    wet.clear(n);
    const delaySec = (fx.delayTime * 60) / this.seq.bpm;
    this.delay.process(toDelay.L, toDelay.R, wet.L, wet.R, n, delaySec, fx.delayFeedback, fx.delayTone, fx.delayWow, fx.delayPingPong >= 0.5);
    wet.addTo(L, R, n);
    // The echoes also feed the reverb a little, for a softer tail.
    wet.addTo(toReverb.L, toReverb.R, n, 0.3);
    wet.clear(n);
    this.reverb.process(toReverb.L, toReverb.R, wet.L, wet.R, n, fx.reverbSize, fx.reverbDecay, fx.reverbDamp, fx.reverbMod);
    wet.addTo(L, R, n);
    if (!this.bypassMaster) this.master.process(L, R, n, fx.tape, fx.master, fx.age);
  }

  private renderInstruments(L: Float32Array, R: Float32Array, off: number, n: number) {
    const { L: sl, R: sr } = this.dry;
    const { L: delayL, R: delayR } = this.toDelay;
    const { L: reverbL, R: reverbR } = this.toReverb;
    const insts = this.song.instruments;
    const gateStep = 1 / (GATE_TIME * this.sr);
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const inst = insts[i];
      if (!inst) continue;
      sl.fill(0, 0, n);
      sr.fill(0, 0, n);
      if (slot.leaving) this.renderLeaving(slot, sl, sr, n);
      slot.engine.render(sl, sr, 0, n);
      const pan = slot.panMod ?? inst.pan;
      // Volume knob law: 0.7 is unity gain, full is +6 dB.
      const vol = inst.volume * inst.volume * 2;
      const gl = vol * Math.min(1, 1 - pan);
      const gr = vol * Math.min(1, 1 + pan);
      const ds = inst.delaySend;
      const rs = inst.reverbSend;
      const open = isInstrumentAudible(this.song, i);
      let { peak, gate } = slot;
      for (let j = 0; j < n; j++) {
        if (open ? gate < 1 : gate > 0) gate = open ? Math.min(1, gate + gateStep) : Math.max(0, gate - gateStep);
        const l = sl[j] * gl * gate;
        const r = sr[j] * gr * gate;
        L[off + j] += l;
        R[off + j] += r;
        if (ds > 0) {
          delayL[off + j] += l * ds;
          delayR[off + j] += r * ds;
        }
        if (rs > 0) {
          reverbL[off + j] += l * rs;
          reverbR[off + j] += r * rs;
        }
        const a = l > 0 ? l : -l;
        const b = r > 0 ? r : -r;
        if (a > peak) peak = a;
        if (b > peak) peak = b;
      }
      slot.peak = peak;
      slot.gate = gate;
    }
  }

  /** Fills the buffers with what is left of the machine an instrument was switched from. */
  private renderLeaving(slot: Slot, L: Float32Array, R: Float32Array, n: number) {
    const leaving = slot.leaving!;
    leaving.engine.render(L, R, 0, n);
    const step = 1 / (HANDOVER_TIME * this.sr);
    for (let j = 0; j < n; j++) {
      leaving.level = Math.max(0, leaving.level - step);
      L[j] *= leaving.level;
      R[j] *= leaving.level;
    }
    if (leaving.level === 0) slot.leaving = undefined;
  }
}
