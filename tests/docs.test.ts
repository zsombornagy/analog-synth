import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/presets/factory';
import { EFFECTS } from '../src/song/types';
import { SONGS } from '../src/songs';

const ROOT = resolve(import.meta.dirname, '..');
const pages = ['README.md', ...readdirSync(resolve(ROOT, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
const read = (page: string) => readFileSync(resolve(ROOT, page), 'utf8');

/** The anchor GitHub gives a heading. */
const anchor = (heading: string) => heading.toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-');

describe('documentation', () => {
  it.each(pages)('%s links only to things that exist', (page) => {
    const text = read(page);
    const anchors = [...text.matchAll(/^#+ (.+)$/gm)].map((m) => `#${anchor(m[1])}`);
    for (const [, link] of text.matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      if (link.startsWith('#')) expect(anchors).toContain(link);
      else expect(existsSync(resolve(ROOT, dirname(page), link)), link).toBe(true);
    }
  });

  it('counts the presets and names every song', () => {
    const readme = read('README.md');
    expect(readme).toContain(`${PRESETS.length} presets`);
    for (const { title } of SONGS) expect(readme).toContain(title);
  });

  it('explains every effect', () => {
    const guide = read('docs/writing-music.md');
    for (const { usage } of EFFECTS) expect(guide).toContain(`\`${usage}\``);
  });
});
