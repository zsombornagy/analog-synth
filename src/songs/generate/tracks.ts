// Which columns each instrument is written in. None shares its columns with another, so that a part can be rolled again
// without touching the others.

import type { Role } from './sounds';

export const TRACKS = ['Pad 1', 'Pad 2', 'Pad 3', 'Bass', 'Arp', 'Lead', 'Bells', 'Keys', 'Left hand', 'Kick', 'Snare', 'Hats', 'Percussion', 'Drone', 'Air'];

export const T_PAD = 0; // 0..2
export const T_BASS = 3;
export const T_ARP = 4;
export const T_LEAD = 5;
export const T_BELLS = 6;
export const T_KEYS = 7;
export const T_LEFT = 8;
export const T_KICK = 9;
export const T_SNARE = 10;
export const T_HATS = 11;
export const T_PERC = 12;
export const T_DRONE = 13;
export const T_AIR = 14;

export const TRACKS_OF: Record<Role, number[]> = {
  pad: [T_PAD, T_PAD + 1, T_PAD + 2],
  bass: [T_BASS],
  arp: [T_ARP],
  lead: [T_LEAD],
  bells: [T_BELLS],
  keys: [T_KEYS, T_LEFT],
  kit: [T_KICK, T_SNARE, T_HATS, T_PERC],
  drone: [T_DRONE],
  air: [T_AIR],
};

/** The rows of a bar, of a beat, and of a pattern. */
export const BAR = 16;
export const BEAT = BAR / 4;
export const ROWS = 8 * BAR;
