declare const __APP_VERSION__: string;
declare const __BUILD_COMMIT__: string;

/** Set from package.json at build time; see CHANGELOG.md. */
export const VERSION = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
export const COMMIT = typeof __BUILD_COMMIT__ === 'string' ? __BUILD_COMMIT__ : '';

export interface Release {
  version: string;
  date: string;
  /** Markdown body: bullet points, possibly wrapped over several lines. */
  body: string;
}

/** Splits the changelog into releases, newest first. Headings read "## 1.2.3 — 2026-12-23". */
export function parseChangelog(md: string): Release[] {
  const out: Release[] = [];
  const parts = md.split(/^## /m).slice(1);
  for (const part of parts) {
    const nl = part.indexOf('\n');
    const head = (nl < 0 ? part : part.slice(0, nl)).trim();
    const m = /^(\d+\.\d+\.\d+)\s+[—-]\s+(\d{4}-\d{2}-\d{2})$/.exec(head);
    if (!m) continue;
    out.push({ version: m[1], date: m[2], body: nl < 0 ? '' : part.slice(nl + 1).trim() });
  }
  return out;
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s: string) =>
  esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/`(.+?)`/g, '<code>$1</code>');

/** Renders a release body (bullets and paragraphs) to HTML. */
export function releaseHtml(body: string): string {
  const blocks: string[] = [];
  let items: string[] = [];
  let para: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push(`<p>${inline(para.join(' '))}</p>`);
    para = [];
  };
  const flushList = () => {
    if (items.length) blocks.push(`<ul>${items.map((i) => `<li>${inline(i)}</li>`).join('')}</ul>`);
    items = [];
  };
  for (const raw of body.split('\n')) {
    const line = raw.trimEnd();
    if (/^\s*- /.test(line)) {
      flushPara();
      items.push(line.replace(/^\s*- /, ''));
    } else if (/^\s+\S/.test(line) && items.length) {
      items[items.length - 1] += ` ${line.trim()}`;
    } else if (line.trim() === '') {
      flushPara();
      flushList();
    } else {
      flushList();
      para.push(line.trim());
    }
  }
  flushPara();
  flushList();
  return blocks.join('');
}
