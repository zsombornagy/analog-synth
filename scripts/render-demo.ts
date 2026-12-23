// Renders the demo song to a WAV file, for listening outside the browser.
// Usage: npx vite-node scripts/render-demo.ts out.wav
import { writeFileSync } from 'node:fs';
import { Engine } from '../src/engine/engine';
import { encodeWav } from '../src/engine/wav';
import { DEMOS } from '../src/song/demos';
import { songSeconds } from '../src/song/song';

const sr = 48000;
const song = DEMOS[Number(process.env.SONG ?? 0)].make();
// SONG=n picks a built-in song (0 is First Light).
// SOLO=n renders only instrument n (others silenced); SECONDS=n stops early.
if (process.env.SOLO) song.instruments.forEach((inst, i) => {
  inst.volume = i === Number(process.env.SOLO) ? Math.SQRT1_2 : 0;
  inst.delaySend = inst.reverbSend = 0;
});
const engine = new Engine(sr, song);
// FX='{"reverbDecay":3}' overrides global effects, for A/B tests.
if (process.env.FX) Object.assign(song.fx, JSON.parse(process.env.FX));
engine.bypassMaster = !!process.env.SOLO;
engine.play('song', 0, 0);
const seconds = process.env.SECONDS ? Number(process.env.SECONDS) : songSeconds(song) + 6;
const total = Math.ceil(seconds * sr);
const L = new Float32Array(total);
const R = new Float32Array(total);
const block = 128;
const bl = new Float32Array(block);
const br = new Float32Array(block);
const t0 = performance.now();
for (let pos = 0; pos < total; pos += block) {
  const n = Math.min(block, total - pos);
  engine.render(bl, br, n);
  L.set(bl.subarray(0, n), pos);
  R.set(br.subarray(0, n), pos);
}
const ms = performance.now() - t0;
console.log(`rendered ${seconds.toFixed(1)} s in ${(ms / 1000).toFixed(2)} s (${((ms / 1000 / seconds) * 100).toFixed(0)}% of real time)`);
writeFileSync(process.argv[2] ?? 'demo.wav', encodeWav([L, R], sr));
