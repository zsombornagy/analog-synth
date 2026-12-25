import type { Moved } from '../song/moved';
import { isAudible, setsTempo, tempoAt } from '../song/song';
import { EMPTY, NOTE_OFF, isKnobCommand, type Cell, type KnobCommand, type Song } from '../song/types';

/** What the sequencer asks of the engine. */
export interface SeqSink {
  noteOn(inst: number, ch: number, note: number, vel: number): void;
  noteOff(inst: number, ch: number): void;
  /** The note that sounds there will be replaced later in this row. */
  noteComing(inst: number, ch: number): void;
  glideTo(inst: number, ch: number, note: number, seconds: number, vel: number): void;
  setBend(inst: number, ch: number, semis: number): void;
  setVelocity(inst: number, ch: number, vel: number): void;
  setMod(inst: number, kind: 'cutoff' | 'reso' | 'mod' | 'pan', value: number): void;
  /** Turns the knob that the instrument has for this command, from 0 to 1. */
  turnKnob(inst: number, command: KnobCommand, at: number): void;
}

const DEFAULT_VELOCITY = 100;

interface Chan {
  inst: number;
  note: number;
  active: boolean;
  vel: number;
  bend: number;
  arp: [number, number] | null;
  slide: number;
  cutAt: number;
  pending: { note: number; inst: number; vel: number; at: number } | null;
  retrig: number;
}

const newChan = (): Chan => ({
  inst: -1,
  note: -1,
  active: false,
  vel: DEFAULT_VELOCITY / 127,
  bend: 0,
  arp: null,
  slide: 0,
  cutAt: -1,
  pending: null,
  retrig: 0,
});

export type PlayMode = 'song' | 'pattern';

export interface Position {
  order: number;
  pattern: number;
  row: number;
}

export class Sequencer {
  playing = false;
  mode: PlayMode = 'song';
  order = 0;
  pattern = 0;
  row = 0;
  tick = 0;
  bpm = 120;
  /** Samples until the next tick. */
  counter = 0;
  /** Beats from the start of the pattern to the last tick. */
  private tickBeat = 0;
  /** Another number each time it jumps, or begins a pattern. */
  part = 0;
  private jumped = false;
  /** Stop at the end of the song instead of starting it again. */
  once = false;
  /** Seconds of silence at the end before it stops, for the last notes to ring out. */
  ringOut = 0;
  private resting = 0;
  /** Called when it has stopped by itself. */
  onEnd: (() => void) | null = null;
  private over = false;
  /** The next row is the first one once more, of the song or of a looped pattern. */
  private again = false;
  private chans: Chan[] = [];
  onRow: ((p: Position) => void) | null = null;

  constructor(
    private sr: number,
    public song: Song,
    private sink: SeqSink,
  ) {
    this.bpm = song.bpm;
  }

  get samplesPerTick() {
    const s = this.song;
    return (this.sr * 60) / (this.bpm * s.lpb * s.tpr);
  }

  /** Beats since the start of the pattern. */
  get beat() {
    const { lpb, tpr } = this.song;
    return this.tickBeat + (1 - this.counter / this.samplesPerTick) / (lpb * tpr);
  }

  /** `moved` says where the slots and the instruments are now, if they have moved. Playing goes on in the same ones. */
  setSong(song: Song, { slots, instruments }: Moved = {}) {
    const tempoChanged = song.bpm !== this.song.bpm;
    this.order = slots?.[this.order] ?? this.order;
    if (instruments) {
      const now = (inst: number) => (inst < 0 ? inst : (instruments[inst] ?? -1));
      for (const c of this.chans) {
        c.inst = now(c.inst);
        if (c.inst < 0) c.active = false;
        if (c.pending) c.pending.inst = now(c.pending.inst);
      }
    }
    this.song = song;
    if (tempoChanged) this.bpm = song.bpm;
    this.clampPosition();
  }

  private clampPosition() {
    const s = this.song;
    if (this.mode === 'song') {
      if (s.order.length === 0) {
        this.order = 0;
        this.pattern = 0;
      } else {
        this.order = Math.min(this.order, s.order.length - 1);
        this.pattern = s.order[this.order];
      }
    }
    this.pattern = Math.min(Math.max(0, this.pattern), s.patterns.length - 1);
    const rows = s.patterns[this.pattern]?.rows ?? 64;
    if (this.row >= rows) {
      this.row = 0;
      this.jumped = true;
    }
  }

  /** Starts playing, or jumps there if it was playing already: what was held is let go first. */
  start(mode: PlayMode, order: number, pattern: number, row = 0) {
    this.stop();
    this.over = this.again = false;
    this.mode = mode;
    this.order = order;
    this.pattern = mode === 'song' ? (this.song.order[order] ?? pattern) : pattern;
    this.row = row;
    this.tick = 0;
    this.counter = 0;
    this.clampPosition();
    this.bpm = mode === 'song' ? tempoAt(this.song, this) : this.song.bpm;
    this.jumped = true;
    this.playing = true;
  }

  stop() {
    this.playing = false;
    for (let t = 0; t < this.chans.length; t++) {
      const c = this.chans[t];
      if (c.active) this.sink.noteOff(c.inst, t);
    }
    this.chans = [];
  }

  private chan(t: number): Chan {
    while (this.chans.length <= t) this.chans.push(newChan());
    return this.chans[t];
  }

  /** Processes one tick: the row on tick 0, effects on the others. */
  doTick() {
    if (!this.playing) return;
    if (this.over && this.once) return this.finish();
    this.over = false;
    // Starting over means at the tempo of the song, also if it got slower at the end.
    if (this.again) this.bpm = this.song.bpm;
    this.again = false;
    if (this.jumped) this.part++;
    this.jumped = false;
    this.tickBeat = (this.row + this.tick / this.song.tpr) / this.song.lpb;
    if (this.tick === 0) this.processRow();
    else this.processTick();
    this.tick++;
    if (this.tick >= this.song.tpr) {
      this.tick = 0;
      this.nextRow();
    }
  }

  /** After the last row: lets go of everything, and stops once it has rung out. */
  private finish() {
    if (this.resting === 0) this.chans.forEach((c, t) => this.release(t, c));
    this.resting += this.samplesPerTick / this.sr;
    // The beat goes on, for an arpeggio that someone plays live.
    this.tickBeat += 1 / (this.song.lpb * this.song.tpr);
    if (this.resting <= this.ringOut) return;
    this.stop();
    this.onEnd?.();
  }

  private nextRow() {
    const s = this.song;
    this.row++;
    const rows = s.patterns[this.pattern]?.rows ?? 64;
    if (this.row >= rows) {
      this.row = 0;
      this.jumped = true;
      this.again = this.mode === 'pattern';
      if (this.mode === 'song' && s.order.length > 0) {
        this.over = this.again = this.order === s.order.length - 1;
        this.resting = 0;
        this.order = (this.order + 1) % s.order.length;
        this.pattern = s.order[this.order];
      }
    }
    this.clampPosition();
  }

  private trigger(t: number, c: Chan, note: number, inst: number, vel: number, glideTicks = 0) {
    if (inst < 0 || inst >= this.song.instruments.length) return;
    if (c.active && c.inst !== inst) this.sink.noteOff(c.inst, t);
    if (glideTicks > 0 && c.active && c.inst === inst) {
      this.sink.glideTo(inst, t, note, (glideTicks * this.samplesPerTick) / this.sr, vel);
    } else {
      this.sink.noteOn(inst, t, note, vel);
    }
    c.inst = inst;
    c.note = note;
    c.vel = vel;
    c.active = true;
    c.bend = 0;
    c.slide = 0;
  }

  private release(t: number, c: Chan) {
    if (c.active) this.sink.noteOff(c.inst, t);
    c.active = false;
  }

  private processRow() {
    const s = this.song;
    const pat = s.patterns[this.pattern];
    if (!pat) return;
    const cells = pat.cells[this.row];
    if (this.onRow) this.onRow({ order: this.order, pattern: this.pattern, row: this.row });
    if (!cells) return;
    for (let t = 0; t < s.tracks.length; t++) {
      const cell: Cell | undefined = cells[t];
      const c = this.chan(t);
      // An arpeggio lasts one row; put the pitch back.
      if (c.arp) {
        c.arp = null;
        if (c.active) this.sink.setBend(c.inst, t, c.bend);
      }
      c.cutAt = -1;
      c.retrig = 0;
      c.pending = null;
      if (!isAudible(s, t)) {
        this.release(t, c);
        continue;
      }
      if (!cell) continue;
      const inst = cell.inst !== EMPTY ? cell.inst : c.inst;
      const vel = cell.vol !== EMPTY ? cell.vol / 127 : DEFAULT_VELOCITY / 127;
      const fx = cell.fx;
      const pv = cell.param;

      // Instrument-wide effects first, so a note on the same row hears them.
      if (inst >= 0) {
        if (fx === 'C') this.sink.setMod(inst, 'cutoff', ((pv - 128) / 128) * 4);
        else if (fx === 'Q') this.sink.setMod(inst, 'reso', pv / 255);
        else if (fx === 'M') this.sink.setMod(inst, 'mod', pv / 255);
        else if (fx === 'P') this.sink.setMod(inst, 'pan', pv / 127.5 - 1);
        else if (isKnobCommand(fx)) this.sink.turnKnob(inst, fx, pv / 255);
      }
      if (setsTempo(cell)) this.bpm = pv;

      if (cell.note === NOTE_OFF) {
        this.release(t, c);
      } else if (cell.note >= 0) {
        if (fx === 'D' && pv > 0 && pv < s.tpr) {
          c.pending = { note: cell.note, inst, vel, at: pv };
          if (c.active && s.instruments[inst]) this.sink.noteComing(c.inst, t);
        } else {
          this.trigger(t, c, cell.note, inst, vel, fx === 'G' ? Math.max(1, pv) : 0);
        }
      } else if (cell.vol !== EMPTY && c.active) {
        c.vel = vel;
        this.sink.setVelocity(c.inst, t, vel);
      }

      if (fx === '0' && pv > 0 && c.active) c.arp = [pv >> 4, pv & 15];
      else if (fx === '1') c.slide = pv / 16;
      else if (fx === '2') c.slide = -pv / 16;
      else if (fx === 'K') {
        if (pv === 0) this.release(t, c);
        else c.cutAt = pv;
      } else if (fx === 'R' && pv > 0) c.retrig = pv;
    }
  }

  private processTick() {
    const tick = this.tick;
    for (let t = 0; t < this.chans.length; t++) {
      const c = this.chans[t];
      if (c.pending && c.pending.at === tick) {
        const p = c.pending;
        c.pending = null;
        this.trigger(t, c, p.note, p.inst, p.vel);
      }
      if (!c.active) continue;
      if (c.slide !== 0) {
        c.bend += c.slide;
        this.sink.setBend(c.inst, t, c.bend);
      }
      if (c.arp) {
        const step = tick % 3;
        const off = step === 0 ? 0 : step === 1 ? c.arp[0] : c.arp[1];
        this.sink.setBend(c.inst, t, c.bend + off);
      }
      if (c.retrig > 0 && tick % c.retrig === 0) {
        this.sink.noteOn(c.inst, t, c.note, c.vel);
      }
      if (c.cutAt === tick) this.release(t, c);
    }
  }
}
