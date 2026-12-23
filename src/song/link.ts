// Share links: the whole song in the address, compacted, deflated and base64url-encoded.

import { validateSong } from './song';
import { emptyCell, isEmptyCell, type Cell, type Song } from './types';

/** 0 for an empty cell, else [note, instrument, volume, effect, parameter]. */
type CompactCell = 0 | [number, number, number, string, number];
interface CompactPattern {
  n: string;
  r: number;
  c: CompactCell[][];
}

const packCell = (c: Cell): CompactCell => (isEmptyCell(c) ? 0 : [c.note, c.inst, c.vol, c.fx, c.param]);

function unpackCell(c: CompactCell): Cell {
  if (c === 0) return emptyCell();
  const [note, inst, vol, fx, param] = c;
  return { note, inst, vol, fx, param };
}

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

export async function encodeSong(song: Song): Promise<string> {
  const patterns = song.patterns.map((p): CompactPattern => ({ n: p.name, r: p.rows, c: p.cells.map((row) => row.map(packCell)) }));
  return toBase64Url(await through(JSON.stringify({ ...song, patterns }), new CompressionStream('deflate-raw')));
}

/** Reads a song back. Throws if the text is not one. */
export async function decodeSong(text: string): Promise<Song> {
  const bytes = await through(fromBase64Url(text) as BlobPart, new DecompressionStream('deflate-raw'));
  const data = JSON.parse(new TextDecoder().decode(bytes)) as { patterns: CompactPattern[] };
  const patterns = data.patterns.map((p) => ({ name: p.n, rows: p.r, cells: p.c.map((row) => row.map(unpackCell)) }));
  return validateSong({ ...data, patterns });
}
