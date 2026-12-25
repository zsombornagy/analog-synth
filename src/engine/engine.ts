import { machineOf } from '../song/machines';
import { inNewPlaces, type Moved } from '../song/moved';
import type { Patch } from '../song/params';
import { isInstrumentAudible } from '../song/song';
import type { Instrument, Song } from '../song/types';
import { StereoBus } from './bus';
import { TapeDelay } from './fx/delay';
import { Master } from './fx/master';
import { Reverb } from './fx/reverb';
import { Arpeggiator } from './instruments/arpeggiator';
import { DrumMachine } from './instruments/drums/drum-machine';
import { LIVE_CHANNEL, SAME_TIME, type InstrumentEngine } from './instruments/instrument';
import { PolySynth } from './instruments/synth/poly-synth';
import { Strip, type Keys, type Outputs, type Settings as StripSettings } from './strip';
import { Sequencer, type PlayMode, type Position, type SeqSink } from './sequencer';

/** What the effect commands of a song have changed so far, and which lasts until the next one. */
export interface Settings {
  bpm: number;
  /** For each instrument. */
  mods: StripSettings[];
}

/** The time in which everything fades when it is paused, and comes back, in seconds. A cut would click. */
const PAUSE_TIME = 0.02;

/**
 * Everything that makes sound: instruments, the tracker, effects and the master bus.
 * Pure TypeScript with no Web Audio, so it runs the same in the AudioWorklet, in a
 * worker rendering a WAV file, and in tests.
 */
export class Engine {
  readonly seq: Sequencer;
  private strips: Strip[] = [];
  /** Those of instruments that are gone, for the moment in which they fade out. */
  private going: { strip: Strip; inst: Instrument }[] = [];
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
  /** While this is on, everything stands still, also the echoes. */
  paused = false;
  /** From 1, when it plays, to 0. */
  private open = 1;

  constructor(
    readonly sr: number,
    public song: Song,
  ) {
    const sink: SeqSink = {
      noteOn: (i, ch, note, vel) => this.fresh(i)?.engine.noteOn(ch, note, vel),
      noteOff: (i, ch) => this.strips[i]?.engine.noteOff(ch),
      noteComing: (i, ch) => this.strips[i]?.engine.noteComing?.(ch),
      glideTo: (i, ch, note, sec, vel) => this.fresh(i)?.engine.glideTo(ch, note, sec, vel),
      setBend: (i, ch, semis) => this.strips[i]?.setBend(ch, semis),
      setVelocity: (i, ch, vel) => this.strips[i]?.engine.setVelocity(ch, vel),
      setMod: (i, kind, value) => {
        const s = this.fresh(i);
        if (!s) return;
        if (kind === 'pan') s.panMod = value;
        else s.engine.mods[kind] = value;
      },
      turnKnob: (i, command, at) => this.fresh(i)?.turn(this.song.instruments[i], command, at),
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

  /** An instrument that something new is played on or set. */
  private fresh(index: number): Strip | undefined {
    this.strips[index]?.startAfresh(this.song.instruments[index]);
    return this.strips[index];
  }

  /**
   * Takes a new song, keeping instrument engines (and their sounding notes) that still fit.
   * `moved` says where the slots of the song order and the instruments are now, if they have other numbers.
   */
  setSong(song: Song, moved: Moved = {}) {
    const before = this.strips.map((strip, i) => ({ strip, inst: this.song.instruments[i] }));
    // What still rings of the song before is not to be heard louder in this one.
    if (moved.another) this.strips.forEach((_, i) => this.fresh(i));
    this.song = song;
    if (moved.instruments) this.strips = inNewPlaces(this.strips, moved.instruments);
    const { strips } = this;
    this.strips = song.instruments.map((inst, i) => {
      const old: Strip | undefined = strips[i];
      const machine = machineOf(inst).id;
      if (old?.machine === machine) {
        old.set(inst);
        return old;
      }
      const strip = new Strip(this.sr, machine, this.makeEngine(inst, i), isInstrumentAudible(song, i) ? 1 : 0);
      // Held notes go on, but a drum machine would strike them all at once.
      if (old) strip.takeOver(old, inst.kind === 'synth');
      strip.set(inst);
      return strip;
    });
    // One that another machine took over from fades out there.
    const stay = new Set(strips.slice(0, song.instruments.length));
    this.going.push(...before.filter(({ strip }) => !stay.has(strip)));
    this.seq.setSong(song, moved);
  }

  setPatch(index: number, patch: Patch) {
    const inst = this.song.instruments[index];
    if (!inst) return;
    inst.patch = patch;
    this.strips[index]?.set(inst);
  }

  /** Plays from a row. With `settings`, it goes on from there as another engine would have. */
  play(mode: PlayMode, order: number, pattern: number, row = 0, settings?: Settings) {
    for (const s of this.strips) s.letGo();
    this.seq.start(mode, order, pattern, row);
    if (!settings) return;
    this.seq.bpm = settings.bpm;
    settings.mods.forEach((mods, i) => this.strips[i]?.goOnWith(this.song.instruments[i], mods));
  }

  get settings(): Settings {
    return { bpm: this.seq.bpm, mods: this.strips.map((s) => s.settings) };
  }

  stop() {
    this.seq.stop();
    for (const s of this.strips) s.letGo();
  }

  liveNoteOn(inst: number, key: number, note: number, vel: number) {
    this.fresh(inst)?.engine.noteOn(LIVE_CHANNEL + key, note, vel);
  }

  liveNoteOff(inst: number, key: number) {
    this.strips[inst]?.engine.noteOff(LIVE_CHANNEL + key);
  }

  set onRow(fn: ((p: Position) => void) | null) {
    this.seq.onRow = fn;
  }

  private get still() {
    return this.paused && this.open === 0;
  }

  get peaks(): number[] {
    return this.strips.map((s) => (this.still ? 0 : s.peak));
  }

  /** The keys that the song plays on each instrument, since this was last asked. None if nobody can hear it. */
  takeKeys(): Keys[] {
    return this.strips.map((s, i) => {
      const keys = s.takeKeys();
      return isInstrumentAudible(this.song, i) ? keys : { down: [], struck: [], bent: [] };
    });
  }

  get masterPeak(): [number, number, number] {
    if (this.still) return [0, 0, 0];
    return [this.master.peakL, this.master.peakR, this.master.reduction];
  }

  get voiceCount(): number {
    return this.strips.reduce((a, s) => a + s.engine.activeVoices, 0);
  }

  /** Renders n samples into L and R (overwriting them). */
  render(L: Float32Array, R: Float32Array, n: number) {
    L.fill(0, 0, n);
    R.fill(0, 0, n);
    if (this.still) return;
    this.toDelay.clear(n);
    this.toReverb.clear(n);
    for (const s of this.strips) s.peak *= 0.9;
    this.renderPlayback(L, R, n);
    this.renderEffects(L, R, n);
    if (this.paused || this.open < 1) this.fade(L, R, n);
  }

  /** Towards silence or back from it. */
  private fade(L: Float32Array, R: Float32Array, n: number) {
    const step = (this.paused ? -1 : 1) / (PAUSE_TIME * this.sr);
    for (let i = 0; i < n; i++) {
      this.open = Math.max(0, Math.min(1, this.open + step));
      L[i] *= this.open;
      R[i] *= this.open;
    }
  }

  /** Instruments and tracker, split at the tracker's ticks so notes start on the exact sample. */
  private renderPlayback(L: Float32Array, R: Float32Array, n: number) {
    const { seq } = this;
    const to: Outputs = { L, R, delay: this.toDelay, reverb: this.toReverb };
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
      for (const s of this.strips) s.engine.follow?.(clock);
      this.strips.forEach((s, i) => s.render(this.song.instruments[i], isInstrumentAudible(this.song, i), this.dry, to, pos, k));
      for (const { strip, inst } of this.going) strip.render(inst, false, this.dry, to, pos, k);
      if (this.going.length > 0) this.going = this.going.filter(({ strip }) => !strip.closed);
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
}
