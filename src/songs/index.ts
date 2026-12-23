import { firstLight, leaveALightOn, nobodysFrequency, somethingMoves } from './suite';
import type { Song } from '../song/types';

export interface BuiltInSong {
  title: string;
  mood: string;
  make: () => Song;
}

/** The built-in songs, in the order the picker shows them. */
export const SONGS: BuiltInSong[] = [
  { title: 'First Light', mood: 'Bold and warm. The whole band at once, then brass over drums that keep breaking.', make: firstLight },
  { title: "Nobody's Frequency", mood: 'Lonely and worn. A felt piano, a low reed and old machines still running.', make: nobodysFrequency },
  { title: 'Something Moves', mood: 'Tense, then a double-time fight, then quiet. The motif, soured.', make: somethingMoves },
  { title: 'Leave a Light On', mood: 'Quietly hopeful. The motif again, but this time it climbs.', make: leaveALightOn },
];
