// Takes the README's screenshots, and the picture for shared links.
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
  for (const [name, file] of [['Rain City Brass', 'synth'], ['Deep Machine', 'drums']]) {
    await instrument(name);
    await page.waitForTimeout(400);
    await shot(file);
  }
  await page.keyboard.press('F3');
  await page.waitForTimeout(600);
  await shot('mixer');
  await page.keyboard.press('Space');

  // A shelf that has been in use for a while.
  const make = async (title, from) => {
    if (from) await loadSong(page, from);
    else await page.click('.menu >> text=New');
    await page.keyboard.press('F1');
    await page.fill('.song-headline', title);
    await page.press('.song-headline', 'Enter');
    await page.click('.menu >> text=Songs');
  };
  const tape = async (name) => {
    await page.click('.cassette.blank');
    await page.keyboard.type(name);
    await page.keyboard.press('Enter');
  };
  await make('Kitchen Sketch', 'Leave a Light On');
  await tape('Night drives');
  await page.keyboard.press('Escape');
  for (const [title, from] of [['Last Bus Home', "Nobody's Frequency"], ['Sodium Lights', 'Something Moves'], ['Wet Asphalt', 'First Light']]) {
    await make(title, from);
    await page.click('.song-tools-btn');
    await page.selectOption('.song-tools select', { label: 'Night drives' });
    await page.keyboard.press('Escape');
  }
  await page.click('.menu >> text=Songs');
  await tape('Drum ideas');
  await page.click('.cassette:has-text("Night drives")');
  await page.waitForTimeout(200);
  await shot('songs');

  // A song written by chance: always the same one, in its fullest part.
  await page.keyboard.press('Escape');
  await page.evaluate(() => (Math.random = () => 0.0000000102));
  await page.click('.menu >> text=Songs');
  await page.click('text=Surprise me');
  await page.click('.order-slot[data-pos="2"] .order-play');
  await page.waitForFunction(() => / · 1[89A-F]$/.test(document.querySelector('.pos').textContent));
  await shot('chance');

  // The picture shown with a shared link, twice as wide as high. It has no version, so that it stays true.
  const cover = await open({ viewport: { width: 1280, height: 640 } });
  await cover.addStyleTag({ content: '.power-version { display: none; } .power-inner { scale: 0.93; translate: -3.5% -3.5%; }' });
  await cover.waitForTimeout(400);
  await cover.screenshot({ path: 'public/social.jpg', type: 'jpeg', quality: 86 });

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
