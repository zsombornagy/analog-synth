import type { InstrumentEngine } from '../src/engine/instruments/instrument';
import { normalisePatch } from '../src/song/params';
import type { Song } from '../src/song/types';

export const SR = 48000;

/** Renders an instrument for `seconds`, returning the mono mix. */
export function renderInstrument(inst: InstrumentEngine, seconds: number, onSample?: (t: number) => void): Float32Array {
  const n = Math.round(seconds * SR);
  const L = new Float32Array(n);
  const R = new Float32Array(n);
  const block = 128;
  for (let pos = 0; pos < n; pos += block) {
    onSample?.(pos / SR);
    inst.render(L, R, pos, Math.min(block, n - pos));
  }
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (L[i] + R[i]) * 0.5;
  return out;
}

export const rms = (x: Float32Array, from = 0, to = x.length) => {
  let s = 0;
  for (let i = from; i < to; i++) s += x[i] * x[i];
  return Math.sqrt(s / Math.max(1, to - from));
};

export const peak = (x: Float32Array) => x.reduce((a, v) => Math.max(a, Math.abs(v)), 0);

export const allFinite = (x: Float32Array) => x.every((v) => Number.isFinite(v));

/** Fundamental frequency by autocorrelation, searched between lo and hi Hz. */
export function pitchOf(x: Float32Array, lo = 40, hi = 2000): number {
  const minLag = Math.floor(SR / hi);
  const maxLag = Math.ceil(SR / lo);
  const n = Math.min(x.length - maxLag, 8192);
  let best = 0;
  let bestLag = minLag;
  const corr: number[] = [];
  for (let lag = minLag; lag <= maxLag; lag++) {
    let s = 0;
    for (let i = 0; i < n; i++) s += x[i] * x[i + lag];
    corr[lag] = s;
    if (s > best) {
      best = s;
      bestLag = lag;
    }
  }
  // Prefer the shortest lag that is nearly as strong (avoids octave errors).
  for (let lag = minLag; lag < bestLag; lag++) {
    if (corr[lag] > best * 0.92 && corr[lag] >= (corr[lag - 1] ?? 0) && corr[lag] >= (corr[lag + 1] ?? 0)) {
      bestLag = lag;
      break;
    }
  }
  return SR / bestLag;
}

/** First sample index where |x| exceeds the threshold, or -1. */
export function onset(x: Float32Array, threshold = 1e-3, from = 0): number {
  for (let i = from; i < x.length; i++) if (Math.abs(x[i]) > threshold) return i;
  return -1;
}

export function songWith(song: Song, f: (s: Song) => void): Song {
  const s = structuredClone(song);
  f(s);
  return s;
}

/** A bare tone of one synth, without anything that moves. */
export const plain = (model: number) =>
  normalisePatch('synth', {
    model,
    osc2Level: 0,
    vintage: 0,
    lfoPitch: 0,
    cutoff: 8000,
    filterEnv: 0,
    resonance: 0,
    chorus: 0,
  });

/** How strong one frequency is in a sound. */
export function strength(x: Float32Array, hz: number) {
  let [a, b] = [0, 0];
  x.forEach((v, i) => {
    a += v * Math.cos((2 * Math.PI * hz * i) / SR);
    b += v * Math.sin((2 * Math.PI * hz * i) / SR);
  });
  return Math.hypot(a, b) / x.length;
}

/** How loud a sound is in each octave from 40 Hz up, in dB. */
export function octaves(x: Float32Array): number[] {
  const size = 8192;
  const power = Array<number>(8).fill(0);
  for (let from = 0; from + size <= x.length; from += size) {
    const re = Float64Array.from({ length: size }, (_, i) => x[from + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size)));
    const im = new Float64Array(size);
    fft(re, im);
    for (let k = 7; k < size / 2; k++) {
      const octave = Math.floor(Math.log2((k * SR) / size / 40));
      if (octave < power.length) power[octave] += (re[k] ** 2 + im[k] ** 2) / size ** 2;
    }
  }
  return power.map((p) => 10 * Math.log10(p + 1e-12));
}

/** The usual fast Fourier transform, in place. */
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) [re[i], re[j]] = [re[j], re[i]];
  }
  for (let size = 2; size <= n; size *= 2) {
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const angle = (-2 * Math.PI * k) / size;
        const [a, b] = [start + k, start + k + size / 2];
        const x = re[b] * Math.cos(angle) - im[b] * Math.sin(angle);
        const y = re[b] * Math.sin(angle) + im[b] * Math.cos(angle);
        [re[b], im[b]] = [re[a] - x, im[a] - y];
        re[a] += x;
        im[a] += y;
      }
    }
  }
}
