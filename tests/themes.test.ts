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
type Eyes = number[][];
/** What is left of red, green and blue for someone who lacks one of the three kinds of cones (Machado and others, 2009). */
const EYES: Record<string, Eyes> = {
  usual: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const light = (hex: string, eyes: Eyes) => {
  const rgb = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255));
  const seen = eyes.map((row) => Math.min(1, Math.max(0, row.reduce((sum, share, i) => sum + share * rgb[i], 0))));
  return seen.reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
};
/** As in the web's accessibility guidelines: 4.5 is enough for text of any size, and 3 for large or bold text. */
const contrast = (a: string, b: string, eyes: Eyes) => {
  const [dark, bright] = [light(a, eyes), light(b, eyes)].sort((x, y) => x - y);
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

  it.each(others.flatMap((id) => Object.keys(EYES).map((eyes) => [id, eyes])))('%s has text that can be read with: %s', (id, eyes) => {
    const notes = ['inst', 'vol', 'fx'].map((c) => `cell-${c}`).concat(Array.from({ length: 8 }, (_, i) => `ic${i}`));
    const pairs: [text: string, on: string, least: number][] = [
      ['ink', 'paper', 4.5], ['ink', 'paper-2', 4.5], ['ink', 'field', 4.5], ['grey', 'paper', 4.5], ['red', 'paper', 3], ['on-page', 'desk', 4.5], ['on-marker', 'marker', 4.5], ['on-yellow', 'yellow', 4.5],
      ['on-solid', 'solid', 4.5], ['on-solid', 'solid-2', 4.5], ['quiet', 'solid', 4.5], ['fresh', 'solid', 4.5], ['on-chosen', 'chosen', 4.5], ['on-key', 'key', 4.5],
      ...notes.flatMap((note) => [[note, 'list', 4.5], [note, 'bar', 4.5], [note, 'marker', 3]] as [string, string, number][]),
    ];
    for (const colours of palettes(id)) {
      const poor = pairs.map(([text, on, least]) => ({ pair: `${text} on ${on}`, is: +contrast(colours[`--${text}`], colours[`--${on}`], EYES[eyes]).toFixed(1), least: eyes === 'usual' ? least : least * 0.93 }));
      expect(poor.filter(({ is, least }) => is < least)).toEqual([]);
    }
  });
});
