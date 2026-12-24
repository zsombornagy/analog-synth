import { Envelope } from '../../dsp/envelope';
import { HighPass, VoiceFilter } from '../../dsp/voice-filter';
import type { LayerParams } from './voice-params';

/** What a sound goes through on its way out of a voice: a filter, a high-pass and an amplifier, with an envelope for the filter and one for the amplifier. */
export class Layer {
  readonly filter = new VoiceFilter();
  readonly highPass = new HighPass();
  readonly amp = new Envelope();
  private readonly brightness = new Envelope();

  /** `slowness` is how much longer than written this voice takes. */
  configure({ filter, amp }: LayerParams, slowness: number, sampleRate: number) {
    this.brightness.set(filter.attack * slowness, filter.decay * slowness, filter.sustain, filter.release * slowness, sampleRate);
    this.amp.set(amp.attack * slowness, amp.decay * slowness, amp.sustain, amp.release * slowness, sampleRate);
  }

  gateOn() {
    this.brightness.gateOn();
    this.amp.gateOn();
  }

  gateOff() {
    this.brightness.gateOff();
    this.amp.gateOff();
  }

  stop() {
    this.brightness.stop();
    this.amp.stop();
  }

  /** Runs the filter's envelope for n samples and returns where it has got to. The cutoff only follows it once per block. */
  advance(n: number): number {
    let level = 0;
    for (let i = 0; i < n; i++) level = this.brightness.process();
    return level;
  }
}
