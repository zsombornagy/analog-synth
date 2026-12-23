import { demoSong } from './demo';
import { leaveALightOn, nobodysFrequency, somethingMoves } from './suite';
import type { Song } from './types';

export interface Demo {
  title: string;
  mood: string;
  make: () => Song;
}

/** The built-in songs, in the order the picker shows them. */
export const DEMOS: Demo[] = [
  { title: 'First Light', mood: 'Retro-futurist and warm, with a brass lead over driving drums.', make: demoSong },
  { title: "Nobody's Frequency", mood: 'Lonely and worn. A felt piano, a low reed and old machines still running.', make: nobodysFrequency },
  { title: 'Something Moves', mood: 'Tense, then a double-time fight, then quiet. The same motif, soured.', make: somethingMoves },
  { title: 'Leave a Light On', mood: 'Quietly hopeful. The motif again, but this time it climbs.', make: leaveALightOn },
];
