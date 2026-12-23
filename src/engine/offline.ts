import { songSeconds } from '../song/song';
import type { Song } from '../song/types';
import { Engine } from './engine';

/** How long echoes and reverb ring on after the last row. */
export const TAIL_SECONDS = 6;

const BLOCK = 512;

/** Renders the next `seconds` of an engine's output, faster than real time. */
export function renderSeconds(engine: Engine, seconds: number, onBlock?: (rendered: number, total: number) => void): [Float32Array, Float32Array] {
  const total = Math.ceil(seconds * engine.sr);
  const L = new Float32Array(total);
  const R = new Float32Array(total);
  for (let pos = 0; pos < total; pos += BLOCK) {
    onBlock?.(pos, total);
    const n = Math.min(BLOCK, total - pos);
    engine.render(L.subarray(pos, pos + n), R.subarray(pos, pos + n), n);
  }
  return [L, R];
}

/** Plays a song through once and lets it ring out: the same samples playback would give. */
export function renderSong(song: Song, sampleRate: number, onProgress?: (fraction: number) => void): [Float32Array, Float32Array] {
  const engine = new Engine(sampleRate, song);
  const playing = songSeconds(song);
  engine.play('song', 0, 0);
  return renderSeconds(engine, playing + TAIL_SECONDS, (pos, total) => {
    if (engine.seq.playing && pos >= playing * sampleRate) engine.stop();
    onProgress?.(pos / total);
  });
}
