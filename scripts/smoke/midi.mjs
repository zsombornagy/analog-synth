// A MIDI keyboard, which is only pretended here, next to the computer keyboard.
import assert from 'node:assert/strict';
import { powerOn } from '../browser.mjs';

/** Starts the app again with a keyboard that `midi(page, ...bytes)` plays. */
async function plugIn(page) {
  await page.addInitScript(() => {
    const input = { state: 'connected', onmidimessage: null };
    const access = { inputs: new Map([['1', input]]), onstatechange: null };
    navigator.requestMIDIAccess = async () => access;
    window.midi = (...data) => input.onmidimessage({ data });
    window.plug = (state) => {
      input.state = state;
      access.onstatechange();
    };
  });
  await page.reload();
  await page.waitForSelector('.power-btn');
  await powerOn(page);
  await page.waitForSelector('.midi-strip:not([hidden])');
}

const down = (page, key) => page.evaluate((k) => window.midi(0x90, k, 100), key);
const up = (page, key) => page.evaluate((k) => window.midi(0x80, k, 0), key);
/** What is held, as [instrument, note]. */
const held = (page) => page.evaluate(() => import('/src/state/store.ts').then(({ store }) => [...store.live.held.values()].map(({ instrument, note }) => [instrument, note])));
const left = '.midi-half:nth-of-type(2)';
const right = '.midi-half:nth-of-type(3)';

export const checks = {
  async 'shows nothing about MIDI without a keyboard'(page) {
    assert.equal(await page.locator('.midi-strip').isVisible(), false);
  },

  async 'plays another instrument on the MIDI keyboard than on the computer'(page) {
    await plugIn(page);
    await down(page, 60);
    assert.deepEqual(await held(page), [[0, 60]]);
    await up(page, 60);
    await page.selectOption(`${right} select`, '1');
    // The same note on both, and letting go of one leaves the other.
    await page.keyboard.down('KeyZ');
    await down(page, 60);
    assert.deepEqual(await held(page), [[0, 60], [1, 60]]);
    await page.keyboard.up('KeyZ');
    assert.deepEqual(await held(page), [[1, 60]]);
    assert.equal(await page.locator('.pk.held').count(), 1);
    // Unplugged with a key down.
    await page.evaluate(() => window.plug('disconnected'));
    assert.deepEqual(await held(page), []);
    assert.equal(await page.locator('.midi-strip').isVisible(), false);
    await page.evaluate(() => window.plug('connected'));
    assert.equal(await page.locator(`${right} select`).inputValue(), '1');
  },

  async 'splits the MIDI keyboard'(page) {
    await plugIn(page);
    await page.click('.midi-strip >> text=Split');
    await page.selectOption(`${left} select`, '1');
    await page.selectOption(`${right} select`, '2');
    await page.click(`${left} >> text=−`);
    for (const key of [59, 60]) await down(page, key);
    assert.deepEqual(await held(page), [[1, 47], [2, 60]]);
    for (const key of [59, 60]) await up(page, key);
    assert.deepEqual(await held(page), []);

    // A key of the keyboard, then one on the screen, as the new place. Neither makes a sound.
    await page.click('.midi-at');
    await down(page, 53);
    assert.deepEqual(await held(page), []);
    assert.equal(await page.locator('.midi-at').textContent(), 'at F3');
    assert.equal(await page.locator('.pk.split').getAttribute('data-note'), '53');
    await page.click('.midi-at');
    await page.click('.pk[data-note="55"]', { position: { x: 8, y: 50 } });
    assert.equal(await page.locator('.midi-at').textContent(), 'at G3');

    // Another song has other instruments.
    await page.click('.menu >> text=New');
    assert.equal(await page.locator(left).isVisible(), false);
    assert.equal(await page.locator(`${right} select`).inputValue(), '');
  },

  async 'writes what the MIDI keyboard plays with its own instrument'(page) {
    await plugIn(page);
    await page.click('.menu >> text=New');
    await page.click('.side-head .btn');
    await page.click('.picker-item >> nth=0');
    const last = await page.locator('.inst-row').count() - 1;
    await page.selectOption(`${right} select`, String(last));
    await page.click('.inst-row >> nth=0');
    await page.keyboard.press('Escape');
    await down(page, 64);
    await up(page, 64);
    await page.keyboard.press('KeyZ');
    const written = await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.pattern.cells.slice(0, 2).map((row) => [row[0].note, row[0].inst])));
    assert.deepEqual(written, [[64, last], [60, 0]]);
  },

  async 'records two people at once'(page) {
    await plugIn(page);
    await page.click('.menu >> text=New');
    await page.click('.side-head .btn');
    await page.click('.picker-item >> nth=0');
    const last = await page.locator('.inst-row').count() - 1;
    await page.selectOption(`${right} select`, String(last));
    await page.click('.inst-row >> nth=0');
    await page.click('.row[data-r="0"] [data-t="0"] [data-c="0"]');
    await page.keyboard.press('Space');
    await page.waitForSelector('.play.on');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cell.rec');
    await page.keyboard.down('KeyZ');
    await down(page, 72);
    await page.waitForTimeout(600);
    await page.keyboard.up('KeyZ');
    await up(page, 72);
    await page.waitForTimeout(500);
    await page.keyboard.press('Space');
    const written = await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.song.patterns[0].cells.flatMap((cells) => cells.flatMap((c, t) => (c.note >= 0 ? [[t, c.note, c.inst]] : [])))));
    assert.deepEqual(written.sort((a, b) => a[0] - b[0]), [[0, 60, 0], [1, 72, last]]);
  },

  async 'keeps the MIDI keyboard on its instrument when another is deleted and brought back'(page) {
    await plugIn(page);
    await page.click('.menu >> text=New');
    for (let i = 0; i < 2; i++) {
      await page.click('.side-head .btn');
      await page.click(`.picker-item >> nth=${i}`);
    }
    const last = await page.locator('.inst-row').count() - 1;
    const chosen = () => page.locator(`${right} select option:checked`).textContent();
    await page.selectOption(`${right} select`, String(last));
    const name = (await chosen()).slice(3);
    // A key that is down meanwhile ends the note where it is by then.
    await down(page, 60);
    assert.deepEqual(await held(page), [[last, 60]]);
    await page.hover(`.inst-row >> nth=${last - 1}`);
    await page.click(`.inst-row >> nth=${last - 1} >> .icon-btn >> nth=1`);
    assert.match(await chosen(), new RegExp(`^0${last - 1} ${name}$`));
    assert.deepEqual(await held(page), [[last - 1, 60]]);
    const sounding = (some) => page.waitForFunction((some) => /[1-9]/.test(document.querySelector('.voices').textContent) === some, some, { timeout: 15000 });
    await sounding(true);
    await up(page, 60);
    await sounding(false);
    await page.keyboard.press('ControlOrMeta+KeyZ');
    assert.match(await chosen(), new RegExp(`^0${last} ${name}$`));
    await page.keyboard.press('ControlOrMeta+Shift+KeyZ');
    assert.match(await chosen(), new RegExp(`^0${last - 1} ${name}$`));
  },

  async 'stays on its instrument when a preset is loaded there and undone'(page) {
    await plugIn(page);
    await page.selectOption(`${right} select`, '1');
    // Another instrument has the name that this one gets, and loses again.
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => {
      store.change((s) => (s.instruments[3].name = 'Surprise'));
      store.change((s) => (s.instruments[1].name = 'Surprise'));
      store.undo();
    }));
    assert.equal(await page.locator(`${right} select`).inputValue(), '1');
  },

  async 'plays the selected instrument when the chosen one is gone'(page) {
    await plugIn(page);
    await page.click('.side-head .btn');
    await page.click('.picker-item >> nth=0');
    await page.selectOption(`${right} select`, '7');
    await page.click('.inst-row >> nth=2');
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.undo()));
    await down(page, 60);
    assert.deepEqual(await held(page), [[2, 60]]);
  },

  async 'plays on after looking at the list of MIDI instruments'(page) {
    await plugIn(page);
    await page.focus(`${right} select`);
    await page.keyboard.down('KeyZ');
    assert.deepEqual(await held(page), [[0, 60]]);
    await page.keyboard.up('KeyZ');
    await page.focus(`${right} select`);
    await page.keyboard.press('Digit1');
    assert.equal(await page.locator(`${right} select`).inputValue(), '');
  },
};
