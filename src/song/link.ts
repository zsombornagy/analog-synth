// Share links: the whole song in the address, compacted, deflated and base64url-encoded.

import { packSong, unpackSong } from './pack';
import type { Song } from './types';

async function through(bytes: BlobPart, transform: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Blob([bytes]).stream().pipeThrough(transform);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function toBase64Url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const fromBase64Url = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

/** Leaves out the sounds kept for switching back to other machines, to keep the link short. */
export async function encodeSong(song: Song): Promise<string> {
  const heard = { ...song, instruments: song.instruments.map(({ shelf, ...inst }) => inst) };
  return toBase64Url(await through(JSON.stringify(packSong(heard)), new CompressionStream('deflate-raw')));
}

/** Reads a song back. Throws if the text is not one. */
export async function decodeSong(text: string): Promise<Song> {
  const bytes = await through(fromBase64Url(text) as BlobPart, new DecompressionStream('deflate-raw'));
  return unpackSong(JSON.parse(new TextDecoder().decode(bytes)));
}
