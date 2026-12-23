import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/presets/factory';
import { EFFECTS } from '../src/song/types';
import { SONGS } from '../src/songs';

const ROOT = resolve(import.meta.dirname, '..');
const pages = ['README.md', ...readdirSync(resolve(ROOT, 'docs')).filter((f) => f.endsWith('.md')).map((f) => `docs/${f}`)];
const read = (page: string) => readFileSync(resolve(ROOT, page), 'utf8');

/** The anchor GitHub gives a heading. */
const anchor = (heading: string) => heading.toLowerCase().replace(/[^\w\- ]/g, '').replace(/ /g, '-');

const anchorsOf = (page: string) => [...read(page).matchAll(/^#+ (.+)$/gm)].map((m) => anchor(m[1]));

describe('documentation', () => {
  it.each(pages)('%s links only to things that exist', (page) => {
    for (const [, link] of read(page).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [path, heading] = link.split('#');
      const target = path ? join(dirname(page), path) : page;
      expect(existsSync(resolve(ROOT, target)), link).toBe(true);
      if (heading) expect(anchorsOf(target), link).toContain(heading);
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
