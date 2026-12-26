import type { Patch } from '../../song/params';

/** Live modulation from the tracker's effect commands. */
export interface Mods {
  /** Octaves added to the cutoff. */
  cutoff: number;
  /** Added to the resonance. */
  reso: number;
  /** Extra vibrato, 0..1. */
  mod: number;
}

/** Moments closer together than this, in samples, are the same one: the rest is rounding. For everything that keeps time. */
export const SAME_TIME = 1e-6;

/** Where the song is. */
export interface Clock {
  playing: boolean;
  /** Another number each time the song jumps or a pattern begins, as the beat then starts from somewhere else. */
  part: number;
  /** Beats since the start of the pattern. */
  beat: number;
  /** Beats in one sample. */
  perSample: number;
}

/** The first of the channels for notes played live, one for each key. The tracker's tracks are far below. */
export const LIVE_CHANNEL = 1000;
/** How many of them there are: for the notes played on this computer, and as many for a MIDI keyboard. */
export const LIVE_KEYS = 256;

export const isLive = (ch: number) => ch >= LIVE_CHANNEL && ch < LIVE_CHANNEL + LIVE_KEYS;

export interface HeldNote {
  ch: number;
  note: number;
  vel: number;
  /** Semitones away from the note, as a slide or an effect has it now. */
  bend: number;
}

/** Starts notes that were held somewhere else, each where a slide had got to. */
export function takeNotes(engine: InstrumentEngine, held: HeldNote[]) {
  for (const { ch, note, vel, bend } of held) {
    engine.noteOn(ch, note, vel);
    if (bend !== 0) engine.setBend(ch, bend);
  }
}

/**
 * What the sequencer and the live keyboard can ask of any instrument. To add a new kind
 * of instrument, implement this and create it in Engine.makeEngine().
 *
 * A channel (`ch`) plays one note at a time: a tracker track, or one key of a live keyboard.
 */
export interface InstrumentEngine {
  readonly mods: Mods;
  setPatch(patch: Patch): void;
  /** How far each key is from a piano, in cents, from C to B, or null. Drums have none. */
  tune?(cents: number[] | null): void;
  noteOn(ch: number, note: number, vel: number, glide?: number): void;
  noteOff(ch: number): void;
  /** The note of this channel will be replaced by another before the row is over, for instruments that look ahead. */
  noteComing?(ch: number): void;
  glideTo(ch: number, note: number, seconds: number, vel: number): void;
  setBend(ch: number, semis: number): void;
  setVelocity(ch: number, vel: number): void;
  allOff(hard?: boolean): void;
  /** The song has stopped or jumped. */
  songOver(): void;
  /** Whether anything still sounds from before that, besides the keys that someone holds down live. */
  readonly ringing: boolean;
  /** Ends all of that at once, with its room or chorus. */
  cut(): void;
  /** The notes being held, oldest first, so another machine can take them over. */
  readonly held: HeldNote[];
  /** What sounds of them right now, for an instrument that may hold more than it plays. */
  readonly sounding?: HeldNote[];
  /** The note that sounds on a channel, for looking one up without making a list of all of them. */
  noteAt?(ch: number): number | undefined;
  /** Called for each note that starts, so that the shortest one can be seen on the piano. */
  onStrike: ((ch: number, note: number) => void) | null;
  readonly activeVoices: number;
  /** Told before every render(), for instruments that keep time. */
  follow?(clock: Clock): void;
  /** Adds into L/R from off for n samples. */
  render(L: Float32Array, R: Float32Array, off: number, n: number): void;
}
