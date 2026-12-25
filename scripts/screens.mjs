// Takes the README's screenshots, and the picture for shared links.
// Usage: npm run screens [-- outdir]
// Each part has a page of its own, so they run side by side.
import { loadSong, powerOn, withApp } from './browser.mjs';

const out = process.argv[2] ?? 'docs/images';

const shot = (page, name) => page.screenshot({ path: `${out}/${name}.jpg`, type: 'jpeg', quality: 86 });

const parts = {
  async pages(open) {
    const page = await open({ deviceScaleFactor: 2 });
    const instrument = (name) => page.click(`.inst-row:has-text("${name}")`);
    await page.waitForTimeout(400);
    await shot(page, 'power');
    await powerOn(page);

    // The tracker, playing the busiest pattern.
    await page.click('.order-slot[data-pos="4"]');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => / · 1[89A-F]$/.test(document.querySelector('.pos').textContent));
    await shot(page, 'tracker');

    await page.keyboard.press('F2');
    for (const [name, file] of [['Rain City Brass', 'synth'], ['Deep Machine', 'drums']]) {
      await instrument(name);
      await page.waitForTimeout(400);
      await shot(page, file);
    }
    await page.keyboard.press('F3');
    await page.waitForTimeout(600);
    await shot(page, 'mixer');
    await page.keyboard.press('Space');
  },

  async machines(open) {
    // The front panel of each machine, whole, for the pages about the originals.
    const page = await open({ viewport: { width: 1440, height: 1700 } });
    await powerOn(page);
    await page.keyboard.press('F2');
    for (const name of await page.locator('.rack-name').allTextContents()) {
      if (await page.locator(`.rack-btn.on:has-text("${name}")`).count() === 0) await page.click(`.rack-btn:has-text("${name}")`);
      await page.waitForTimeout(300);
      await page.locator('.panel').screenshot({ path: `${out}/machines/${name.toLowerCase()}.jpg`, type: 'jpeg', quality: 84 });
    }
  },

  async songs(open) {
    const page = await open({ deviceScaleFactor: 2 });
    await powerOn(page);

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
    await shot(page, 'songs');

    // A song written by chance: always the same one, in its fullest part.
    await page.keyboard.press('Escape');
    await page.evaluate(() => (Math.random = () => 0.0000000102));
    await page.click('.menu >> text=Songs');
    await page.click('text=Surprise me');
    await page.click('.order-slot[data-pos="2"] .order-play');
    await page.waitForFunction(() => / · 1[89A-F]$/.test(document.querySelector('.pos').textContent));
    await shot(page, 'chance');
  },

  async cover(open) {
    // The picture shown with a shared link, twice as wide as high. It has no version, so that it stays true.
    const cover = await open({ viewport: { width: 1280, height: 640 } });
    await cover.addStyleTag({ content: '.power-version, .power-non-stop { display: none; } .power-inner { scale: 0.93; translate: -3.5% -3.5%; }' });
    await cover.waitForTimeout(400);
    await cover.screenshot({ path: 'public/social.jpg', type: 'jpeg', quality: 86 });
  },

  async themes(open) {
    // All of them, each on a page that shows it well.
    const screens = await Promise.all([['magazine', 'F2'], ['amber', 'F2'], ['nineties', 'F2'], ['plain', 'F3']].map(async ([theme, key]) => {
      const page = await open();
      await powerOn(page);
      await page.click('.menu >> text=Theme');
      await page.click(`.theme-card[data-theme="${theme}"]`);
      await page.keyboard.press('Escape');
      await page.keyboard.press(key);
      await page.click('.inst-row:has-text("Horizon Arp")');
      await page.click('.play');
      await page.waitForFunction(() => / · 0[4-9]$/.test(document.querySelector('.pos').textContent));
      return (await page.screenshot()).toString('base64');
    }));
    const sheet = await (await open()).context().browser().newPage({ viewport: { width: 1840, height: 1160 } });
    await sheet.setContent(`<body style="margin:0;display:grid;grid-template-columns:1fr 1fr;gap:16px;background:#fff">${screens.map((s) => `<img style="width:100%" src="data:image/png;base64,${s}">`).join('')}`);
    await sheet.screenshot({ path: `${out}/themes.jpg`, type: 'jpeg', quality: 86, fullPage: true });
  },

  async listening(open) {
    // The screen for listening, on a phone upright and one on its side.
    const screens = await Promise.all([[390, 700], [844, 390]].map(async ([width, height]) => {
      const page = await open({ viewport: { width, height }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      await page.tap('.power-non-stop');
      await page.tap('.listen-btn[title="Next song"]');
      await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.playSlot(2)));
      await page.waitForTimeout(1500);
      return [width, (await page.screenshot()).toString('base64')];
    }));
    const sheet = await (await open()).context().browser().newPage({ viewport: { width: 1294, height: 740 } });
    await sheet.setContent(`<body style="margin:20px;display:flex;gap:20px;align-items:center;background:#ece5d0">${screens.map(([width, s]) => `<img width="${width}" src="data:image/png;base64,${s}">`).join('')}`);
    await sheet.screenshot({ path: `${out}/listening.jpg`, type: 'jpeg', quality: 86 });
  },

  async player(open) {
    // The same screen on a laptop, with a cassette.
    const page = await open();
    await powerOn(page);
    await page.click('.menu >> text=Songs');
    await page.click('.cassette >> text="Classics"');
    await page.click('text=Play cassette');
    await page.click('.listen-item >> text=Canon in D');
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.playSlot(5)));
    await page.waitForTimeout(1500);
    await shot(page, 'player');
  },

  async phones(open) {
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
  },
};

await withApp((open) => Promise.all(Object.values(parts).map((part) => part(open))));
