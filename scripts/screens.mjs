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

  // Four phones side by side, laid out on a page of their own.
  const phone = await open({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const screens = [];
  const snap = async () => screens.push((await phone.screenshot()).toString('base64'));
  await phone.waitForTimeout(400);
  await snap();
  await powerOn(phone);
  await phone.tap('.order-slot[data-pos="4"]');
  await phone.tap('.play');
  await phone.waitForFunction(() => / · 1[89A-F]$/.test(document.querySelector('.pos').textContent));
  await snap();
  for (const name of ['Synth', 'Mixer']) {
    await phone.tap(`.tab:has-text("${name}")`);
    await phone.waitForTimeout(400);
    await snap();
  }
  const sheet = await phone.context().browser().newPage({ viewport: { width: 1660, height: 740 } });
  await sheet.setContent(`<body style="margin:20px;display:flex;gap:20px;background:#ece5d0">${screens.map((s) => `<img width="390" src="data:image/png;base64,${s}">`).join('')}`);
  await sheet.screenshot({ path: `${out}/phone.jpg`, type: 'jpeg', quality: 86 });
});
