// Opens the app in a headless browser on its own dev server, for the smoke test and the screenshots.
import { chromium } from 'playwright';
import { createServer } from 'vite';

/**
 * Calls fn with a function that opens the app on a new page, each with its own storage.
 * Fails if any of them logged an error. The browser is Chromium unless another one of Playwright's is given.
 */
export async function withApp(fn, kind = chromium) {
  const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
  await server.listen();
  const url = server.resolvedUrls.local[0];
  const browser = await kind.launch(kind === chromium ? { args: ['--autoplay-policy=no-user-gesture-required'] } : {});
  const errors = [];
  const open = async (options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('dialog', (d) => d.accept());
    await page.goto(url);
    await page.waitForSelector('.power-btn');
    return page;
  };
  try {
    await fn(open, url);
  } finally {
    await browser.close();
    await server.close();
  }
  if (errors.length) throw new Error(`The page logged errors:\n${errors.join('\n')}`);
}

export async function powerOn(page) {
  await page.click('.power-btn');
  await page.waitForSelector('.power', { state: 'detached' });
}

/** Opens a built-in song. */
export async function loadSong(page, title, tape = 'Demo tape') {
  await page.click('.menu >> text=Songs');
  await page.click(`.cassette:has-text("${tape}")`);
  await page.click(`.song:has-text("${title}")`);
}
