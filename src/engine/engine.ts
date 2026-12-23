import type { Patch } from '../song/params';
import type { Instrument, Song } from '../song/types';
import { DrumMachine } from './drums';
import { TapeDelay } from './fx/delay';
import { Master } from './fx/master';
import { Reverb } from './fx/reverb';
import type { InstrumentEngine } from './instrument';
import { Sequencer, type PlayMode, type Position, type SeqSink } from './sequencer';
import { PolySynth } from './synth';

/** Channels used by the live keyboard, kept clear of tracker tracks. */
export const LIVE_CHANNEL = 1000;

interface Slot {
  kind: string;
  engine: InstrumentEngine;
  /** Pan set by the P effect, or null to use the instrument's own. */
  panMod: number | null;
  peak: number;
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
  private scratchL = new Float32Array(128);
  private scratchR = new Float32Array(128);
  private dlyL = new Float32Array(128);
  private dlyR = new Float32Array(128);
  private revL = new Float32Array(128);
  private revR = new Float32Array(128);
  private wetL = new Float32Array(128);
  private wetR = new Float32Array(128);
  /** Skips the master bus, for measuring levels in tests and scripts. */
  bypassMaster = false;

  constructor(
    readonly sr: number,
    public song: Song,
  ) {
    const sink: SeqSink = {
      noteOn: (i, ch, note, vel) => this.slots[i]?.engine.noteOn(ch, note, vel),
      noteOff: (i, ch) => this.slots[i]?.engine.noteOff(ch),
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
    return inst.kind === 'drums' ? new DrumMachine(this.sr, inst.patch) : new PolySynth(this.sr, inst.patch, index + 1);
  }

  /** Takes a new song, keeping instrument engines (and their sounding notes) that still fit. */
  setSong(song: Song) {
    this.song = song;
    const next: Slot[] = [];
    song.instruments.forEach((inst, i) => {
      const old = this.slots[i];
      if (old && old.kind === inst.kind) {
        old.engine.setPatch(inst.patch);
        next.push(old);
      } else {
        old?.engine.allOff(true);
        next.push({ kind: inst.kind, engine: this.makeEngine(inst, i), panMod: null, peak: 0 });
      }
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

  /** Stops every sound at once. */
  panic() {
    this.seq.stop();
    for (const s of this.slots) s.engine.allOff(true);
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

  private ensure(n: number) {
    if (this.scratchL.length >= n) return;
    const m = Math.max(n, 128);
    this.scratchL = new Float32Array(m);
    this.scratchR = new Float32Array(m);
    this.dlyL = new Float32Array(m);
    this.dlyR = new Float32Array(m);
    this.revL = new Float32Array(m);
    this.revR = new Float32Array(m);
    this.wetL = new Float32Array(m);
    this.wetR = new Float32Array(m);
  }

  /** Renders n samples into L and R (overwriting them). */
  render(L: Float32Array, R: Float32Array, n: number) {
    this.ensure(n);
    L.fill(0, 0, n);
    R.fill(0, 0, n);
    this.dlyL.fill(0, 0, n);
    this.dlyR.fill(0, 0, n);
    this.revL.fill(0, 0, n);
    this.revR.fill(0, 0, n);
    for (const s of this.slots) s.peak *= 0.9;

    // Split the block at tracker ticks, so notes start on the exact sample.
    let pos = 0;
    while (pos < n) {
      let k = n - pos;
      const seq = this.seq;
      if (seq.playing) {
        if (seq.counter <= 0) {
          seq.doTick();
          seq.counter += seq.samplesPerTick;
        }
        k = Math.min(k, Math.max(1, Math.ceil(seq.counter)));
      }
      this.renderInstruments(L, R, pos, k);
      if (seq.playing) seq.counter -= k;
      pos += k;
    }

    // Effects. The delay's echoes also feed the reverb a little, for a softer tail.
    const fx = this.song.fx;
    const wl = this.wetL;
    const wr = this.wetR;
    wl.fill(0, 0, n);
    wr.fill(0, 0, n);
    const delaySec = (fx.delayTime * 60) / this.seq.bpm;
    this.delay.process(this.dlyL, this.dlyR, wl, wr, n, delaySec, fx.delayFeedback, fx.delayTone, fx.delayWow, fx.delayPingPong >= 0.5);
    for (let i = 0; i < n; i++) {
      L[i] += wl[i];
      R[i] += wr[i];
      this.revL[i] += wl[i] * 0.3;
      this.revR[i] += wr[i] * 0.3;
    }
    wl.fill(0, 0, n);
    wr.fill(0, 0, n);
    this.reverb.process(this.revL, this.revR, wl, wr, n, fx.reverbSize, fx.reverbDecay, fx.reverbDamp, fx.reverbMod);
    for (let i = 0; i < n; i++) {
      L[i] += wl[i];
      R[i] += wr[i];
    }
    if (!this.bypassMaster) this.master.process(L, R, n, fx.tape, fx.master, fx.age);
  }

  private renderInstruments(L: Float32Array, R: Float32Array, off: number, n: number) {
    const sl = this.scratchL;
    const sr = this.scratchR;
    const insts = this.song.instruments;
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i];
      const inst = insts[i];
      if (!inst) continue;
      sl.fill(0, 0, n);
      sr.fill(0, 0, n);
      slot.engine.render(sl, sr, 0, n);
      const pan = slot.panMod ?? inst.pan;
      // Volume knob law: 0.7 is unity gain, full is +6 dB.
      const vol = inst.volume * inst.volume * 2;
      const gl = vol * Math.min(1, 1 - pan);
      const gr = vol * Math.min(1, 1 + pan);
      const ds = inst.delaySend;
      const rs = inst.reverbSend;
      let peak = slot.peak;
      for (let j = 0; j < n; j++) {
        const l = sl[j] * gl;
        const r = sr[j] * gr;
        L[off + j] += l;
        R[off + j] += r;
        if (ds > 0) {
          this.dlyL[off + j] += l * ds;
          this.dlyR[off + j] += r * ds;
        }
        if (rs > 0) {
          this.revL[off + j] += l * rs;
          this.revR[off + j] += r * rs;
        }
        const a = l > 0 ? l : -l;
        if (a > peak) peak = a;
      }
      slot.peak = peak;
    }
  }
}
