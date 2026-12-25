// The messages between the page, the audio worklet and the export worker.

import type { Moved } from '../song/moved';
import type { Patch } from '../song/params';
import type { Song } from '../song/types';
import type { Settings } from './engine';
import type { PlayMode } from './sequencer';
import type { Keys } from './strip';

export type ToWorklet =
  | { type: 'song'; song: Song; moved?: Moved }
  | { type: 'patch'; inst: number; patch: Patch }
  | { type: 'play'; mode: PlayMode; order: number; pattern: number; row: number; settings?: Settings }
  | { type: 'stop' }
  /** Everything stands still, also what rings, and later goes on from there. */
  | { type: 'pause'; paused: boolean }
  /** Goes on as a song or as a loop, from where it is. */
  | { type: 'mode'; mode: PlayMode }
  /** Whether a song stops at its end, and says so, or starts again. */
  | { type: 'once'; once: boolean }
  /** `key` tells the live notes apart: two people can play the same note. Below LIVE_KEYS. */
  | { type: 'noteOn'; inst: number; key: number; note: number; vel: number }
  | { type: 'noteOff'; inst: number; key: number };

export type FromWorklet =
  /** `settings` are those just before the row, while playing, and `time` is when it begins, on the clock of the sound. */
  | { type: 'pos'; order: number; pattern: number; row: number; playing: boolean; time: number; settings?: Settings }
  /** The song has played to its end and rung out. */
  | { type: 'ended' }
  | { type: 'meters'; peaks: number[]; keys: Keys[]; master: [number, number, number]; voices: number; playing: boolean; bpm: number };

export type ExportRequest = { song: Song; sampleRate: number };
export type ExportReply = { type: 'progress'; value: number } | { type: 'done'; wav: Uint8Array } | { type: 'error'; message: string };
