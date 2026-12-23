import type { ExportReply, ExportRequest } from '../../engine/protocol';
import { cloneSong, songSeconds } from '../../song/song';
import { store } from '../../state/store';
import { h } from '../dom';
import { download } from '../song-files';
import { openDialog } from './dialog';

const SAMPLE_RATE = 48000;

/** Renders the song in a worker, showing progress. Closing the dialog cancels it. */
export function exportWav() {
  const song = cloneSong(store.song);
  const worker = new Worker(new URL('../../engine/export-worker.ts', import.meta.url), { type: 'module' });
  const bar = h('div', { class: 'progress-fill' });
  let result = 'Export cancelled';

  const close = openDialog('export', 'Rendering to WAV', [
    h('p', null, `"${song.title}", ${Math.round(songSeconds(song))} seconds plus the reverb tail.`),
    h('div', { class: 'progress' }, bar),
  ], {
    closeLabel: 'Cancel',
    onClose: () => {
      worker.terminate();
      store.status(result);
    },
  });

  const finish = (message: string) => {
    result = message;
    close();
  };
  worker.onerror = (e) => finish(`Export failed: ${e.message}`);
  worker.onmessage = ({ data }: MessageEvent<ExportReply>) => {
    if (data.type === 'progress') bar.style.width = `${Math.round(data.value * 100)}%`;
    else if (data.type === 'error') finish(`Export failed: ${data.message}`);
    else {
      download(song.title, data.wav as BlobPart, 'wav', 'audio/wav');
      finish('WAV file ready');
    }
  };
  worker.postMessage({ song, sampleRate: SAMPLE_RATE } satisfies ExportRequest);
}
