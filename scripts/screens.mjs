// Takes the README's screenshots.
// Usage: npm run screens [-- outdir]
import { loadSong, powerOn, withApp } from './browser.mjs';

const out = process.argv[2] ?? 'docs/images';

await withApp(async (open) => {
  const page = await open({ deviceScaleFactor: 2 });
  const shot = (name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 });
  const instrument = (name) => page.click(`.inst-row:has-text("${name}")`);
  await page.waitForTimeout(400);
  await shot('power');
  await powerOn(page);

  // The tracker, playing the busiest pattern.
  await page.click('.order-slot[data-pos="4"]');
  await page.keyboard.press('Space');
  await page.waitForFunction(() => / · 1[89A-F]$/.test(document.querySelector('.pos').textContent));
  await shot('tracker');

  await page.keyboard.press('F2');
  for (const [name, file] of [['Rain City Brass', 'synth'], ['Horizon Arp', 'synth-horizon'], ['Deep Machine', 'drums']]) {
    await instrument(name);
    await page.waitForTimeout(400);
    await shot(file);
  }
  await page.keyboard.press('F3');
  await page.waitForTimeout(600);
  await shot('mixer');
  await page.keyboard.press('Space');

  await loadSong(page, "Nobody's Frequency");
  await page.click('.menu >> text=Demos');
  await page.waitForTimeout(200);
  await shot('songs');
});
