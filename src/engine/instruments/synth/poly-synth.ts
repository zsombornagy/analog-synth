import type { Patch } from '../../../song/params';
import { Lfo } from '../../dsp/envelope';
import { Rng, clamp } from '../../dsp/util';
import { Chorus } from '../../fx/chorus';
import { Ring } from '../../fx/ring';
import { isLive, type InstrumentEngine, type Mods } from '../instrument';
import type { Voice } from './voice';
import { CHARACTER, POLY, UNISON, playsOneNote, readPatch, sharesVoices, type VoiceParams } from './voice-params';
import { VoicePool } from './voice-pool';

/** Control values (pitch, cutoff, LFO) are updated every CTRL samples. */
const CTRL = 16;

/** Held down by someone who plays along. */
const byHand = (v: Voice) => v.gated && isLive(v.channel);

/**
 * The polyphonic instrument: hands notes to voices and adds the ring modulator and chorus. There are three ways to play:
 * - Poly: every note gets voices of its own.
 * - Shared: one crowd of voices is divided over the notes that are held.
 * - One note at a time: the same voices always play the newest one.
 */
export class PolySynth implements InstrumentEngine {
  private readonly voices: VoicePool;
  private P: VoiceParams;
  private readonly lfo: Lfo;
  private readonly chorus: Chorus;
  private readonly ring: Ring;
  /** Counts the notes, so the oldest can be found. */
  private stamp = 0;
  /** The last note before the song stopped. */
  private lastOfSong = 0;
  /** Held notes when only one plays at a time, most recent last. */
  private queue: { ch: number; note: number; vel: number }[] = [];
  /** Samples played so far, and the last note of a shared crowd. */
  private time = 0;
  private last: { time: number; voice?: Voice } = { time: -1 };
  private cents: number[] | null = null;
  mods: Mods = { cutoff: 0, reso: 0, mod: 0 };
  onStrike: InstrumentEngine['onStrike'] = null;

  constructor(
    private sr: number,
    patch: Patch,
    seed = 1,
  ) {
    const rng = new Rng(0x51f15e);
    this.voices = new VoicePool(seed, sr);
    this.lfo = new Lfo(() => rng.next());
    this.chorus = new Chorus(sr);
    this.ring = new Ring(sr);
    this.P = readPatch(patch);
    this.setPatch(patch);
  }

  setPatch(patch: Patch) {
    const { P: before, oneNote } = this;
    const P = (this.P = readPatch(patch));
    if (P.mode !== before.mode || this.oneNote !== oneNote) this.allOff(true);
    // A smaller stack lets go of the voices it no longer uses.
    else if (this.sharing) this.makeRoom(this.voices.channels, this.voices.channels.length);
    else if (oneNote) for (const v of this.voices.all.slice(this.stackSize)) if (v.gated) v.release();
    for (const v of this.voices.all) if (v.active) v.configureEnvelopes(P);
    this.chorus.setMode(P.chorus.mode);
    this.ring.set(P.ring.speed, P.ring.sweep, P.ring.attack, P.ring.decay);
  }

  tune(cents: number[] | null) {
    this.cents = cents;
  }

  /** A crowd of voices that is divided over all the notes held. */
  private get sharing() {
    return sharesVoices(this.P);
  }

  /** Mono, or a unison that plays one note at a time. */
  private get oneNote() {
    return playsOneNote(this.P);
  }

  /** How many voices one note uses, or a shared crowd has. */
  private get stackSize() {
    const { mode, stack } = this.P;
    return mode === UNISON ? Math.max(4, stack * 2) : stack;
  }

  noteOn(ch: number, note: number, vel: number, glide?: number) {
    this.onStrike?.(ch, note);
    // One ring modulator for the whole instrument. It sweeps when a note comes while no other is held.
    // In poly, a new note on the same track ends the one before it, so that one does not count.
    if (!this.voices.held.some((v) => this.P.mode !== POLY || v.channel !== ch)) this.ring.start();
    if (this.sharing) this.playShared(ch, note, vel, glide ?? this.P.glide);
    else if (this.oneNote) this.playOne(ch, note, vel, glide ?? this.P.glide);
    else this.playPoly(ch, note, vel, glide ?? 0);
  }

  private playPoly(ch: number, note: number, vel: number, glide: number) {
    this.voices.release(ch);
    const stack = this.voices.take(this.stackSize);
    this.spreadOut(stack);
    const stamp = ++this.stamp;
    for (const v of stack) v.start(ch, note, vel, this.P, glide, stamp);
  }

  /** The last note wins, and slides from the one before while keys are held. */
  private playOne(ch: number, note: number, vel: number, glide: number) {
    this.queue = [...this.queue.filter((e) => e.ch !== ch), { ch, note, vel }];
    const group = this.voices.all.slice(0, this.stackSize);
    const legato = group.some((v) => v.gated);
    this.spreadOut(group);
    const stamp = ++this.stamp;
    for (const v of group) v.start(ch, note, vel, this.P, glide, stamp, !legato);
  }

  /** The other notes make room, and a melody on one channel slides on with its whole part. */
  private playShared(ch: number, note: number, vel: number, glide: number) {
    const { P, voices } = this;
    const others = voices.channels.filter((c) => c !== ch);
    const part = this.makeRoom([...others, ch], others.length + 1);
    const own = this.crowdOf(ch);
    // It slides from the note before, but the notes of a chord that start together do not slide from each other.
    const before = own[0] ?? (this.time !== this.last.time ? this.last.voice : undefined);
    const from = glide > 0 && before?.active ? before.pitch : note;
    const stamp = ++this.stamp;
    for (const v of own) v.start(ch, note, vel, P, glide, stamp, false);
    const added = voices.take(part - own.length);
    for (const v of added) v.start(ch, note, vel, P, glide, stamp, true, from);
    const crowd = [...own, ...added];
    this.spreadOut(crowd);
    for (const v of added) v.settle();
    this.last = { time: this.time, voice: crowd[0] };
  }

  /** The voices that hold the note of a channel, from flat to sharp. */
  private crowdOf(ch: number) {
    return this.voices.heldBy(ch).sort((a, b) => a.offsetTo - b.offsetTo);
  }

  /** Divides the crowd over so many notes: these channels let go of what is more than their part. Returns how much that is. */
  private makeRoom(channels: number[], notes: number): number {
    const part = Math.max(1, Math.floor(this.stackSize / Math.max(1, notes)));
    for (const ch of channels) {
      const crowd = this.crowdOf(ch);
      if (crowd.length <= part) continue;
      const stay = Array.from({ length: part }, (_, i) => crowd[part > 1 ? Math.round((i * (crowd.length - 1)) / (part - 1)) : crowd.length >> 1]);
      for (const v of crowd) if (!stay.includes(v)) v.release();
      this.spreadOut(stay);
    }
    return part;
  }

  /** Gives each voice of a stack its place, from flat and left to sharp and right. */
  private spreadOut(stack: Voice[]) {
    const { P } = this;
    const spread = P.spread * CHARACTER[P.model].spread;
    stack.forEach((v, i) => {
      if (stack.length > 1) {
        const t = (i / (stack.length - 1)) * 2 - 1;
        v.offsetTo = t * spread * 0.22;
        v.panTo = clamp(t * spread, -1, 1);
      } else {
        v.offsetTo = 0;
        // Each voice of a poly has a place of its own. A single voice stands in the middle.
        v.panTo = P.mode === POLY ? clamp(v.quirk.place * spread * 0.45, -1, 1) : 0;
      }
    });
  }

  noteOff(ch: number) {
    if (!this.oneNote) return this.voices.release(ch);
    const wasTop = this.queue.at(-1)?.ch === ch;
    this.queue = this.queue.filter((e) => e.ch !== ch);
    const top = this.queue.at(-1);
    for (const v of this.voices.all.slice(0, this.stackSize)) {
      if (!top) v.release();
      // Back to the key that is still down.
      else if (wasTop) Object.assign(v, { channel: top.ch, target: top.note, glideTime: this.P.glide });
    }
  }

  /** Glide the channel's sounding note to a new one, without retriggering. */
  glideTo(ch: number, note: number, seconds: number, vel: number) {
    const sounding = this.voices.heldBy(ch);
    if (sounding.length === 0) return this.noteOn(ch, note, vel, seconds);
    const queued = this.queue.find((e) => e.ch === ch);
    if (queued) queued.note = note;
    for (const v of sounding) Object.assign(v, { target: note, glideTime: Math.max(seconds, 0.001), bend: 0 });
  }

  setBend(ch: number, semis: number) {
    for (const v of this.voices.heldBy(ch)) v.bend = semis;
  }

  setVelocity(ch: number, vel: number) {
    for (const v of this.voices.heldBy(ch)) v.velocity = vel;
  }

  allOff(hard = false) {
    this.queue = [];
    for (const v of this.voices.all) {
      v.release();
      if (hard) v.stop();
    }
  }

  songOver() {
    this.lastOfSong = this.stamp;
  }

  get ringing() {
    return this.voices.all.some((v) => v.active && v.stamp <= this.lastOfSong && !byHand(v));
  }

  cut() {
    this.queue = this.queue.filter((e) => isLive(e.ch));
    for (const v of this.voices.all) if (!byHand(v)) v.stop();
    this.chorus.clear();
  }

  get held() {
    if (this.oneNote) return this.queue.map((e) => ({ ...e, bend: this.voices.heldBy(e.ch)[0]?.bend ?? 0 }));
    const oldestFirst = this.voices.held.sort((a, b) => a.stamp - b.stamp);
    return [...new Map(oldestFirst.map((v) => [v.channel, { ch: v.channel, note: v.target, vel: v.velocity, bend: v.bend }])).values()];
  }

  /** When only one note plays at a time, the others that are held wait in silence. */
  get sounding() {
    return this.oneNote ? this.held.slice(-1) : this.held;
  }

  noteAt(ch: number) {
    const top = this.queue.at(-1);
    if (this.oneNote) return top?.ch === ch ? top.note : undefined;
    return this.voices.all.find((v) => v.gated && v.channel === ch)?.target;
  }

  get activeVoices() {
    return this.voices.all.reduce((a, v) => a + (v.active ? 1 : 0), 0);
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    const { P, sr, mods, cents } = this;
    let any = false;
    this.time += n;
    for (let pos = 0; pos < n; pos += CTRL) {
      const m = Math.min(CTRL, n - pos);
      const lfo = this.lfo.tick(P.lfo.rate, P.lfo.shape, m, sr);
      for (const v of this.voices.all) {
        if (!v.active) continue;
        any = true;
        v.render(L, R, off + pos, m, P, lfo, mods, cents);
      }
    }
    this.ring.process(L, R, off, n, P.ring.mix);
    if (P.chorus.mode > 0 && (any || this.chorus.tail > 0)) this.chorus.process(L, R, off, n, P.chorus.mix, any);
  }
}
