// The panels, the mixer, and playing live.
import assert from 'node:assert/strict';
import { loadSong, powerOn } from '../browser.mjs';
import { rename } from './helpers.mjs';

export const checks = {
  async 'turns a knob of your choice from the tracker'(page) {
    const status = () => page.locator('.status-text').textContent();
    await page.click('.inst-row:has-text("Bedrock Bass")');
    // An empty cell of the bass.
    await page.locator('.row[data-r="1"] [data-t="3"] [data-c="1"]').click();
    await page.keyboard.press('Escape');
    for (const key of ['0', '1']) await page.keyboard.press(key);
    await page.locator('.row[data-r="1"] [data-t="3"] [data-c="5"]').click();
    await page.keyboard.press('e');
    assert.match(await status(), /^E does nothing on Bedrock Bass yet/);
    await page.keyboard.press('F2');
    await page.locator('.song-knob').first().selectOption('drive');
    assert.equal(await status(), 'In the tracker, E00 to EFF turn Drive of Bedrock Bass');
    assert.equal(await page.locator('.knob[data-commands="E"]').getAttribute('aria-label'), 'Drive');
    await page.keyboard.press('F1');
    await page.locator('.row[data-r="1"] [data-t="3"] [data-c="5"]').click();
    for (const key of ['e', 'c', '0']) await page.keyboard.press(key);
    assert.equal(await page.locator('.row[data-r="1"] [data-t="3"]').textContent(), '···01··EC0');
    assert.equal(await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.song.instruments[1].knobs.E)), 'drive');
    // The way back: two digits, the effect again, the knob.
    for (let i = 0; i < 6; i++) await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.song.instruments[1].knobs)), undefined);
  },

  async 'turns knobs, undoes a drag in one step, and loads presets'(page) {
    await page.keyboard.press('F2');
    const cutoff = page.locator('.knob', { hasText: 'Cutoff' }).first();
    const value = () => cutoff.locator('.k-value').textContent();
    const start = await value();
    // The filter has to be in view without scrolling, in a window of this size.
    const box = await cutoff.boundingBox();
    assert.ok(box.y + box.height < (await page.locator('.piano').boundingBox()).y, 'the filter is below the fold');
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 20, box.y - 40, { steps: 6 });
    await page.mouse.up();
    assert.notEqual(await value(), start);
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await value(), start);
    await page.selectOption('.preset-select', { label: 'Night Pad' });
    assert.equal(await page.inputValue('.inst-name'), 'Night Pad');
    await page.click('.rack-btn:has-text("Bedrock")');
    assert.match(await page.locator('.brand-model').textContent(), /Bedrock/);
  },

  async 'switches an instrument to other machines and back, while the song plays'(page) {
    await page.click('.inst-row:has-text("Bedrock Bass")');
    await page.click('.tab >> text=Synth');
    await page.click('.play');
    const name = () => page.inputValue('.inst-name');
    const machine = () => page.locator('.brand-model').textContent();
    await page.locator('.knob:has-text("Cutoff")').first().focus();
    await page.keyboard.press('ArrowUp');
    const cutoff = () => page.locator('.knob:has-text("Cutoff") .k-value').first().textContent();
    const mine = await cutoff();
    await page.click('.rack-btn:has-text("Heartbeat")');
    assert.equal(await machine(), 'Heartbeat');
    assert.equal(await name(), 'Deep Machine');
    // A ribbon marks the machine with a sound waiting, and says which.
    assert.equal(await page.locator('.rack-btn.kept').count(), 1);
    assert.match(await page.locator('.rack-btn.kept').getAttribute('title'), /^Bedrock.*earlier sound: Bedrock Bass/);
    await page.waitForSelector('.drum-pad');
    await page.click('.rack-btn:has-text("Reverie")');
    assert.equal(await page.locator('.rack-btn.on').count(), 1);
    // The sliders of this one move by dragging and by key.
    const slider = page.locator('.slider:has-text("Cutoff")').first();
    const at = () => slider.locator('.k-value').textContent();
    const first = await at();
    const { x, y } = await slider.locator('.sl-cap').boundingBox();
    await page.mouse.move(x + 10, y + 8);
    await page.mouse.down();
    await page.mouse.move(x + 10, y - 12);
    await page.mouse.up();
    const dragged = await at();
    assert.notEqual(dragged, first);
    // The drums were only looked at.
    assert.equal(await page.locator('.rack-btn.kept').count(), 1);
    // What is not on the panel is under More knobs, which stays open.
    await page.click('.more summary');
    assert.equal(await page.locator('.more .knob:has-text("Detune")').first().isVisible(), true);
    await page.click('.rack-btn:has-text("Bedrock")');
    assert.equal(await name(), 'Bedrock Bass');
    assert.equal(await cutoff(), mine);
    assert.equal(await page.locator('.more-body').isVisible(), true);
    await page.click('.rack-btn:has-text("Reverie")');
    assert.equal(await at(), dragged);
    await page.keyboard.press('Control+z');
    assert.equal(await machine(), 'Bedrock');
    // Presets and Surprise stay on the machine.
    for (const press of ['Surprise', 'Init']) {
      await page.click(`.preset-nav >> text=${press}`);
      assert.equal(await machine(), 'Bedrock');
    }
    assert.equal(await page.locator('.preset-select option:has-text("Dust Choir")').count(), 0);
    assert.equal(await page.locator('.play.on').count(), 1, 'the song plays on');
  },

  async 'has the photos of the synths before their page opens'(page) {
    // All seven, large and small. The network itself never rests, as the silent track counts as a download.
    await page.waitForFunction(() => performance.getEntriesByType('resource').filter((r) => r.initiatorType === 'img' && /print\/(cinema|heirloom|colossus|reverie|horizon|bedrock|drum-machine)/.test(r.name)).length >= 14);
    // A photo that is not there yet can not be complete in the same moment.
    const photos = await page.evaluate(async () => {
      const { store } = await import('/src/state/store.ts');
      const shown = () => [...document.querySelectorAll('.synth-view img')].map((img) => img.complete && img.naturalWidth > 0);
      store.setView('synth');
      const all = shown();
      document.querySelectorAll('.rack-btn')[3].click();
      return [...all, ...shown()];
    });
    assert.ok(photos.length > 14 && photos.every(Boolean), `${photos}`);
  },

  async 'plays live and never leaves a note hanging'(page) {
    await page.keyboard.down('KeyQ');
    assert.equal(await page.locator('.pk.held').count(), 1);
    // Changing instrument mid-note must still release it.
    await page.click('.inst-row:nth-child(3)');
    await page.keyboard.up('KeyQ');
    assert.equal(await page.locator('.pk.held').count(), 0);
    await page.waitForFunction(() => parseInt(document.querySelector('.voices').textContent) === 0, null, { timeout: 15000 });
  },

  async 'plays a held chord note by note'(page) {
    await page.keyboard.press('F2');
    await page.click('.rack-btn:has-text("Horizon")');
    await page.selectOption('.preset-select', { label: 'Night Train' });
    const voices = async () => parseInt(await page.locator('.voices').first().textContent(), 10);
    const keys = ['KeyQ', 'KeyE', 'KeyT'];
    for (const k of keys) await page.keyboard.down(k);
    // Its voices come and go, where a chord would just stay.
    const seen = new Set();
    for (let i = 0; i < 25; i++) {
      seen.add(await voices());
      await page.waitForTimeout(60);
    }
    for (const k of keys) await page.keyboard.up(k);
    assert.ok(seen.size > 1, `always ${[...seen]} voices`);
    await page.waitForFunction(() => /^0 /.test(document.querySelector('.voices').textContent), null, { timeout: 5000 });
  },

  async 'adds an instrument from the picker'(page) {
    const count = await page.locator('.inst-row').count();
    await page.click('.side-head .btn');
    await page.click('.picker-item:has-text("Felt Piano")');
    assert.equal(await page.locator('.inst-row').count(), count + 1);
    assert.equal(await page.locator('.picker').count(), 0);
  },

  async 'tries drum sounds, and undoes them'(page) {
    await loadSong(page, 'First Light');
    await page.click('.inst-row:has-text("Deep Machine")');
    await page.keyboard.press('F2');
    const snare = page.locator('.drum-sounds .switch', { hasText: 'Brush' });
    const chosen = () => snare.locator('.on').textContent();
    await snare.locator('text=Cellar').click();
    await page.waitForFunction(() => parseInt(document.querySelector('.voices').textContent) > 0);
    assert.equal(await chosen(), 'Cellar');
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await chosen(), 'Gate');
    await page.selectOption('.preset-select', { label: 'Felt Room' });
    assert.equal(await chosen(), 'Brush');
    await page.keyboard.press('F1');
  },

  async 'mixes'(page) {
    await page.keyboard.press('F3');
    assert.equal(await page.locator('.strip').count(), await page.locator('.inst-row').count());
    await page.locator('.fader').first().fill('0.9');
    await page.click('.fx-panel .sw-btn:has-text("1/4.")');
    await page.keyboard.press('F1');
  },

  async 'mutes and solos instruments in the mixer, as part of listening'(page) {
    await rename(page, 'Zebra Crossing');
    await loadSong(page, 'Something Moves');
    await page.keyboard.press('F3');
    const strip = (n) => page.locator('.strip').nth(n);
    const silent = () => page.locator('.strip.silent').count();
    const all = await page.locator('.strip').count();
    await strip(1).locator('text=/^M$/').click();
    assert.equal(await silent(), 1);
    assert.equal(await page.locator('.inst-row.silent').count(), 1);
    await strip(1).locator('text=/^M$/').click();
    assert.equal(await silent(), 0);
    // The strips stay where they were scrolled to.
    await page.setViewportSize({ width: 1000, height: 800 });
    const place = () => page.evaluate(() => document.querySelector('.strips').scrollLeft);
    await strip(all - 1).scrollIntoViewIfNeeded();
    const before = await place();
    assert.ok(before > 0);
    await strip(all - 1).locator('text=/^S$/').click();
    assert.equal(await place(), before);
    assert.equal(await silent(), all - 1);
    // Playing a silent one says why there is no sound.
    await page.locator('.strip-head').nth(all - 2).click();
    await page.keyboard.press('KeyZ');
    assert.match(await page.locator('.status-text').textContent(), /is silent/);
    assert.equal(await page.locator('.back-to').isVisible(), true, 'it made a copy');
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await silent(), 0);
  },

  async 'sets the time signature and the tuning of a song'(page) {
    const song = () => page.evaluate(() => import('/src/state/store.ts').then(({ store }) => ({ meter: store.song.meter, tuning: store.song.tuning })));
    const bars = () => page.locator('.row.bar').evaluateAll((rows) => rows.slice(0, 3).map((row) => Number(row.dataset.r)));
    assert.deepEqual(await bars(), [0, 16, 32]);
    await page.click('.tab >> text=Mixer');
    const [meter, tuning] = [page.locator('.song-sec select').nth(0), page.locator('.song-sec select').nth(1)];
    await meter.selectOption('7/8');
    await tuning.selectOption({ label: 'Rast' });
    await page.locator('.song-sec select').nth(2).selectOption({ label: 'on D' });
    assert.deepEqual(await song(), { meter: '7/8', tuning: { id: 'rast', key: 2 } });
    await page.click('.tab >> text=Tracker');
    assert.deepEqual(await bars(), [0, 14, 28]);
    // Back to the usual ones, which a song does not mention.
    await page.click('.tab >> text=Mixer');
    await meter.selectOption('4/4');
    await tuning.selectOption({ label: 'Piano' });
    assert.equal(await page.locator('.song-sec select').count(), 2);
    assert.deepEqual(await song(), { meter: undefined, tuning: undefined });
  },

  async 'opens the mixer and its big scope from the small one'(page) {
    await page.click('.scope-wrap');
    // Space still plays, and does not press the scope again.
    await page.keyboard.press('Space');
    const lit = () => page.locator('.big-scope canvas').evaluate((c) => {
      const { data } = c.getContext('2d').getImageData(0, 0, c.width, c.height);
      let bright = 0;
      for (let i = 1; i < data.length; i += 4) if (data[i] > 180) bright++;
      return bright;
    });
    await page.waitForFunction(() => parseInt(document.querySelector('.big-scope .voices').textContent) > 0);
    await page.waitForFunction(() => /^peak −\d+\.\d dB$/.test(document.querySelector('.readout.right').textContent));
    await page.waitForFunction(() => /^loudest [\d.]+ Hz · [A-G][-#]\d$/.test(document.querySelector('.readout.left').textContent));
    await page.waitForTimeout(300);
    assert.ok((await lit()) > 500, 'the big scope draws the sound');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    await page.keyboard.press('F1');
  },

  async 'draws the scope even if the stylesheet arrives after the app'(page, url) {
    const context = await page.context().browser().newContext();
    const visitor = await context.newPage();
    visitor.setDefaultTimeout(8000);
    // What Safari answers until then.
    await visitor.addInitScript(() => {
      const { getPropertyValue } = CSSStyleDeclaration.prototype;
      CSSStyleDeclaration.prototype.getPropertyValue = function (name) {
        return window.styled ? getPropertyValue.call(this, name) : '';
      };
    });
    await visitor.goto(url);
    await powerOn(visitor);
    await visitor.evaluate(() => (window.styled = true));
    await visitor.keyboard.press('Space');
    await visitor.waitForFunction(() => {
      const c = document.querySelector('.scope');
      return c.getContext('2d').getImageData(0, 0, c.width, c.height).data.some((v, i) => i % 4 === 1 && v > 180);
    });
    await context.close();
  },

  async 'moves a fader of a demo without a jump'(page) {
    await rename(page, 'Zebra Crossing');
    await loadSong(page, 'Something Moves');
    await page.keyboard.press('F3');
    const fader = page.locator('.fader').first();
    const { x, y, width, height } = await fader.boundingBox();
    const seen = [];
    await page.mouse.move(x + width / 2, y + height * 0.6);
    await page.mouse.down();
    for (let up = 2; up <= 20; up += 2) {
      await page.mouse.move(x + width / 2, y + height * 0.6 - up);
      seen.push(Number(await fader.inputValue()));
    }
    const { y: held } = await fader.boundingBox();
    await page.mouse.up();
    assert.ok(seen.every((v, i) => !i || v >= seen[i - 1]), `went ${seen}`);
    assert.equal(held, y, 'the page moved under the pointer');
    await page.waitForFunction(() => document.querySelector('.way-back').hidden);
  },

  async 'keeps the selected instrument when an unused one above it goes'(page) {
    await page.click('.menu >> text=New');
    const rows = page.locator('.inst-row');
    await rows.nth(1).click();
    const name = await rows.nth(1).locator('.inst-label').textContent();
    await rows.nth(0).hover();
    await rows.nth(0).locator('[title^="Delete"]').click();
    assert.equal(await page.locator('.inst-row.on .inst-label').textContent(), name);
  },

  async 'still takes keys after a fader was moved'(page) {
    await page.keyboard.press('F3');
    await page.locator('.fader').first().click();
    await page.keyboard.press('F1');
    assert.equal(await page.locator('.tracker-view').isVisible(), true);
  },
};
