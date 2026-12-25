// The other looks of the app.
import assert from 'node:assert/strict';
import { powerOn } from '../browser.mjs';

const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme ?? 'magazine');
const choose = async (page, id) => {
  await page.click('.menu >> text=Theme');
  await page.click(`.theme-card[data-theme="${id}"]`);
  await page.keyboard.press('Escape');
};

export const checks = {
  async 'wears another theme, and keeps it'(page) {
    const header = () => page.evaluate(() => getComputedStyle(document.querySelector('.header')).backgroundColor);
    const [before, trace] = [await header(), () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--scope-trace'))];
    const green = await trace();
    await page.click('.menu >> text=Theme');
    assert.equal(await page.locator('.theme-card[aria-pressed="true"]').getAttribute('data-theme'), 'magazine');
    await page.click('.theme-card[data-theme="plain"]');
    assert.equal(await page.locator('.theme-card[aria-pressed="true"]').getAttribute('data-theme'), 'plain');
    await page.keyboard.press('Escape');
    assert.notEqual(await header(), before);
    assert.notEqual(await trace(), green);
    // It is there before the app is.
    await page.reload({ waitUntil: 'commit' });
    await page.waitForSelector('.power-btn');
    assert.equal(await theme(page), 'plain');
    await powerOn(page);
    await choose(page, 'magazine');
    assert.equal(await header(), before);
  },

  async 'shows the synths in the style of the theme, and loads only those'(page) {
    await page.click('.tab >> text=Synth');
    const folders = () => page.evaluate(() => [...new Set([...document.querySelectorAll('.synth-view img')].map((img) => (img.complete && img.naturalWidth ? img.src.split('/').at(-2) : 'missing')))]);
    const count = () => page.locator('.synth-view img').count();
    for (const [id, folder] of [['amber', 'amber'], ['nineties', 'nineties'], ['magazine', 'print']]) {
      await choose(page, id);
      await page.waitForFunction(() => [...document.querySelectorAll('.synth-view img')].every((img) => img.complete));
      assert.deepEqual(await folders(), [folder]);
      assert.equal(await count(), 8);
    }
    await choose(page, 'plain');
    assert.equal(await count(), 0);
    // From the start, and for every machine.
    const loaded = () => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'img').map((r) => r.name).filter((name) => /(cinema|heirloom|colossus|reverie|horizon|bedrock|drum-machine)(-small)?\.webp/.test(name)).map((name) => name.split('/').at(-2)));
    await page.reload();
    await powerOn(page);
    await page.waitForTimeout(500);
    assert.deepEqual(await loaded(), []);
    await choose(page, 'amber');
    await page.reload();
    await powerOn(page);
    await page.waitForFunction(() => performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'img' && r.name.includes('photos/amber')).length >= 14);
    assert.deepEqual([...new Set(await loaded())], ['amber']);
  },

  async 'has room for every picture of a synth'(page) {
    await page.click('.tab >> text=Synth');
    for (const id of ['amber', 'nineties']) {
      await choose(page, id);
      for (const [width, height] of [[1440, 900], [905, 760], [390, 664], [320, 568]]) {
        await page.setViewportSize({ width, height });
        for (let i = 0; i < 7; i++) {
          await page.evaluate((i) => document.querySelectorAll('.rack-btn')[i].click(), i);
          await page.waitForFunction(() => [...document.querySelectorAll('.synth-view img')].every((img) => img.complete));
          const lost = await page.evaluate(() => {
            const box = (el) => el.getBoundingClientRect();
            const photo = box(document.querySelector('.panel-photo'));
            const cramped = [...document.querySelectorAll('.rack-btn img')].filter((img) => getComputedStyle(img).objectFit === 'none' && (img.naturalWidth > box(img).width || img.naturalHeight > box(img).height));
            return { top: photo.top < box(document.querySelector('.synth-view')).top - 1, buttons: innerWidth <= 900 && photo.bottom > box(document.querySelector('.preset-nav')).top + 1, small: cramped.length };
          });
          assert.deepEqual(lost, { top: false, buttons: false, small: 0 }, `${id}, machine ${i}, ${width} wide`);
        }
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    }
    // The computer goes dark by itself in the evening, perhaps while a name is being typed.
    await page.fill('.inst-name', 'Half a na');
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.waitForTimeout(100);
    assert.equal(await page.inputValue('.inst-name'), 'Half a na');
  },

  async 'takes the first theme if the one that was kept is gone'(page) {
    await page.evaluate(() => localStorage.setItem('afterglow.theme', 'nonsense'));
    await page.reload();
    await page.waitForSelector('.power-btn');
    assert.equal(await theme(page), 'magazine');
  },
};

/** The contrast between the colour of an element and what is behind it, where that is one colour or a gradient of two. */
const contrast = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true });
  const light = (colour) => {
    canvas.fillStyle = colour;
    canvas.fillRect(0, 0, 1, 1);
    const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map((v) => (v / 255 <= 0.03928 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const text = light(getComputedStyle(el).color);
  for (let behind = el; behind; behind = behind.parentElement) {
    const { backgroundColor, backgroundImage } = getComputedStyle(behind);
    const colours = backgroundImage.match(/rgba?\([^)]*\)/g)?.filter((c) => !/, 0\)$/.test(c)) ?? (/, 0\)$/.test(backgroundColor) ? null : [backgroundColor]);
    if (colours) return Math.min(...colours.map(light).map((l) => (Math.max(l, text) + 0.05) / (Math.min(l, text) + 0.05)));
  }
});

checks['opens the window with the themes at its full size'] = async (page) => {
  await page.route(/\.woff2?/, async (route) => {
    await new Promise((done) => setTimeout(done, 150));
    await route.continue();
  });
  await page.reload();
  await page.click('.power-btn');
  await page.waitForSelector('.power', { state: 'detached' });
  await page.evaluate(() => {
    window.heights = new Set();
    const look = () => {
      const panel = document.querySelector('dialog.themes .modal');
      if (panel) window.heights.add(Math.round(panel.getBoundingClientRect().height));
      requestAnimationFrame(look);
    };
    look();
  });
  await page.click('.menu >> text=Theme');
  await page.waitForSelector('dialog.themes');
  await page.waitForTimeout(800);
  const heights = await page.evaluate(() => [...window.heights]);
  assert.equal(heights.length, 1, `its height went from ${heights.join(' to ')}`);
};

for (const id of ['amber', 'nineties', 'plain']) {
  checks[`shows what is on, and under the mouse, in ${id}`] = async (page) => {
    await choose(page, id);
    const readable = async (what, selector, least = 3) => {
      await page.waitForTimeout(250); // Some colours fade.
      const is = await contrast(page, selector);
      assert.ok(is >= least, `${what} has a contrast of ${is.toFixed(2)}`);
    };
    const look = (selector) => page.locator(selector).first().evaluate((el) => {
      const { color, backgroundColor, backgroundImage } = getComputedStyle(el);
      return color + backgroundColor + backgroundImage;
    });
    const row = await page.evaluate(() => document.querySelector('.cell .off').closest('.cell').parentElement.dataset.r);
    await page.locator('.cell:has(.off)').first().click({ position: { x: 8, y: 6 } });
    await page.waitForSelector('.cur .off');
    await readable(`a note-off under the cursor in row ${row}`, '.cur .off');
    await page.click('.tbtn.rec');
    await readable('the record button under the mouse', '.tbtn.rec.on');
    await readable('a note-off under the cursor in edit mode', '.cur .off');
    await page.click('.tbtn.rec');
    const follow = '.pattern-bar .btn.toggle.on';
    await page.mouse.move(0, 0);
    await page.waitForTimeout(250);
    const lit = await look(follow);
    await page.hover(follow);
    await page.waitForTimeout(250);
    assert.equal(await look(follow), lit, 'a button that is on looks the same under the mouse');
    const still = await look('.order-slot.on .order-play');
    await page.hover('.order-slot.on .order-play');
    await page.waitForTimeout(250);
    assert.notEqual(await look('.order-slot.on .order-play'), still, 'the play button of a part reacts to the mouse');
    await page.click('.play');
    await page.waitForSelector('.order-slot.on.playing');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(250);
    assert.notEqual(await look('.order-slot.on .order-play'), still, 'the part that plays is marked');
    await readable('the mark of the part that plays', '.order-slot.on .order-play');
    // The disc has the colour of the row's text, so that it stands out from the row as much as the text does.
    await readable('the row of the part that plays', '.order-slot.on .order-name');
    assert.ok((await look('.order-slot.on .order-play')).includes(await page.locator('.order-slot.on .order-name').evaluate((el) => getComputedStyle(el).color)), 'the disc stands out from the row');
    // Set and read at once, since the app itself lights the arrows and puts them out all the time.
    await page.setViewportSize({ width: 390, height: 664 });
    const arrow = () => page.evaluate(() => {
      const button = document.querySelector('.oct-btn');
      const colour = () => getComputedStyle(button).backgroundColor + getComputedStyle(button).backgroundImage;
      const probe = document.body.appendChild(document.createElement('i'));
      probe.style.background = 'var(--yellow)';
      const lit = getComputedStyle(probe).backgroundColor + getComputedStyle(probe).backgroundImage;
      probe.remove();
      button.classList.add('played');
      button.getAnimations().forEach((a) => a.finish());
      return [colour(), lit];
    });
    for (const finger of [false, true]) {
      if (finger) await page.hover('.oct-btn');
      const [is, lit] = await arrow();
      assert.equal(is, lit, `the arrow beside the piano lights up${finger ? ' under a finger' : ''}`);
    }
  };
}
