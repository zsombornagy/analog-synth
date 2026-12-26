// Which columns each instrument is written in. None shares its columns with another, so that a part can be rolled again
// without touching the others.

import type { Role } from './sounds';

/** The tracks of every song. Those of the drums come after them, and have other names in each style. */
export const TRACKS = ['Pad 1', 'Pad 2', 'Pad 3', 'Bass', 'Arp', 'Lead', 'Bells', 'Keys', 'Left hand', 'Drone', 'Air'];

export const T_PAD = 0; // 0..2
export const T_BASS = 3;
export const T_ARP = 4;
export const T_LEAD = 5;
export const T_BELLS = 6;
export const T_KEYS = 7;
export const T_LEFT = 8;
export const T_DRONE = 9;
export const T_AIR = 10;
export const T_DRUMS = TRACKS.length;
// In a band:
export const T_KICK = T_DRUMS;
export const T_SNARE = T_DRUMS + 1;
export const T_HATS = T_DRUMS + 2;
export const T_PERC = T_DRUMS + 3;
export const DRUMS = [T_KICK, T_SNARE, T_HATS, T_PERC];

export const TRACKS_OF: Record<Role, number[]> = {
  pad: [T_PAD, T_PAD + 1, T_PAD + 2],
  bass: [T_BASS],
  arp: [T_ARP],
  lead: [T_LEAD],
  bells: [T_BELLS],
  keys: [T_KEYS, T_LEFT],
  drone: [T_DRONE],
  air: [T_AIR],
  kit: DRUMS,
};

/** A pattern has eight bars, and a tune four phrases of two bars each. How many rows a bar has depends on the meter. */
export const BARS = 8;
export const PHRASES = 4;
