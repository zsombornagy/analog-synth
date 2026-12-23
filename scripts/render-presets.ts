// Renders every preset playing a short phrase, one WAV each, for listening or scoring.
// Usage: npx vite-node scripts/render-presets.ts <outdir> [name filter]
import { mkdirSync, writeFileSync } from 'node:fs';
import { Engine } from '../src/engine/engine';
import { encodeWav } from '../src/engine/wav';
import { parseNote } from '../src/song/notes';
import { PRESETS } from '../src/song/presets';
import { instrumentFromPreset } from '../src/song/song';
import { NOTE_OFF, defaultFx, emptyPattern, type Song } from '../src/song/types';

const out = process.argv[2] ?? 'presets';
const filter = process.argv[3] ?? '';
mkdirSync(out, { recursive: true });
const sr = 48000;

function phrase(category: string, kind: string): Song {
  const p = emptyPattern(4, 64);
  const put = (r: number, t: number, n: string | number) => {
    p.cells[r][t].note = typeof n === 'number' ? n : parseNote(n);
    p.cells[r][t].inst = 0;
  };
  if (kind === 'drums') {
    for (let bar = 0; bar < 4; bar++) {
      const r = bar * 16;
      put(r, 0, 'C-4'); put(r + 10, 0, 'C-4'); put(r + 4, 1, 'D-4'); put(r + 12, 1, 'D#4');
      for (let i = 0; i < 16; i += 2) put(r + i, 2, i === 14 ? 'F#4' : 'E-4');
    }
    put(56, 3, 'A-4'); put(58, 3, 'G-4'); put(60, 3, 'F-4'); put(62, 3, 'C#4');
  } else if (category === 'Pads' || category === 'Atmosphere' || category === 'Brass') {
    const chords = [['D-3', 'F-3', 'A-3', 'E-4'], ['A#2', 'F-3', 'A-3', 'D-4'], ['F-3', 'A-3', 'C-4', 'G-4'], ['C-3', 'G-3', 'D-4', 'E-4']];
    chords.forEach((c, bar) => c.forEach((n, t) => put(bar * 16, t, n)));
    for (let t = 0; t < 4; t++) p.cells[60][t].note = NOTE_OFF;
  } else if (category === 'Bass') {
    const roots = ['D-2', 'A#1', 'F-2', 'C-2'];
    roots.forEach((n, bar) => {
      const r = bar * 16, m = parseNote(n);
      put(r, 0, m); p.cells[r + 5][0].note = NOTE_OFF; put(r + 6, 0, m + 12); put(r + 8, 0, m); p.cells[r + 11][0].note = NOTE_OFF; put(r + 12, 0, m); put(r + 14, 0, m + 7);
    });
  } else if (category === 'Leads') {
    const mel: [number, string][] = [[0, 'A-4'], [8, 'C-5'], [12, 'D-5'], [16, 'F-5'], [26, 'E-5'], [28, 'D-5'], [32, 'C-5'], [40, 'A-4'], [44, 'C-5'], [48, 'G-4']];
    mel.forEach(([r, n]) => put(r, 0, n));
    p.cells[60][0].note = NOTE_OFF;
  } else {
    const tones = [['D-4', 'F-4', 'A-4', 'E-5'], ['A#3', 'D-4', 'F-4', 'A-4'], ['C-4', 'F-4', 'A-4', 'G-5'], ['C-4', 'G-4', 'D-5', 'E-5']];
    const steps = [0, 2, 1, 3, 2, 1, 3, 2];
    tones.forEach((tn, bar) => { for (let i = 0; i < 16; i += 2) put(bar * 16 + i, 0, tn[steps[i / 2]]); });
  }
  return {
    version: 1, title: 'x', bpm: 88, lpb: 4, tpr: 6,
    tracks: Array.from({ length: 4 }, (_, i) => ({ name: `T${i}`, mute: false, solo: false })),
    instruments: [], patterns: [p], order: [0], fx: defaultFx(),
  };
}

for (const preset of PRESETS) {
  if (filter && !preset.name.toLowerCase().includes(filter.toLowerCase())) continue;
  const song = phrase(preset.category, preset.kind);
  song.instruments = [instrumentFromPreset(preset)];
  // OVERRIDE='{"cutoff":900}' tweaks the patch, TAG names the variant, for A/B tests.
  if (process.env.OVERRIDE) Object.assign(song.instruments[0].patch, JSON.parse(process.env.OVERRIDE));
  const engine = new Engine(sr, song);
  engine.play('pattern', 0, 0);
  const seconds = (64 * 60) / (88 * 4) + 4;
  const n = Math.ceil(seconds * sr);
  const L = new Float32Array(n), R = new Float32Array(n);
  const bl = new Float32Array(128), br = new Float32Array(128);
  const stopAt = Math.ceil(((64 * 60) / (88 * 4)) * sr);
  for (let pos = 0; pos < n; pos += 128) {
    if (pos >= stopAt && engine.seq.playing) engine.stop();
    const k = Math.min(128, n - pos);
    engine.render(bl, br, k);
    L.set(bl.subarray(0, k), pos); R.set(br.subarray(0, k), pos);
  }
  const file = `${out}/${preset.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}${process.env.TAG ? '-' + process.env.TAG : ''}.wav`;
  writeFileSync(file, encodeWav([L, R], sr));
}
console.log('done');
