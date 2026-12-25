/** Where the parts of a song are now that had these numbers before, if they have moved. */
export interface Moved {
  /** It is another song altogether. */
  another?: boolean;
  /** For each slot of the song order. */
  slots?: number[];
  /** For each instrument, with null for one that was deleted. */
  instruments?: (number | null)[];
}

/** Puts what belongs to the instruments in their new places. There may be a hole, for an instrument that is new. */
export function inNewPlaces<T>(list: T[], places: (number | null)[]): T[] {
  const moved: T[] = [];
  list.forEach((item, i) => {
    const to = places[i];
    if (to != null) moved[to] = item;
  });
  return moved;
}
