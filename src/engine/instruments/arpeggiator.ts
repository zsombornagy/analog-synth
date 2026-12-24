import type { Patch } from '../../song/params';
import { Rng } from '../dsp/util';
import type { Clock, InstrumentEngine } from './instrument';

/** The channel the arpeggio plays on, clear of tracks and keys. */
const CHANNEL = 5000;

/** Steps in a beat, for each choice of arpRate. */
const STEPS = [1, 2, 3, 4, 6, 8];

const OFF = 0;
const DOWN = 2;
const UP_DOWN = 3;
const RANDOM = 4;

/** Rounding errors in the clock, in steps and in samples. */
const TINY_STEP = 1e-6;
const TINY_SAMPLE = 0.01;

interface Held {
  note: number;
  vel: number;
  /** Came after the last step. */
  fresh: boolean;
}

/**
 * Stands in front of an instrument and plays the notes it is asked to hold one after another, in time with the song.
 * Steps are on the grid of the song's beats. Only the first note of a new chord may come between two steps, so that it
 * sounds at once. When it is off, everything goes straight through.
 */
export class Arpeggiator implements InstrumentEngine {
  private readonly notes = new Map<number, Held>();
  private mode = OFF;
  private steps = 4;
  private octaves = 1;
  private gate = 0.5;
  private readonly rng = new Rng(0xa59);

  private playing = false;
  private beat = 0;
  private perSample = 2 / 48000;
  private lastStep = -1;
  private lastPlace = 0;
  /** A chord has just started between two steps, too close to the next one. */
  private skip = false;

  /** Where it is in the chord, and the channel of the note that sounds. */
  private at = 0;
  private soundingFrom = -1;
  /** Samples until the note that sounds is let go. */
  private left = 0;

  constructor(
    private readonly inner: InstrumentEngine,
    patch: Patch,
  ) {
    this.load(patch);
  }

  private load(patch: Patch) {
    this.mode = patch.arpMode | 0;
    this.steps = STEPS[patch.arpRate | 0] ?? 4;
    this.octaves = patch.arpRange | 0;
    this.gate = patch.arpGate;
  }

  get mods() {
    return this.inner.mods;
  }

  get activeVoices() {
    return this.inner.activeVoices;
  }

  get held() {
    if (this.mode === OFF) return this.inner.held;
    return [...this.notes].map(([ch, { note, vel }]) => ({ ch, note, vel }));
  }

  setPatch(patch: Patch) {
    const was = this.mode;
    const { held } = this;
    this.load(patch);
    // Switched on or off under held notes: they change hands.
    if (was === OFF && this.mode !== OFF) {
      for (const { ch } of held) this.inner.noteOff(ch);
      for (const { ch, note, vel } of held) this.notes.set(ch, { note, vel, fresh: true });
    }
    this.inner.setPatch(patch);
    if (was !== OFF && this.mode === OFF) {
      this.letGo();
      this.notes.clear();
      for (const { ch, note, vel } of held) this.inner.noteOn(ch, note, vel);
    }
  }

  noteOn(ch: number, note: number, vel: number, glide?: number) {
    if (this.mode === OFF) return this.inner.noteOn(ch, note, vel, glide);
    // To the end of the list, which is in the order they came.
    this.notes.delete(ch);
    this.notes.set(ch, { note, vel, fresh: true });
  }

  noteOff(ch: number) {
    if (this.mode === OFF) return this.inner.noteOff(ch);
    // The one that sounds still gets its full length.
    this.notes.delete(ch);
  }

  glideTo(ch: number, note: number, seconds: number, vel: number) {
    if (this.mode === OFF) return this.inner.glideTo(ch, note, seconds, vel);
    const held = this.notes.get(ch);
    if (held) held.note = note;
    else this.noteOn(ch, note, vel);
  }

  setBend(ch: number, semis: number) {
    if (this.mode === OFF) this.inner.setBend(ch, semis);
    else if (ch === this.soundingFrom) this.inner.setBend(CHANNEL, semis);
  }

  setVelocity(ch: number, vel: number) {
    if (this.mode === OFF) return this.inner.setVelocity(ch, vel);
    const held = this.notes.get(ch);
    if (held) held.vel = vel;
    if (ch === this.soundingFrom) this.inner.setVelocity(CHANNEL, vel);
  }

  allOff(hard?: boolean) {
    this.notes.clear();
    this.soundingFrom = -1;
    this.inner.allOff(hard);
  }

  follow({ playing, beat, perSample }: Clock) {
    this.playing = playing;
    this.perSample = perSample;
    // While the song stands still, it counts for itself.
    if (playing) this.beat = beat;
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    if (this.mode === OFF) return this.inner.render(L, R, off, n);
    let pos = 0;
    while (pos < n) {
      this.step();
      const toNext = (Math.floor(this.place + TINY_STEP) + 1 - this.place) * this.stepLength;
      let k = Math.min(n - pos, Math.max(1, Math.ceil(toNext - TINY_SAMPLE)));
      if (this.soundingFrom !== -1) k = Math.min(k, Math.max(1, this.left));
      this.inner.render(L, R, off + pos, k);
      pos += k;
      this.beat += k * this.perSample;
      this.left -= k;
      if (this.left <= 0) this.letGo();
    }
  }

  /** The time, in steps. */
  private get place() {
    return this.beat * this.steps;
  }

  /** In samples. */
  private get stepLength() {
    return 1 / (this.steps * this.perSample);
  }

  /** Plays the next note, if it is time for one. */
  private step() {
    const held = [...this.notes.values()];
    const newChord = held.length > 0 && held.every((h) => h.fresh);
    if (newChord && !this.playing) this.beat = 0;
    const step = Math.floor(this.place + TINY_STEP);
    // Going back means that the song has jumped, or gone on to the next pattern. A little is only a change of tempo.
    const back = this.lastPlace - this.place > 0.5;
    const due = back || step > this.lastStep;
    if (due) this.lastStep = step;
    this.lastPlace = this.place;
    if (newChord) {
      this.at = 0;
      this.skip = this.place - step > 0.5;
      this.next();
    } else if (due) {
      if (held.length === 0) this.letGo();
      else if (!this.skip) this.next();
      this.skip = false;
    }
  }

  private next() {
    const chord = [...this.notes].map(([ch, h]) => ({ ch, ...h })).sort((a, b) => a.note - b.note);
    // The same note on two tracks counts once.
    const once = chord.filter((c, i) => i === 0 || c.note !== chord[i - 1].note);
    const all = Array.from({ length: this.octaves }, (_, o) => once.map((c) => ({ ...c, note: c.note + 12 * o }))).flat();
    const count = all.length;
    const round = this.mode === UP_DOWN ? Math.max(1, 2 * count - 2) : count;
    let i = this.at % round;
    if (this.mode === RANDOM) {
      // Never the same one twice in a row, if there is a choice.
      i = Math.floor(this.rng.next() * (count > 1 ? count - 1 : 1));
      if (count > 1 && i >= this.at % count) i++;
      this.at = i;
    } else {
      this.at = i + 1;
      if (this.mode === DOWN) i = count - 1 - i;
      else if (i >= count) i = round - i;
    }
    const { ch, note, vel } = all[i];
    // At full length the notes touch, so that mono and unison can slide between them.
    const touching = this.gate >= 1;
    if (!touching) this.letGo();
    this.inner.noteOn(CHANNEL, note, vel);
    this.soundingFrom = ch;
    this.left = touching ? Infinity : Math.max(1, Math.round(this.gate * this.stepLength));
    for (const h of this.notes.values()) h.fresh = false;
  }

  private letGo() {
    if (this.soundingFrom === -1) return;
    this.inner.noteOff(CHANNEL);
    this.soundingFrom = -1;
  }
}
