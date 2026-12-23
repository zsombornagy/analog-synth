/// <reference lib="webworker" />
// Renders a whole song to a WAV file off the main thread, with the same engine the
// audio worklet runs, so the file sounds exactly like playback.

import { renderSong } from './offline';
import type { ExportReply, ExportRequest } from './protocol';
import { encodeWav } from './wav';

const worker = self as unknown as DedicatedWorkerGlobalScope;
const reply = (m: ExportReply, transfer: Transferable[] = []) => worker.postMessage(m, transfer);

worker.onmessage = (e: MessageEvent<ExportRequest>) => {
  try {
    const { song, sampleRate } = e.data;
    let reported = 0;
    const channels = renderSong(song, sampleRate, (value) => {
      if (value - reported < 0.01) return;
      reported = value;
      reply({ type: 'progress', value });
    });
    const wav = encodeWav(channels, sampleRate);
    reply({ type: 'done', wav }, [wav.buffer]);
  } catch (err) {
    reply({ type: 'error', message: String(err) });
  }
};
