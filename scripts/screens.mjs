// Drives the app in headless Chromium: checks for errors and takes screenshots.
// Usage: node scripts/screens.mjs <url> <outdir>
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'docs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
await page.goto(url);
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/power.png` });
await page.click('.power-btn');
await page.waitForTimeout(800);
await page.keyboard.press('Space');
await page.waitForTimeout(Number(process.env.WAIT ?? 15000));
await page.screenshot({ path: `${out}/tracker.png` });
await page.keyboard.press('F2');
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/synth.png` });
await page.click('.inst-row:nth-child(5)');
await page.waitForTimeout(300);
await page.screenshot({ path: `${out}/drums.png` });
await page.keyboard.press('F3');
await page.waitForTimeout(800);
await page.screenshot({ path: `${out}/mixer.png` });
const voices = await page.textContent('.voices');
console.log('voices label:', voices);
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
