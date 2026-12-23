import { describe, expect, it } from 'vitest';
import { loudestTone } from '../src/audio/loudest-tone';

const SIZE = 8192;
const RATE = 48000;

/** What an AnalyserNode reports: a Blackman window, then the level of each frequency in decibels. */
function spectrumOf(sound: (t: number) => number, bins = 200): Float32Array {
  const wave = Array.from({ length: SIZE }, (_, i) => {
    const turn = (2 * Math.PI * i) / SIZE;
    return sound(i / RATE) * (0.42 - 0.5 * Math.cos(turn) + 0.08 * Math.cos(2 * turn));
  });
  return Float32Array.from({ length: bins }, (_, k) => {
    let re = 0;
    let im = 0;
    wave.forEach((v, i) => {
      re += v * Math.cos((2 * Math.PI * k * i) / SIZE);
      im -= v * Math.sin((2 * Math.PI * k * i) / SIZE);
    });
    return 20 * Math.log10(Math.hypot(re, im) / SIZE + 1e-12);
  });
}

const sine = (hz: number, level: number) => (t: number) => level * Math.sin(2 * Math.PI * hz * t);

describe('the loudest tone on the scope', () => {
  it('is right to a fraction of a hertz, down to the lowest bass', () => {
    for (const hz of [36.7, 73.4, 440, 987.8]) expect(Math.abs(loudestTone(spectrumOf(sine(hz, 0.3)), RATE / SIZE)! - hz)).toBeLessThan(0.3);
  });

  it('picks the louder of two', () => {
    const [bass, lead] = [sine(73.4, 0.1), sine(440, 0.3)];
    expect(loudestTone(spectrumOf((t) => bass(t) + lead(t)), RATE / SIZE)).toBeCloseTo(440, 0);
  });

  it('is nothing in silence', () => {
    expect(loudestTone(new Float32Array(200).fill(-Infinity), RATE / SIZE)).toBeNull();
  });
});
