/// <reference lib="webworker" />
// Renders a whole song to a WAV file off the main thread, with the same engine the
// audio worklet runs, so the file sounds exactly like playback.

import type { Song } from '../song/types';
import { songSeconds } from '../song/song';
import { Engine } from './engine';
import { encodeWav } from './wav';

export type RenderRequest = { song: Song; sampleRate: number; tail: number; loops: number };
export type RenderReply = { type: 'progress'; value: number } | { type: 'done'; wav: Uint8Array } | { type: 'error'; message: string };

self.onmessage = (e: MessageEvent<RenderRequest>) => {
  try {
    const { song, sampleRate, tail, loops } = e.data;
    const engine = new Engine(sampleRate, song);
    engine.play('song', 0, 0);
    const playSeconds = songSeconds(song) * loops;
    const total = Math.ceil((playSeconds + tail) * sampleRate);
    const stopAt = Math.ceil(playSeconds * sampleRate);
    const L = new Float32Array(total);
    const R = new Float32Array(total);
    const block = 512;
    const bl = new Float32Array(block);
    const br = new Float32Array(block);
    let lastReport = 0;
    for (let pos = 0; pos < total; pos += block) {
      if (pos >= stopAt && engine.seq.playing) engine.stop();
      const n = Math.min(block, total - pos);
      engine.render(bl, br, n);
      L.set(bl.subarray(0, n), pos);
      R.set(br.subarray(0, n), pos);
      if (pos - lastReport > sampleRate) {
        lastReport = pos;
        postMessage({ type: 'progress', value: pos / total } satisfies RenderReply);
      }
    }
    const wav = encodeWav([L, R], sampleRate);
    (self as unknown as Worker).postMessage({ type: 'done', wav } satisfies RenderReply, [wav.buffer]);
  } catch (err) {
    postMessage({ type: 'error', message: String(err) } satisfies RenderReply);
  }
};
