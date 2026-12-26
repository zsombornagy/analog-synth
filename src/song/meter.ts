// Time signatures: how many beats a bar has, and how long each of them is.

export type MeterId = '4/4' | '3/4' | '6/8' | '5/4' | '7/8' | '9/8';

export interface Meter {
  id: MeterId;
  /** The rows of each beat, if a row is a sixteenth. In 7/8 and 9/8, the last beat is longer than the others. */
  beats: number[];
  /** The row with the second strongest beat of the bar. */
  half: number;
}

/** The ids are saved in songs. */
export const METERS: Meter[] = [
  { id: '4/4', beats: [4, 4, 4, 4], half: 8 },
  { id: '3/4', beats: [4, 4, 4], half: 8 },
  { id: '6/8', beats: [6, 6], half: 6 },
  { id: '5/4', beats: [4, 4, 4, 4, 4], half: 12 },
  { id: '7/8', beats: [4, 4, 6], half: 8 },
  { id: '9/8', beats: [4, 4, 4, 6], half: 12 },
];

/** Songs that say nothing are in 4/4. */
export const meterOf = ({ meter }: { meter?: MeterId }): Meter => METERS.find(({ id }) => id === meter) ?? METERS[0];

/** The rows of a bar, if a row is a sixteenth. */
export const barOf = ({ beats }: Meter) => beats.reduce((sum, rows) => sum + rows, 0);

/** The rows at which the beats of a bar start, if a row is a sixteenth. */
export const startsOf = ({ beats }: Meter) => beats.map((_, i) => beats.slice(0, i).reduce((sum, rows) => sum + rows, 0));

/** Which rows of a pattern start a bar, and which belong to every second beat of it. For drawing lines. */
export function rowMarks({ meter, lpb }: { meter?: MeterId; lpb: number }): (row: number) => { bar: boolean; alt: boolean } {
  let beats = meterOf({ meter }).beats.map((rows) => (rows * lpb) / 4);
  // Half a row cannot be marked.
  if (!beats.every(Number.isInteger)) beats = [lpb, lpb, lpb, lpb];
  const marks = beats.flatMap((rows, beat) => Array.from({ length: rows }, (_, r) => ({ bar: beat === 0 && r === 0, alt: beat % 2 === 0 })));
  return (row) => marks[row % marks.length];
}
