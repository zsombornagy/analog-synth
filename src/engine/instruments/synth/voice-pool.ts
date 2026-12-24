import { Voice } from './voice';

const VOICES = 16;

/** The voices of one synth: which of them hold a note, for which channel, and which can be had for a new one. */
export class VoicePool {
  readonly all: Voice[];

  constructor(seed: number, sampleRate: number) {
    this.all = Array.from({ length: VOICES }, (_, i) => new Voice(seed * 7919 + i * 104729 + 1, sampleRate));
  }

  /** The voices that hold a note. One that only fades does not, though it keeps its channel until it is silent. */
  get held(): Voice[] {
    return this.all.filter((v) => v.gated);
  }

  heldBy(ch: number): Voice[] {
    return this.all.filter((v) => v.gated && v.channel === ch);
  }

  /** The channels that hold a note. */
  get channels(): number[] {
    return [...new Set(this.held.map((v) => v.channel))];
  }

  release(ch: number) {
    for (const v of this.heldBy(ch)) v.release();
  }

  /** The best voices to take for a new note: idle ones, then quiet ones that are fading, then the oldest. */
  take(count: number): Voice[] {
    const rank = (v: Voice) => (!v.active ? -1e9 + v.stamp : v.releasing ? -1e6 + v.level * 1e5 : v.stamp);
    const ranked = this.all.map((voice) => ({ voice, rank: rank(voice) })).sort((a, b) => a.rank - b.rank);
    return ranked.slice(0, Math.max(0, count)).map(({ voice }) => voice);
  }
}
