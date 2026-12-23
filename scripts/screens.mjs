// Drives the app in headless Chromium, fails on page errors, and takes the README screenshots.
// Usage: npm run dev, then: node scripts/screens.mjs [url] [outdir]
import { chromium } from 'playwright';

const url = process.argv[2] ?? 'http://localhost:5173/';
const out = process.argv[3] ?? 'docs';
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && errors.push(`console: ${m.text()}`));
const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 });

await page.goto(url);
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.waitForTimeout(600);
await shot('power');
await page.click('.power-btn');
await page.waitForTimeout(800);

// The tracker, playing the busiest pattern.
await page.click('.order-slot[data-pos="4"]');
await page.keyboard.press('Space');
await page.waitForTimeout(5200);
await shot('tracker');

// Synth panels: the brass (Cinema) and the pad (Colossus).
await page.click('.inst-row:nth-child(4)');
await page.keyboard.press('F2');
await page.waitForTimeout(700);
await shot('synth');
await page.click('.inst-row:nth-child(3)');
await page.waitForTimeout(500);
await shot('synth-horizon');
await page.click('.inst-row:nth-child(5)');
await page.waitForTimeout(500);
await shot('drums');
await page.keyboard.press('F3');
await page.waitForTimeout(900);
await shot('mixer');
await page.keyboard.press('Space');
console.log(errors.length ? errors.join('\n') : 'no errors');
await browser.close();
process.exit(errors.length ? 1 : 0);
