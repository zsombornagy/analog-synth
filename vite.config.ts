import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

// Version stamp shown in the app, so you can tell which build you're looking at.
const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };
const git = (cmd: string) => {
  try {
    return execSync(`git ${cmd}`, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return '';
  }
};
const commit = (git('rev-parse --short HEAD') || 'unknown') + (git('status --porcelain') ? '-dev' : '');

export default defineConfig({
  // Relative base so the build works on GitHub Pages under /<repo>/.
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_COMMIT__: JSON.stringify(commit),
    __PREVIEW__: JSON.stringify(!!process.env.PREVIEW),
  },
  build: {
    target: 'es2022',
  },
  worker: {
    format: 'es',
  },
  test: {
    environment: 'node',
    // Some tests render whole songs offline.
    testTimeout: 30000,
  },
});
