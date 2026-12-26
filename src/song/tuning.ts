// Tunings with other steps than those of a piano. Each of the twelve keys is moved a little up or down, in every octave alike.

export interface Tuning {
  /** One of `TUNINGS`. */
  id: string;
  /** The key it is built on, from 0 for C to 11 for B. */
  key: number;
}

interface TuningKind {
  id: string;
  name: string;
  about: string;
  /** How far each key is moved, counted from the key it is built on. A hundred cents are a semitone. */
  cents: number[];
}

/** The ids are saved in songs. */
export const TUNINGS: TuningKind[] = [
  //                                                                                                                            1    b2   2    b3   3    4    #4   5    b6   6    b7   7
  { id: 'rast', name: 'Rast', about: 'Arabic: the third and the seventh lie halfway between minor and major', cents: [0, 0, 0, 0, -50, 0, 0, 0, 0, 0, 0, -50] },
  { id: 'bayati', name: 'Bayati', about: 'Arabic: the second lies halfway between a semitone and a whole tone', cents: [0, 0, -50, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
  { id: 'slendro', name: 'Slendro', about: 'Javanese: five steps in an octave that are nearly the same size', cents: [0, 0, 40, 0, 0, -20, 0, 20, 0, 0, -40, 0] },
  { id: 'pelog', name: 'Pelog', about: 'Javanese: small and large steps, none of which is on a piano', cents: [0, 20, 0, -30, 0, 40, 0, -25, -15, 0, -50, 0] },
  { id: 'overtone', name: 'Overtones', about: 'The tones that a string or a horn has by nature', cents: [0, 5, 4, -2, -14, -2, -49, 2, 41, 6, -31, -12] },
  { id: 'septimal', name: 'Blue', about: 'Pure intervals, with a low third and a low seventh as in the blues', cents: [0, 19, 4, -33, -14, -2, -17, 2, -35, -16, -31, -12] },
  { id: 'seven', name: 'Seven equal steps', about: 'Close to Thai music: an octave in seven steps of the same size', cents: [0, 0, -29, 43, 0, 14, 0, -14, 0, -43, 29, 0] },
  { id: 'just', name: 'Pure', about: 'Intervals in simple ratios, which do not waver against a held note', cents: [0, 12, 4, 16, -14, -2, -10, 2, 14, -16, 18, -12] },
];

export const tuningKind = (tuning?: Tuning) => TUNINGS.find(({ id }) => id === tuning?.id);

/** How far each key is from a piano, in cents, from C to B. Null if it is tuned like one. */
export function centsOf(tuning?: Tuning): number[] | null {
  const kind = tuningKind(tuning);
  return kind ? kind.cents.map((_, pitch) => kind.cents[(pitch - tuning!.key + 12) % 12]) : null;
}

/** How far a pitch is moved, in semitones. Between two keys it goes over evenly, so that a glide has no steps. */
export function retune(cents: number[], pitch: number): number {
  const key = Math.floor(pitch);
  const part = pitch - key;
  const at = (n: number) => cents[((n % 12) + 12) % 12];
  return (part === 0 ? at(key) : at(key) * (1 - part) + at(key + 1) * part) / 100;
}
