import type { Patch } from '../../song/params';
import { Rng } from '../dsp/util';
import { SAME_TIME, takeNotes, type Clock, type InstrumentEngine } from './instrument';

/** The channel the arpeggio plays on, clear of tracks and keys. */
const CHANNEL = 5000;

/** Steps in a beat, for each choice of arpRate. */
const STEPS = [1, 2, 3, 4, 6, 8];

const OFF = 0;
const DOWN = 2;
const UP_DOWN = 3;
const RANDOM = 4;

interface Held {
  note: number;
  vel: number;
  /** Semitones. */
  bend: number;
  /** Came after the last step. */
  fresh: boolean;
  /** Its track plays another note in a moment, so it is no longer part of the chord. */
  leaving: boolean;
}

const newlyHeld = (note: number, vel: number): Held => ({ note, vel, bend: 0, fresh: true, leaving: false });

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
  private part = -1;
  private beat = 0;
  private perSample = 2 / 48000;
  private lastStep = -1;
  /** A chord has just started between two steps, too close to the next one. */
  private skip = false;

  /** Where it is in the chord. */
  private at = 0;
  /** The note picked last at random, or -1 at the start of a chord. */
  private last = -1;
  /** The channel of the note that sounds. */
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
    const steps = STEPS[patch.arpRate | 0] ?? 4;
    if (steps !== this.steps) {
      this.steps = steps;
      // The steps counted so far were of another length.
      this.startCounting();
    }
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
    return [...this.notes].map(([ch, { note, vel, bend }]) => ({ ch, note, vel, bend }));
  }

  get sounding() {
    return this.inner.sounding ?? this.inner.held;
  }

  noteAt(ch: number) {
    return this.mode === OFF ? this.inner.noteAt?.(ch) : undefined;
  }

  get onStrike() {
    return this.inner.onStrike;
  }

  set onStrike(fn) {
    this.inner.onStrike = fn;
  }

  setPatch(patch: Patch) {
    const was = this.mode;
    const { held } = this;
    this.load(patch);
    // Switched on or off under held notes: they change hands.
    if (was === OFF && this.mode !== OFF) {
      for (const { ch } of held) this.inner.noteOff(ch);
      for (const { ch, note, vel, bend } of held) this.notes.set(ch, { ...newlyHeld(note, vel), bend });
    }
    this.inner.setPatch(patch);
    if (was !== OFF && this.mode === OFF) {
      this.letGo();
      this.notes.clear();
      takeNotes(this.inner, held);
    }
  }

  tune(cents: number[] | null) {
    this.inner.tune?.(cents);
  }

  noteOn(ch: number, note: number, vel: number, glide?: number) {
    if (this.mode === OFF) return this.inner.noteOn(ch, note, vel, glide);
    // To the end of the list, which is in the order they came.
    this.notes.delete(ch);
    this.notes.set(ch, newlyHeld(note, vel));
  }

  noteComing(ch: number) {
    const held = this.notes.get(ch);
    if (held) held.leaving = true;
  }

  noteOff(ch: number) {
    if (this.mode === OFF) return this.inner.noteOff(ch);
    // The one that sounds still gets its full length.
    this.notes.delete(ch);
  }

  glideTo(ch: number, note: number, seconds: number, vel: number) {
    if (this.mode === OFF) return this.inner.glideTo(ch, note, seconds, vel);
    const held = this.notes.get(ch);
    if (held) Object.assign(held, { note, bend: 0 });
    else this.noteOn(ch, note, vel);
  }

  setBend(ch: number, semis: number) {
    if (this.mode === OFF) return this.inner.setBend(ch, semis);
    const held = this.notes.get(ch);
    if (held) held.bend = semis;
    if (ch === this.soundingFrom) this.inner.setBend(CHANNEL, semis);
  }

  setVelocity(ch: number, vel: number) {
    if (this.mode === OFF) return this.inner.setVelocity(ch, vel);
    const held = this.notes.get(ch);
    if (held) held.vel = vel;
    if (ch === this.soundingFrom) this.inner.setVelocity(CHANNEL, vel);
  }

  songOver() {
    this.inner.songOver();
  }

  get ringing() {
    return this.inner.ringing;
  }

  cut() {
    this.inner.cut();
  }

  allOff(hard?: boolean) {
    this.notes.clear();
    this.soundingFrom = -1;
    this.inner.allOff(hard);
  }

  follow({ playing, part, beat, perSample }: Clock) {
    this.playing = playing;
    this.perSample = perSample;
    // While the song stands still, it counts for itself.
    if (!playing) return;
    this.beat = beat;
    if (part !== this.part) this.startCounting();
    this.part = part;
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    if (this.mode === OFF) return this.inner.render(L, R, off, n);
    let pos = 0;
    while (pos < n) {
      this.step();
      const toNext = (this.stepNow + 1 - this.place) * this.stepLength;
      let k = Math.min(n - pos, Math.max(1, Math.ceil(toNext - SAME_TIME)));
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

  /** The step it is in. */
  private get stepNow() {
    return Math.floor(this.place + SAME_TIME / this.stepLength);
  }

  /** After a jump: the next step is the one that begins now, or else the first to come. */
  private startCounting() {
    this.lastStep = Math.ceil(this.place - SAME_TIME / this.stepLength) - 1;
  }

  /** Plays the next note, if it is time for one. */
  private step() {
    // Many times a second, so without making lists.
    let playable = false;
    let allFresh = true;
    for (const h of this.notes.values()) {
      if (h.leaving) continue;
      playable = true;
      if (!h.fresh) allFresh = false;
    }
    const newChord = playable && allFresh;
    if (newChord && !this.playing) {
      this.beat = 0;
      this.startCounting();
    }
    const step = this.stepNow;
    // The beat may also go back a little when the tempo changes. Those steps have been played.
    const due = step > this.lastStep;
    if (due) this.lastStep = step;
    if (newChord) {
      this.at = 0;
      this.last = -1;
      this.skip = this.place - step > 0.5;
      this.next();
    } else if (due) {
      if (this.notes.size === 0) this.letGo();
      else if (playable && !this.skip) this.next();
      this.skip = false;
    }
  }

  private next() {
    const chord = [...this.notes].map(([ch, h]) => ({ ch, ...h })).filter((h) => !h.leaving).sort((a, b) => a.note - b.note);
    // The same note on two tracks counts once.
    const once = chord.filter((c, i) => i === 0 || c.note !== chord[i - 1].note);
    const all = Array.from({ length: this.octaves }, (_, o) => once.map((c) => ({ ...c, note: c.note + 12 * o }))).flat();
    const { ch, note, vel, bend } = all[this.mode === RANDOM ? this.pickAny(all.length) : this.pickNext(all.length)];
    // At full length the notes touch, so that mono and unison can slide between them.
    const touching = this.gate >= 1;
    if (!touching) this.letGo();
    this.inner.noteOn(CHANNEL, note, vel);
    if (bend !== 0) this.inner.setBend(CHANNEL, bend);
    this.soundingFrom = ch;
    this.left = touching ? Infinity : Math.max(1, Math.round(this.gate * this.stepLength));
    for (const h of this.notes.values()) h.fresh = false;
  }

  /** Goes on through `count` notes, from low to high, in the order that is set. */
  private pickNext(count: number): number {
    const round = this.mode === UP_DOWN ? Math.max(1, 2 * count - 2) : count;
    const i = this.at % round;
    this.at = i + 1;
    if (this.mode === DOWN) return count - 1 - i;
    return i < count ? i : round - i;
  }

  /** Any of `count` notes, but never the same one twice in a row, if there is a choice. */
  private pickAny(count: number): number {
    const last = count > 1 && this.last !== -1 ? this.last % count : -1;
    let i = Math.floor(this.rng.next() * (last === -1 ? count : count - 1));
    if (last !== -1 && i >= last) i++;
    this.last = i;
    return i;
  }

  private letGo() {
    if (this.soundingFrom === -1) return;
    this.inner.noteOff(CHANNEL);
    this.soundingFrom = -1;
  }
}
