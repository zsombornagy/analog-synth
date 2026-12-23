import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

// Other companies' product names belong in the README, as credit, and not in the app.
const BRANDS = /yamaha|cs-?80|sequential circuits|prophet|oberheim|ob-?xa|roland|juno|jupiter|moog/i;

const root = resolve(import.meta.dirname, '..');

it('the app does not show the names of the instruments that inspired it', () => {
  const sources = readdirSync(resolve(root, 'src'), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts')).map((f) => `src/${f}`);
  expect(sources.length).toBeGreaterThan(0);
  // What's new shows the changelog.
  for (const file of [...sources, 'index.html', 'CHANGELOG.md']) {
    expect(readFileSync(resolve(root, file), 'utf8').match(BRANDS)?.[0], file).toBeUndefined();
  }
});
