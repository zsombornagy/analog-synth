import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { PRESETS } from '../src/presets/factory';
import { barOf, meterOf, type MeterId } from '../src/song/meter';
import { MODELS } from '../src/song/params';
import { centsOf } from '../src/song/tuning';
import { EFFECTS } from '../src/song/types';
import { TAPES } from '../src/songs';
import { MOODS } from '../src/songs/generate/moods';
import { RHYTHMS } from '../src/songs/generate/rhythms';
import { GENERATOR, makePlan, newRecipe } from '../src/songs/generate/plan';

const ROOT = resolve(import.meta.dirname, '..');
const pages = ['README.md', ...['docs', 'docs/originals'].flatMap((dir) => readdirSync(resolve(ROOT, dir)).filter((f) => f.endsWith('.md')).map((f) => `${dir}/${f}`))];
const read = (page: string) => readFileSync(resolve(ROOT, page), 'utf8');

/** The anchor GitHub gives a heading. */
const anchor = (heading: string) => heading.toLowerCase().replace(/[^\p{L}\p{N}_\- ]/gu, '').replace(/ /g, '-');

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

  it('counts the presets and names every song that is shown', () => {
    const readme = read('README.md');
    expect(readme).toContain(`${PRESETS.length} presets`);
    for (const { hidden, songs } of TAPES) for (const { title } of songs) expect(readme.includes(title), title).toBe(!hidden);
  });

  it('explains every sound that follows a record, on the page of its original', () => {
    const page = read('docs/originals/README.md').split('## Sounds from known records')[1].split('\n## ')[0];
    const rows = [...page.matchAll(/^\| .+? \| \*(.+?)\* \| \[(.+?)\]\((.+?)#/gm)];
    expect(rows.length).toBe(11);
    for (const [, name, machine, original] of rows) {
      const preset = PRESETS.find((p) => p.name === name);
      expect(preset && MODELS[preset.patch.model].name, name).toBe(machine);
      expect(read(`docs/originals/${original}`)).toContain(`*${name}*`);
    }
  });

  it('credits every photo of an original, where it is shown and in the list', () => {
    const photos = readdirSync(resolve(ROOT, 'docs/originals/photos'));
    const shown = pages.filter((p) => p.startsWith('docs/originals/') && !p.endsWith('README.md')).map(read).join('\n');
    for (const photo of photos) {
      const caption = shown.split(`(photos/${photo})`)[1]?.trim().split('\n')[0];
      expect(caption, photo).toMatch(/^\*.*(Photo|photo): \[.+\]\(https:\/\/commons\.wikimedia\.org\/.+(creativecommons\.org|public domain)/);
      const [page] = caption!.match(/https:\/\/commons\.wikimedia\.org\/wiki\/[^\s]+?(?=\))/)!;
      expect(read('docs/originals/README.md'), photo).toContain(page);
    }
  });

  it('describes the example of a generated song as it is written now', () => {
    const page = read('docs/generated-songs.md');
    const plan = makePlan(newRecipe(25));
    expect(page).toContain(`version ${GENERATOR} of the generator`);
    expect(page).toContain(`${plan.title}, an invented word`);
    expect(page).toContain(`${plan.style.name}, *${plan.mood.name}*`);
    expect(page).toContain(`${plan.bpm} BPM, no swing`);
    expect(page).toContain(plan.sections.map((s) => s.name).join(', '));
  });

  it('lists the chords and rhythms that the generator has', () => {
    const page = read('docs/chords-and-melodies.md');
    expect(page).toContain(`version ${GENERATOR} of the generator`);
    const names = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    for (const { name, label, family, scale, main, other } of MOODS) {
      const list = (progressions: number[][]) => progressions.map((steps) => steps.join(' ')).join('<br>');
      if (family !== 'familiar') {
        expect(page).toContain(`| **${label}** | ${list(main)} | ${list(other)} |`);
        continue;
      }
      // All of them in A or C.
      const home = scale[2] === 3 ? 9 : 0;
      const chord = (step: number) => {
        const [root, third] = [step - 1, step + 1].map((i) => scale[i % 7] + 12 * Math.floor(i / 7));
        return names[(home + root) % 12] + (third - root === 3 ? 'm' : '');
      };
      const cell = (list: number[][]) => list.map((steps) => steps.map(chord).join(' ')).join('<br>');
      expect(page).toContain(`| **${name}** | ${cell(main)} | ${cell(other)} |`);
    }
    const rhythm = (drawn: string) => [...drawn.replace(' | ', '').matchAll(/X-*/g)].map((n) => [n.index, n[0].length]);
    expect([...page.matchAll(/^ ?\d+  ([X.-]{16} \| [X.-]{16})$/gm)].map((m) => rhythm(m[1]))).toEqual(RHYTHMS['4/4']);
    const others = [...page.matchAll(/^(\d\/\d) {3}([X.-]+ \| [X.-]+)$/gm)];
    expect(others).toHaveLength(3);
    for (const [, meter, drawn] of others) {
      expect(RHYTHMS[meter as MeterId], meter).toContainEqual(rhythm(drawn));
      expect(drawn.length - 3, meter).toBe(2 * barOf(meterOf({ meter: meter as MeterId })));
    }
  });

  it('lists the notes of every scale and the numbers of every tuning', () => {
    const page = read('docs/generated-songs.md');
    const names = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
    for (const { name, label, family, scale, tuning, bpm } of MOODS) {
      const cents = centsOf(tuning ? { id: tuning, key: 0 } : undefined);
      if (family === 'familiar') expect(page).toMatch(new RegExp(`\\| \\*\\*${name}\\*\\* \\| ${label}.* \\| ${bpm.join('–')} \\|`));
      else expect(page).toContain(`| **${label}** | ${scale.map((s) => (cents ? s * 100 + cents[s] : names[s])).join(' ')} |`);
    }
  });

  it('explains every effect', () => {
    const guide = read('docs/writing-music.md');
    for (const { usage } of EFFECTS) expect(guide).toContain(`\`${usage}\``);
  });
});
