import type { Patch } from '../song/params';

/** What the sequencer and the live keyboard can ask of any instrument. */
export interface InstrumentEngine {
  mods: { cutoff: number; reso: number; mod: number };
  setPatch(patch: Patch): void;
  noteOn(ch: number, note: number, vel: number, glide?: number): void;
  noteOff(ch: number): void;
  glideTo(ch: number, note: number, seconds: number, vel: number): void;
  setBend(ch: number, semis: number): void;
  setVelocity(ch: number, vel: number): void;
  allOff(hard?: boolean): void;
  readonly activeVoices: number;
  /** Adds into L/R from off for n samples. */
  render(L: Float32Array, R: Float32Array, off: number, n: number): void;
}
