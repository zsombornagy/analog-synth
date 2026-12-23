// Uses the app in a real browser the way a person would, and checks what happens.
// Usage: npm run smoke
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadSong, powerOn, withApp } from './browser.mjs';

const checks = {
  async 'plays the opening song, and the playhead moves'(page) {
    await page.keyboard.press('Space');
    await page.waitForFunction(() => /^00 · 00 · 0[3-9]/.test(document.querySelector('.pos').textContent));
    await page.waitForFunction(() => parseInt(document.querySelector('.voices').textContent) > 0);
    assert.equal(await page.locator('.row.play').count(), 1);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
  },

  async 'writes, moves and undoes notes'(page) {
    await loadSong(page, "Nobody's Frequency");
    const cell = (row, track = 0) => page.locator(`.row[data-r="${row}"] [data-t="${track}"]`);
    const before = await cell(1).textContent();
    await page.locator('.row[data-r="1"] [data-t="0"] [data-c="0"]').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyZ');
    assert.match(await cell(1).textContent(), /^C-400/);
    assert.equal(await page.locator('.row.cur-row').getAttribute('data-r'), '2');
    await page.keyboard.press('Digit1');
    assert.match(await cell(2).textContent(), /^===/);
    // Volume and effect digits.
    await page.locator('.row[data-r="1"] [data-t="0"] [data-c="3"]').click();
    for (const key of ['4', '2', 'ArrowUp', 'ArrowRight', 'ArrowRight', 'c', '9', '0']) await page.keyboard.press(key);
    assert.equal(await cell(1).textContent(), 'C-40042C90');
    // Copy it down three rows and up an octave.
    await page.locator('.row[data-r="1"] [data-t="0"] [data-c="0"]').click();
    await page.keyboard.press('ControlOrMeta+c');
    await page.locator('.row[data-r="4"] [data-t="0"] [data-c="0"]').click();
    await page.keyboard.press('ControlOrMeta+v');
    await page.keyboard.press('ControlOrMeta+Shift+ArrowUp');
    assert.equal(await cell(4).textContent(), 'C-50042C90');
    // Nine edits: a note, a note-off, two volume digits, an effect, two parameter digits, a paste, a transpose.
    for (let i = 0; i < 9; i++) await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await cell(1).textContent(), before);
    await page.keyboard.press('Escape');
  },

  async 'selects by dragging and with Shift'(page) {
    await page.locator('.row[data-r="2"] [data-t="1"]').hover();
    await page.mouse.down();
    await page.locator('.row[data-r="5"] [data-t="2"]').hover();
    await page.mouse.up();
    assert.equal(await page.locator('.cell.sel').count(), 8);
    await page.keyboard.press('Shift+ArrowDown');
    assert.ok((await page.locator('.cell.sel').count()) > 0);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('.cell.sel').count(), 0);
  },

  async 'adds, deletes and restores patterns'(page) {
    const patterns = () => page.locator('.pat-select option').count();
    const count = await patterns();
    const slots = await page.locator('.order-slot').count();
    await page.click('.pattern-bar >> text=Clone');
    assert.equal(await patterns(), count + 1);
    assert.equal(await page.locator('.order-slot').count(), slots + 1);
    await page.click('.pattern-bar >> text=Delete');
    assert.equal(await patterns(), count);
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await patterns(), count + 1);
  },

  async 'turns knobs, undoes a drag in one step, and loads presets'(page) {
    await page.keyboard.press('F2');
    const cutoff = page.locator('.knob', { hasText: 'Cutoff' });
    const value = () => cutoff.locator('.k-value').textContent();
    const start = await value();
    const box = await cutoff.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 20, box.y - 40, { steps: 6 });
    await page.mouse.up();
    assert.notEqual(await value(), start);
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await value(), start);
    await page.selectOption('.preset-select', { label: 'Dust Choir' });
    assert.equal(await page.inputValue('.inst-name'), 'Dust Choir');
    await page.click('.model-btn:has-text("Bedrock")');
    assert.match(await page.locator('.brand-model').textContent(), /BEDROCK/);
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

  async 'adds an instrument from the picker'(page) {
    const count = await page.locator('.inst-row').count();
    await page.click('.side-head .btn');
    await page.click('.picker-item:has-text("Felt Piano")');
    assert.equal(await page.locator('.inst-row').count(), count + 1);
    assert.equal(await page.locator('.picker').count(), 0);
  },

  async 'mixes'(page) {
    await page.keyboard.press('F3');
    assert.equal(await page.locator('.strip').count(), await page.locator('.inst-row').count());
    await page.locator('.fader').first().fill('0.9');
    await page.click('.fx-panel .sw-btn:has-text("1/4.")');
    await page.keyboard.press('F1');
  },

  async 'opens and closes every dialog'(page) {
    for (const name of ['.version', '.menu >> text=Demos', '.menu >> text=?']) {
      await page.click(name);
      await page.waitForSelector('dialog[open]');
      await page.keyboard.press('Escape');
      await page.waitForSelector('dialog', { state: 'detached' });
    }
    assert.equal(await page.locator('.tracker-view.editing').count(), 0);
  },

  async 'shares a song in a link'(page, url) {
    const context = page.context();
    await loadSong(page, 'Something Moves');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.click('.menu >> text=Share');
    await page.waitForFunction(() => document.querySelector('.status-text').textContent.startsWith('Link copied'));
    const link = await page.evaluate(() => navigator.clipboard.readText());
    const visitor = await (await context.browser().newContext()).newPage();
    await visitor.goto(link);
    await visitor.waitForFunction(() => document.querySelector('.status-text').textContent.includes('Something Moves'));
    assert.equal(visitor.url(), url);
    await visitor.close();
  },

  async 'exports a WAV file'(page) {
    await loadSong(page, 'First Light');
    const [file] = await Promise.all([page.waitForEvent('download', { timeout: 90000 }), page.click('.menu >> text=Export WAV')]);
    assert.equal(file.suggestedFilename(), 'first-light.wav');
    const bytes = await readFile(await file.path());
    assert.equal(bytes.subarray(0, 4).toString(), 'RIFF');
    // 93.3 seconds of 16-bit stereo at 48 kHz.
    assert.ok(Math.abs(bytes.length - 93.3 * 48000 * 4) < 48000 * 4, `${bytes.length} bytes`);
  },

  async 'remembers the song after a reload'(page) {
    await loadSong(page, 'Leave a Light On');
    await page.waitForTimeout(1200);
    await page.reload();
    assert.equal(await page.inputValue('.pat-name'), 'Kitchen Table');
  },
};

// Added to the list above as one check per width.
for (const width of [1100, 1280, 1440, 1920]) {
  checks[`fits a window ${width} wide`] = async (page) => {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await page.evaluate(() => document.querySelector('.header').scrollWidth), width);
    const { x, width: w } = await page.locator('.menu .btn').last().boundingBox();
    assert.ok(x + w <= width, `the menu ends at ${x + w}`);
  };
}

const AT_ONCE = 4;

await withApp(async (open, url) => {
  const queue = Object.entries(checks);
  let failed = 0;
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, check] = next;
      const page = await open();
      page.setDefaultTimeout(8000);
      try {
        await powerOn(page);
        await check(page, url);
        console.log(`✓ ${name}`);
      } catch (err) {
        failed++;
        console.error(`✗ ${name}\n${err.stack}`);
      }
      await page.context().close();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  if (failed) process.exitCode = 1;
});
