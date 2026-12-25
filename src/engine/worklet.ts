/// <reference lib="webworker" />
// The AudioWorklet: runs the whole Engine on the audio thread, so notes start on the
// exact sample and nothing stutters when the page is busy.

import { Engine } from './engine';
import type { FromWorklet, ToWorklet } from './protocol';

/** What a song that plays once is given to ring out, in seconds. The next one may cover the rest. */
const RING_OUT = 4;

declare const sampleRate: number;
declare const currentTime: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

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
        const engine = (this.engine = new Engine(sampleRate, m.song));
        engine.onRow = (p) => this.port.postMessage({ type: 'pos', ...p, playing: true, time: currentTime, settings: engine.settings } satisfies FromWorklet);
        engine.seq.onEnd = () => this.port.postMessage({ type: 'ended' } satisfies FromWorklet);
        engine.seq.ringOut = RING_OUT;
      } else {
        this.engine.setSong(m.song, m.moved);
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
        e.play(m.mode, m.order, m.pattern, m.row, m.settings);
        break;
      case 'stop':
        e.stop();
        this.port.postMessage({ type: 'pos', order: e.seq.order, pattern: e.seq.pattern, row: e.seq.row, playing: false, time: currentTime } satisfies FromWorklet);
        break;
      case 'pause':
        e.paused = m.paused;
        break;
      case 'mode':
        e.seq.mode = m.mode;
        break;
      case 'once':
        e.seq.once = m.once;
        break;
      case 'noteOn':
        e.liveNoteOn(m.inst, m.key, m.note, m.vel);
        break;
      case 'noteOff':
        e.liveNoteOff(m.inst, m.key);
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
        keys: e.takeKeys(),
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
