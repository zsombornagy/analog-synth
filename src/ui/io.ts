import type { RenderReply, RenderRequest } from '../engine/render-worker';
import { cloneSong, songSeconds, validateSong } from '../song/song';
import type { Song } from '../song/types';
import { h } from './dom';
import { store } from './store';

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'song';

function download(data: BlobPart, name: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const a = h('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function saveSongFile() {
  download(JSON.stringify(store.song, null, 0), `${slug(store.song.title)}.afterglow.json`, 'application/json');
  store.status('Saved the song as a file');
}

export function openSongFile() {
  const input = h('input', { type: 'file', accept: '.json,application/json' });
  input.addEventListener('change', async () => {
    const file = input.files?.[0];
    if (!file) return;
    try {
      const song = validateSong(JSON.parse(await file.text()));
      store.replaceSong(song, `Opened ${song.title}`);
    } catch (err) {
      store.status(`Could not open that file: ${(err as Error).message}`);
    }
  });
  input.click();
}

// ── Share links: the song, deflated and base64url-encoded in the address ─
async function deflate(text: string): Promise<Uint8Array> {
  const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function inflate(bytes: Uint8Array): Promise<string> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

const toB64 = (b: Uint8Array) => {
  let s = '';
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Patterns written as compact arrays, so links stay short. */
function compact(song: Song): unknown {
  return {
    ...song,
    patterns: song.patterns.map((p) => ({
      n: p.name,
      r: p.rows,
      c: p.cells.map((row) => row.map((c) => (c.note === -1 && c.inst === -1 && c.vol === -1 && !c.fx ? 0 : [c.note, c.inst, c.vol, c.fx, c.param]))),
    })),
  };
}

function expand(data: { patterns: { n: string; r: number; c: (0 | [number, number, number, string, number])[][] }[] }): unknown {
  return {
    ...data,
    patterns: data.patterns.map((p) => ({
      name: p.n,
      rows: p.r,
      cells: p.c.map((row) => row.map((c) => (c === 0 ? { note: -1, inst: -1, vol: -1, fx: '', param: 0 } : { note: c[0], inst: c[1], vol: c[2], fx: c[3], param: c[4] }))),
    })),
  };
}

export async function shareLink() {
  const bytes = await deflate(JSON.stringify(compact(store.song)));
  const url = `${location.origin}${location.pathname}#song=${toB64(bytes)}`;
  try {
    await navigator.clipboard.writeText(url);
    store.status(`Link copied (${Math.round(url.length / 1024)} KB). Anyone opening it hears this song.`);
  } catch {
    prompt('Copy this link', url);
  }
}

export async function songFromLink(): Promise<Song | null> {
  const m = /#song=([\w-]+)/.exec(location.hash);
  if (!m) return null;
  try {
    const text = await inflate(fromB64(m[1]));
    return validateSong(expand(JSON.parse(text)));
  } catch {
    return null;
  }
}

// ── WAV export in a worker ───────────────────────────────────────────────
export function exportWav() {
  const song = cloneSong(store.song);
  const seconds = songSeconds(song);
  const bar = h('div', { class: 'progress-fill' });
  const cancel = h('button', { class: 'btn' }, 'Cancel');
  const dialog = h(
    'div',
    { class: 'modal-back' },
    h('div', { class: 'modal' },
      h('h3', null, 'Rendering to WAV'),
      h('p', null, `"${song.title}", ${Math.round(seconds)} seconds plus the reverb tail.`),
      h('div', { class: 'progress' }, bar),
      cancel,
    ),
  );
  document.body.append(dialog);
  const worker = new Worker(new URL('../engine/render-worker.ts', import.meta.url), { type: 'module' });
  const done = () => {
    worker.terminate();
    dialog.remove();
  };
  cancel.addEventListener('click', () => {
    done();
    store.status('Export cancelled');
  });
  worker.onmessage = (e: MessageEvent<RenderReply>) => {
    const m = e.data;
    if (m.type === 'progress') bar.style.width = `${Math.round(m.value * 100)}%`;
    else if (m.type === 'done') {
      download(m.wav as BlobPart, `${slug(song.title)}.wav`, 'audio/wav');
      done();
      store.status('WAV file ready');
    } else {
      done();
      store.status(`Export failed: ${m.message}`);
    }
  };
  worker.postMessage({ song, sampleRate: 48000, tail: 6, loops: 1 } satisfies RenderRequest);
}
