import workletUrl from '../engine/worklet.ts?worker&url';
import type { FromWorklet, ToWorklet } from '../engine/worklet';
import type { Patch } from '../song/params';
import type { Song } from '../song/types';
import type { PlayMode } from '../engine/sequencer';

/**
 * The main thread's side of the audio: owns the AudioContext and the worklet node,
 * and passes messages both ways. Browsers only allow sound after a click or key
 * press, so start() is called from the first one.
 */
export class AudioHost {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  private node: AudioWorkletNode | null = null;
  private starting: Promise<void> | null = null;
  private pendingSong: Song | null = null;
  onMessage: (m: FromWorklet) => void = () => {};

  get running() {
    return this.ctx?.state === 'running' && !!this.node;
  }

  start(): Promise<void> {
    if (this.starting) {
      void this.ctx?.resume();
      return this.starting;
    }
    this.starting = (async () => {
      const ctx = new AudioContext({ latencyHint: 'interactive' });
      this.ctx = ctx;
      await ctx.audioWorklet.addModule(workletUrl);
      const node = new AudioWorkletNode(ctx, 'afterglow', { numberOfInputs: 0, outputChannelCount: [2] });
      node.port.onmessage = (e: MessageEvent<FromWorklet>) => this.onMessage(e.data);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.6;
      node.connect(analyser);
      analyser.connect(ctx.destination);
      this.node = node;
      this.analyser = analyser;
      if (this.pendingSong) this.post({ type: 'song', song: this.pendingSong });
      await ctx.resume();
    })();
    return this.starting;
  }

  private post(m: ToWorklet) {
    this.node?.port.postMessage(m);
  }

  setSong(song: Song) {
    this.pendingSong = song;
    if (this.node) this.post({ type: 'song', song });
  }

  setPatch(inst: number, patch: Patch) {
    this.post({ type: 'patch', inst, patch });
  }

  play(mode: PlayMode, order: number, pattern: number, row = 0) {
    this.post({ type: 'play', mode, order, pattern, row });
  }

  stop() {
    this.post({ type: 'stop' });
  }

  panic() {
    this.post({ type: 'panic' });
  }

  noteOn(inst: number, note: number, vel: number) {
    this.post({ type: 'noteOn', inst, note, vel });
  }

  noteOff(inst: number, note: number) {
    this.post({ type: 'noteOff', inst, note });
  }
}
