import type { Patch } from '../../../song/params';
import { Lfo } from '../../dsp/envelope';
import { Rng, clamp } from '../../dsp/util';
import { Chorus } from '../../fx/chorus';
import { Ring } from '../../fx/ring';
import type { InstrumentEngine, Mods } from '../instrument';
import { Voice } from './voice';
import { CHARACTER, POLY, UNISON, VoiceParams } from './voice-params';

/** Control values (pitch, cutoff, LFO) are updated every CTRL samples. */
const CTRL = 16;
const VOICES = 16;

/** The polyphonic instrument: hands notes to voices, steals them when it runs out, and adds the chorus. */
export class PolySynth implements InstrumentEngine {
  private readonly voices: Voice[] = [];
  private readonly P = new VoiceParams();
  private readonly lfo: Lfo;
  private readonly chorus: Chorus;
  private readonly ring: Ring;
  private readonly rng = new Rng(0x51f15e);
  private stamp = 0;
  /** Held notes when only one plays at a time, most recent last. */
  private monoStack: { ch: number; note: number; vel: number }[] = [];
  /** Samples played so far, and the last note of a shared crowd. */
  private time = 0;
  private last: { time: number; voice?: Voice } = { time: -1 };
  mods: Mods = { cutoff: 0, reso: 0, mod: 0 };

  constructor(
    private sr: number,
    patch: Patch,
    seed = 1,
  ) {
    for (let i = 0; i < VOICES; i++) this.voices.push(new Voice(seed * 7919 + i * 104729 + 1, sr));
    this.lfo = new Lfo(() => this.rng.next());
    this.chorus = new Chorus(sr);
    this.ring = new Ring(sr);
    this.setPatch(patch);
  }

  setPatch(patch: Patch) {
    const P = this.P;
    const { mode, oneNote } = this;
    P.load(patch);
    if (this.mode !== mode || this.oneNote !== oneNote) this.allOff(true);
    // A smaller stack lets go of the voices it no longer uses.
    else if (this.sharing) for (const ch of this.channels()) this.trim(ch, this.part(this.channels().length));
    else if (oneNote) for (const v of this.voices.slice(this.stackSize())) if (v.gated) v.release();
    for (const v of this.voices) if (v.active) v.configureEnvelopes(P);
    this.chorus.setMode(P.chorus);
    this.ring.set(P.ringSpeed, P.ringEnv, P.ringA, P.ringD);
  }

  private get mode() {
    return this.P.mode;
  }

  /** A crowd of voices that is divided over all the notes held. */
  private get sharing() {
    return this.P.mode === UNISON && !!CHARACTER[this.P.model].sharesUnison;
  }

  /** Mono, or a unison that plays one note at a time. */
  private get oneNote() {
    return this.P.mode !== POLY && !this.sharing;
  }

  /** The channels that hold a note. */
  private channels() {
    return [...new Set(this.voices.filter((v) => v.gated).map((v) => v.channel))];
  }

  /** How many voices each note gets when the crowd is divided over so many. */
  private part(notes: number) {
    return Math.max(1, Math.floor(this.stackSize() / Math.max(1, notes)));
  }

  /** The voices that hold the note of a channel, from flat to sharp. */
  private crowdOf(ch: number) {
    return this.voices.filter((v) => v.gated && v.channel === ch).sort((a, b) => a.offsetTo - b.offsetTo);
  }

  /** Lets go of the voices of a note that are more than its part. The others spread out again. */
  private trim(ch: number, part: number) {
    const crowd = this.crowdOf(ch);
    if (crowd.length <= part) return;
    const stay = Array.from({ length: part }, (_, i) => crowd[part > 1 ? Math.round((i * (crowd.length - 1)) / (part - 1)) : crowd.length >> 1]);
    for (const v of crowd) if (!stay.includes(v)) v.release();
    stay.forEach((v, i) => this.layout(v, i, part));
  }

  /** A note for a crowd that is shared: the others make room, and a melody on one channel slides on with its whole part. */
  private shareNote(ch: number, note: number, vel: number, glide: number) {
    const P = this.P;
    const others = this.channels().filter((c) => c !== ch);
    const part = this.part(others.length + 1);
    for (const c of [...others, ch]) this.trim(c, part);
    const own = this.crowdOf(ch);
    // It slides from the note before, but the notes of a chord that start together do not slide from each other.
    const before = own[0] ?? (this.time !== this.last.time ? this.last.voice : undefined);
    const from = glide > 0 && before?.active ? before.pitch : note;
    const stamp = ++this.stamp;
    for (const v of own) v.start(ch, note, vel, P, glide, stamp, false);
    const added = this.allocate(part - own.length);
    for (const v of added) v.start(ch, note, vel, P, glide, stamp, true, from);
    const all = [...own, ...added];
    all.forEach((v, i) => this.layout(v, i, part));
    for (const v of added) v.settle();
    this.last = { time: this.time, voice: all[0] };
  }

  /** How many voices one note uses, and their spread. */
  private stackSize() {
    const P = this.P;
    if (P.mode === UNISON) return Math.min(VOICES, Math.max(4, P.stack * 2));
    return P.stack;
  }

  private layout(v: Voice, i: number, count: number) {
    const P = this.P;
    const sp = P.spread * CHARACTER[P.model].spread;
    if (count > 1) {
      const t = (i / (count - 1)) * 2 - 1;
      v.offsetTo = t * sp * 0.22;
      v.panTo = clamp(t * sp, -1, 1);
    } else {
      v.offsetTo = 0;
      // Each voice of a poly has a place of its own. A single voice stands in the middle.
      v.panTo = P.mode === POLY ? clamp(v.quirk.place * sp * 0.45, -1, 1) : 0;
    }
  }

  private allocate(count: number): Voice[] {
    const out: Voice[] = [];
    const taken = new Set<Voice>();
    for (let k = 0; k < count; k++) {
      let best: Voice | null = null;
      let bestScore = Infinity;
      for (const v of this.voices) {
        if (taken.has(v)) continue;
        // Prefer idle voices, then quiet releasing ones, then the oldest.
        const score = !v.active ? -1e9 + v.stamp : v.releasing ? -1e6 + v.level * 1e5 : v.stamp;
        if (score < bestScore) {
          bestScore = score;
          best = v;
        }
      }
      if (!best) break;
      taken.add(best);
      out.push(best);
    }
    return out;
  }

  noteOn(ch: number, note: number, vel: number, glide = -1) {
    const P = this.P;
    // One ring modulator for the whole instrument. It sweeps when a note comes while no other is held.
    // In poly, a new note on the same track ends the one before it, so that one does not count.
    if (!this.voices.some((v) => v.gated && !(P.mode === POLY && v.channel === ch))) this.ring.start();
    if (!this.oneNote) {
      if (this.sharing) return this.shareNote(ch, note, vel, glide >= 0 ? glide : P.glide);
      this.releaseChannel(ch);
      const count = this.stackSize();
      const vs = this.allocate(count);
      const stamp = ++this.stamp;
      vs.forEach((v, i) => {
        this.layout(v, i, count);
        v.start(ch, note, vel, P, glide >= 0 ? glide : 0, stamp);
      });
      return;
    }
    // Mono / unison: one group of voices, last note wins, legato while keys are held.
    this.monoStack = this.monoStack.filter((e) => e.ch !== ch);
    this.monoStack.push({ ch, note, vel });
    const count = this.stackSize();
    const group = this.voices.slice(0, count);
    const legato = group.some((v) => v.gated);
    const g = glide >= 0 ? glide : P.glide;
    const stamp = ++this.stamp;
    group.forEach((v, i) => {
      this.layout(v, i, count);
      v.start(ch, note, vel, P, g, stamp, !legato);
    });
  }

  private releaseChannel(ch: number) {
    for (const v of this.voices) if (v.channel === ch && v.gated) v.release();
  }

  noteOff(ch: number) {
    const P = this.P;
    if (!this.oneNote) {
      this.releaseChannel(ch);
      return;
    }
    const wasTop = this.monoStack.length > 0 && this.monoStack[this.monoStack.length - 1].ch === ch;
    this.monoStack = this.monoStack.filter((e) => e.ch !== ch);
    const group = this.voices.slice(0, this.stackSize());
    if (this.monoStack.length === 0) {
      for (const v of group) v.release();
    } else if (wasTop) {
      const top = this.monoStack[this.monoStack.length - 1];
      for (const v of group) {
        v.channel = top.ch;
        v.target = top.note;
        v.glideTime = P.glide;
      }
    }
  }

  /** Glide the channel's sounding note to a new one, without retriggering. */
  glideTo(ch: number, note: number, seconds: number, vel: number) {
    const vs = this.voices.filter((v) => v.channel === ch && v.gated);
    if (vs.length === 0) {
      this.noteOn(ch, note, vel, seconds);
      return;
    }
    const held = this.monoStack.find((e) => e.ch === ch);
    if (held) held.note = note;
    for (const v of vs) {
      v.target = note;
      v.glideTime = Math.max(seconds, 0.001);
      v.bend = 0;
    }
  }

  // A released note keeps its channel while it fades, but these are for the one after it.

  setBend(ch: number, semis: number) {
    for (const v of this.voices) if (v.channel === ch && v.gated) v.bend = semis;
  }

  setVelocity(ch: number, vel: number) {
    for (const v of this.voices) if (v.channel === ch && v.gated) v.velocity = vel;
  }

  allOff(hard = false) {
    this.monoStack = [];
    for (const v of this.voices) {
      v.release();
      if (hard) v.stop();
    }
  }

  get held() {
    if (this.oneNote) return [...this.monoStack];
    const notes = new Map<number, { ch: number; note: number; vel: number }>();
    const gated = this.voices.filter((v) => v.gated).sort((a, b) => a.stamp - b.stamp);
    for (const v of gated) notes.set(v.channel, { ch: v.channel, note: v.target, vel: v.velocity });
    return [...notes.values()];
  }

  get activeVoices() {
    return this.voices.reduce((a, v) => a + (v.active ? 1 : 0), 0);
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    const P = this.P;
    let any = false;
    this.time += n;
    for (let pos = 0; pos < n; pos += CTRL) {
      const m = Math.min(CTRL, n - pos);
      const lfo = this.lfo.tick(P.lfoRate, P.lfoShape, m, this.sr);
      for (const v of this.voices) {
        if (!v.active) continue;
        any = true;
        v.render(L, R, off + pos, m, P, lfo, this.mods);
      }
    }
    this.ring.process(L, R, off, n, P.ringMix);
    if (P.chorus > 0 && (any || this.chorus.tail > 0)) this.chorus.process(L, R, off, n, P.chorusMix, any);
  }
}
