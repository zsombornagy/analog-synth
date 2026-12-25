import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (file: string) => readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8');
const ids = [...read('ui/themes.ts').matchAll(/\{ id: '(\w+)'/g)].map((m) => m[1]);
const others = ids.slice(1);

/** The variables in every block that belongs to a theme: the first, and after it what changes on a dark computer. */
function palettes(id: string): Record<string, string>[] {
  const css = id === 'magazine' ? read('styles/tokens.css') : read(`styles/themes/${id}.css`);
  const blocks = [...css.matchAll(new RegExp(`(?:^|\\n) *\\[data-theme='${id}'\\] \\{([^}]*)\\}`, 'g'))].map((m) => Object.fromEntries([...m[1].matchAll(/(--[\w-]+): ([^;]+);/g)].map((v) => [v[1], v[2]])));
  return blocks.map((block) => ({ ...blocks[0], ...block }));
}

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const light = (hex: string) => [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255)).reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
/** As in the web's accessibility guidelines: 4.5 is enough for text of any size, and 3 for large or bold text. */
const contrast = (a: string, b: string) => {
  const [dark, bright] = [light(a), light(b)].sort((x, y) => x - y);
  return (bright + 0.05) / (dark + 0.05);
};

describe('themes', () => {
  it('each have a stylesheet that is loaded', () => {
    expect(others.length).toBeGreaterThan(1);
    for (const id of others) {
      expect(existsSync(new URL(`../src/styles/themes/${id}.css`, import.meta.url)), id).toBe(true);
      expect(read('styles/index.css')).toContain(`./themes/${id}.css`);
    }
  });

  it.each(others)('%s sets everything that the magazine does', (id) => {
    // Only the magazine has scissors and dots.
    const needed = Object.keys(palettes('magazine')[0]).filter((name) => !/^--(snip|cut-shadow|dots)/.test(name));
    expect(needed.filter((name) => !(name in palettes(id)[0]))).toEqual([]);
  });

  it.each(others)('%s has text that can be read', (id) => {
    const notes = ['inst', 'vol', 'fx'].map((c) => `cell-${c}`).concat(Array.from({ length: 8 }, (_, i) => `ic${i}`));
    const pairs: [text: string, on: string, least: number][] = [
      ['ink', 'paper', 4.5], ['ink', 'paper-2', 4.5], ['ink', 'field', 4.5], ['grey', 'paper', 4.5], ['red', 'paper', 3], ['on-page', 'desk', 4.5], ['on-marker', 'marker', 4.5], ['on-yellow', 'yellow', 4.5],
      ['on-solid', 'solid', 4.5], ['on-solid', 'solid-2', 4.5], ['quiet', 'solid', 4.5], ['fresh', 'solid', 4.5], ['on-chosen', 'chosen', 4.5], ['on-key', 'key', 4.5],
      ...notes.flatMap((note) => [[note, 'list', 4.5], [note, 'bar', 4.5], [note, 'marker', 3]] as [string, string, number][]),
    ];
    for (const colours of palettes(id)) {
      const poor = pairs.map(([text, on, least]) => ({ pair: `${text} on ${on}`, is: +contrast(colours[`--${text}`], colours[`--${on}`]).toFixed(1), least }));
      expect(poor.filter(({ is, least }) => is < least)).toEqual([]);
    }
  });
});
