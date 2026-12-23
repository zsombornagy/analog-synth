import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { expect, it } from 'vitest';

// The layers described in docs/architecture.md: what each folder of src/ may import from.
const LAYERS: Record<string, string[]> = {
  song: [],
  engine: ['song'],
  presets: ['song'],
  songs: ['song', 'presets'],
  audio: ['song', 'engine'],
  state: ['song', 'songs', 'engine', 'audio'],
  ui: ['song', 'engine', 'presets', 'songs', 'audio', 'state'],
};

const SRC = resolve(import.meta.dirname, '../src');
const layerOf = (file: string) => relative(SRC, file).split('/')[0];

it.each(Object.entries(LAYERS))('%s imports only from the layers below it', (layer, allowed) => {
  const files = readdirSync(join(SRC, layer), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts'));
  expect(files.length).toBeGreaterThan(0);
  for (const file of files) {
    const path = join(SRC, layer, file);
    const imports = [...readFileSync(path, 'utf8').matchAll(/from '(\.[^']+)'/g)].map((m) => resolve(dirname(path), m[1]));
    const layers = imports.map(layerOf).filter((l) => l in LAYERS && l !== layer);
    expect(layers.filter((l) => !allowed.includes(l)), `${layer}/${file}`).toEqual([]);
  }
});
