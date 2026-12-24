// The messages between the page, the audio worklet and the export worker.

import type { Patch } from '../song/params';
import type { Song } from '../song/types';
import type { PlayMode } from './sequencer';
import type { Keys } from './strip';

export type ToWorklet =
  | { type: 'song'; song: Song }
  | { type: 'patch'; inst: number; patch: Patch }
  | { type: 'play'; mode: PlayMode; order: number; pattern: number; row: number }
  | { type: 'stop' }
  | { type: 'noteOn'; inst: number; note: number; vel: number }
  | { type: 'noteOff'; inst: number; note: number };

export type FromWorklet =
  | { type: 'pos'; order: number; pattern: number; row: number; playing: boolean }
  | { type: 'meters'; peaks: number[]; keys: Keys[]; master: [number, number, number]; voices: number; playing: boolean; bpm: number };

export type ExportRequest = { song: Song; sampleRate: number };
export type ExportReply = { type: 'progress'; value: number } | { type: 'done'; wav: Uint8Array } | { type: 'error'; message: string };
