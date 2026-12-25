import type { Song } from '../../song/types';
import { StereoBus } from '../bus';
import { TapeDelay } from './delay';
import { Reverb } from './reverb';

/** The echo and the hall that all instruments of a song share, with what is sent to them. */
export class Effects {
  readonly toDelay = new StereoBus();
  readonly toReverb = new StereoBus();
  private readonly wet = new StereoBus();
  private readonly delay: TapeDelay;
  private readonly reverb: Reverb;

  constructor(sr: number) {
    this.delay = new TapeDelay(sr);
    this.reverb = new Reverb(sr);
  }

  /** Makes room for what the instruments send in the next n samples. */
  begin(n: number) {
    this.toDelay.clear(n);
    this.toReverb.clear(n);
  }

  /** Adds n samples of echo and hall. */
  addTo(L: Float32Array, R: Float32Array, n: number, fx: Song['fx'], bpm: number) {
    const { toDelay, toReverb, wet } = this;
    wet.clear(n);
    const delaySec = (fx.delayTime * 60) / bpm;
    this.delay.process(toDelay.L, toDelay.R, wet.L, wet.R, n, delaySec, fx.delayFeedback, fx.delayTone, fx.delayWow, fx.delayPingPong >= 0.5);
    wet.addTo(L, R, n);
    // The echoes also feed the reverb a little, for a softer tail.
    wet.addTo(toReverb.L, toReverb.R, n, 0.3);
    wet.clear(n);
    this.reverb.process(toReverb.L, toReverb.R, wet.L, wet.R, n, fx.reverbSize, fx.reverbDecay, fx.reverbDamp, fx.reverbMod);
    wet.addTo(L, R, n);
  }
}
