/// <reference lib="webworker" />
// The AudioWorklet: runs the whole Engine on the audio thread, so notes start on the
// exact sample and nothing stutters when the page is busy.

import type { Patch } from '../song/params';
import type { Song } from '../song/types';
import { Engine } from './engine';
import type { PlayMode } from './sequencer';

declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

export type ToWorklet =
  | { type: 'song'; song: Song }
  | { type: 'patch'; inst: number; patch: Patch }
  | { type: 'play'; mode: PlayMode; order: number; pattern: number; row: number }
  | { type: 'stop' }
  | { type: 'panic' }
  | { type: 'noteOn'; inst: number; note: number; vel: number }
  | { type: 'noteOff'; inst: number; note: number };

export type FromWorklet =
  | { type: 'pos'; order: number; pattern: number; row: number; playing: boolean }
  | { type: 'meters'; peaks: number[]; master: [number, number, number]; voices: number; playing: boolean; bpm: number };

class AfterglowProcessor extends AudioWorkletProcessor {
  private engine: Engine | null = null;
  private meterCountdown = 0;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<ToWorklet>) => this.handle(e.data);
  }

  private handle(m: ToWorklet) {
    if (m.type === 'song') {
      if (!this.engine) {
        this.engine = new Engine(sampleRate, m.song);
        this.engine.onRow = (p) => this.port.postMessage({ type: 'pos', ...p, playing: true } satisfies FromWorklet);
      } else {
        this.engine.setSong(m.song);
      }
      return;
    }
    const e = this.engine;
    if (!e) return;
    switch (m.type) {
      case 'patch':
        e.setPatch(m.inst, m.patch);
        break;
      case 'play':
        e.play(m.mode, m.order, m.pattern, m.row);
        break;
      case 'stop':
        e.stop();
        this.port.postMessage({ type: 'pos', order: e.seq.order, pattern: e.seq.pattern, row: e.seq.row, playing: false } satisfies FromWorklet);
        break;
      case 'panic':
        e.panic();
        break;
      case 'noteOn':
        e.liveNoteOn(m.inst, m.note, m.vel);
        break;
      case 'noteOff':
        e.liveNoteOff(m.inst, m.note);
        break;
    }
  }

  process(_inputs: Float32Array[][], outputs: Float32Array[][]): boolean {
    const out = outputs[0];
    const e = this.engine;
    if (!e || out.length < 2) return true;
    e.render(out[0], out[1], out[0].length);
    this.meterCountdown -= out[0].length;
    if (this.meterCountdown <= 0) {
      this.meterCountdown = sampleRate / 30;
      this.port.postMessage({
        type: 'meters',
        peaks: e.peaks,
        master: e.masterPeak,
        voices: e.voiceCount,
        playing: e.seq.playing,
        bpm: e.seq.bpm,
      } satisfies FromWorklet);
    }
    return true;
  }
}

registerProcessor('afterglow', AfterglowProcessor);
