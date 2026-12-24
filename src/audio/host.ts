import workletUrl from '../engine/worklet.ts?worker&url';
import type { FromWorklet, ToWorklet } from '../engine/protocol';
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
  private once = false;
  /** Stops that the audio thread has not answered yet. */
  private stopping = 0;
  onMessage: (m: FromWorklet) => void = () => {};

  constructor() {
    // Phones pause the sound for a call or a locked screen, and leave it paused. Coming back or tapping restarts it.
    const wake = () => {
      if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
    };
    document.addEventListener('visibilitychange', () => !document.hidden && wake());
    document.addEventListener('pointerup', wake);
  }

  get running() {
    return this.ctx?.state === 'running' && !!this.node;
  }

  start(): Promise<void> {
    if (this.starting) {
      void this.ctx?.resume();
      return this.starting;
    }
    this.starting = this.open().catch((err) => {
      // Forget the attempt, so that the next click or key makes a new one.
      void this.ctx?.close().catch(() => {});
      this.ctx = this.node = this.analyser = this.starting = null;
      throw err;
    });
    return this.starting;
  }

  private async open() {
    playWhenSilenced();
    // Phones get a little more time per block, so that a busy song does not crackle.
    const ctx = new AudioContext({ latencyHint: matchMedia('(pointer: coarse)').matches ? 'balanced' : 'interactive' });
    this.ctx = ctx;
    await ctx.audioWorklet.addModule(workletUrl);
    const node = new AudioWorkletNode(ctx, 'afterglow', { numberOfInputs: 0, outputChannelCount: [2] });
    this.stopping = 0;
    node.port.onmessage = (e: MessageEvent<FromWorklet>) => this.receive(e.data);
    this.node = node;
    // The scope listens in between the engine and the speakers.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 8192; // Long enough to tell bass notes apart.
    analyser.smoothingTimeConstant = 0;
    node.connect(analyser);
    analyser.connect(ctx.destination);
    this.analyser = analyser;
    if (this.pendingSong) this.post({ type: 'song', song: this.pendingSong });
    this.setOnce(this.once);
    await ctx.resume();
  }

  /** Leaves out what was sent before a stop arrived there: it is about a song that may no longer be open. */
  private receive(m: FromWorklet) {
    if (this.stopping > 0) {
      if (m.type !== 'pos' || m.playing) return;
      if (--this.stopping > 0) return;
    }
    this.onMessage(m);
  }

  private post(m: ToWorklet) {
    this.node?.port.postMessage(m);
  }

  setSong(song: Song) {
    this.pendingSong = song;
    if (this.node) this.post({ type: 'song', song });
  }

  /** Whether a song stops at its end instead of starting again. */
  setOnce(once: boolean) {
    this.once = once;
    this.post({ type: 'once', once });
  }

  setPatch(inst: number, patch: Patch) {
    // For an engine that is still loading.
    const waiting = this.pendingSong?.instruments[inst];
    if (waiting) waiting.patch = patch;
    this.post({ type: 'patch', inst, patch });
  }

  play(mode: PlayMode, order: number, pattern: number, row = 0) {
    this.post({ type: 'play', mode, order, pattern, row });
  }

  stop() {
    if (this.node) this.stopping++;
    this.post({ type: 'stop' });
  }

  noteOn(inst: number, note: number, vel: number) {
    this.post({ type: 'noteOn', inst, note, vel });
  }

  noteOff(inst: number, note: number) {
    this.post({ type: 'noteOff', inst, note });
  }
}

/** Without this, an iPhone with its silent switch on plays nothing. Only Safari has it. */
function playWhenSilenced() {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
  if (audioSession) audioSession.type = 'playback';
}
