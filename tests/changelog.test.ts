import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseChangelog, releaseHtml } from '../src/changelog';

const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };

describe('version and changelog', () => {
  const releases = parseChangelog(changelog);

  it('the newest changelog entry is the version in package.json', () => {
    expect(releases[0]?.version).toBe(pkg.version);
  });

  it('versions go down and dates never go up, entry by entry', () => {
    const num = (v: string) => v.split('.').reduce((a, n) => a * 1000 + Number(n), 0);
    for (let i = 1; i < releases.length; i++) {
      expect(num(releases[i].version)).toBeLessThan(num(releases[i - 1].version));
      expect(releases[i].date <= releases[i - 1].date).toBe(true);
    }
  });

  it('every heading parses, and every entry says something', () => {
    const headings = changelog.match(/^## .*/gm) ?? [];
    expect(releases.length).toBe(headings.length);
    for (const r of releases) expect(r.body.length).toBeGreaterThan(10);
  });

  it('renders bullets, wrapped lines, bold and code, and escapes HTML', () => {
    const html = releaseHtml('Intro <b>\n\n- one **bold**\n  wrapped\n- `code` & more');
    expect(html).toBe('<p>Intro &lt;b&gt;</p><ul><li>one <b>bold</b> wrapped</li><li><code>code</code> &amp; more</li></ul>');
  });
});
