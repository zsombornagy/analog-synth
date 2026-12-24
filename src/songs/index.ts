import { firstLight } from './first-light';
import { leaveALightOn, nobodysFrequency, somethingMoves } from './suite';
import type { Song } from '../song/types';

export interface BuiltInSong {
  title: string;
  mood: string;
  make: () => Song;
}

/** The built-in songs, in the order the picker shows them. */
export const SONGS: BuiltInSong[] = [
  { title: 'First Light', mood: 'A brass lead over steady drums, with an arpeggio that gets brighter.', make: firstLight },
  { title: "Nobody's Frequency", mood: 'Slow and quiet, with a felt piano and a low reed.', make: nobodysFrequency },
  { title: 'Something Moves', mood: 'A tense version of the motif, with a double-time section in the middle.', make: somethingMoves },
  { title: 'Leave a Light On', mood: 'A calmer version of the motif, which ends on a higher note.', make: leaveALightOn },
];
