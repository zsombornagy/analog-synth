// Uses the app in a real browser the way a person would, and checks what happens.
// Usage: npm run smoke [-- words in the names of the checks to run]
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadSong, powerOn, withApp } from './browser.mjs';

const rename = async (page, title) => {
  await page.fill('.song-headline', title);
  await page.press('.song-headline', 'Enter');
};

/** From here on the browser has no room to store anything. */
const fillStorage = (page) => page.evaluate(() => {
  Storage.prototype.setItem = () => {
    throw new DOMException('Full', 'QuotaExceededError');
  };
});

/** What a link to "Something Moves" holds. */
const songLink = (page) => page.evaluate(async () => {
  const [{ encodeSong }, { SONGS }] = await Promise.all([import('/src/song/link.ts'), import('/src/songs/index.ts')]);
  return encodeSong(SONGS[2].make());
});

const checks = {
  async 'plays the opening song, and the playhead moves'(page) {
    await page.keyboard.press('Space');
    await page.waitForFunction(() => /^00 · 00 · 0[3-9]/.test(document.querySelector('.pos').textContent));
    await page.waitForFunction(() => parseInt(document.querySelector('.voices').textContent) > 0);
    assert.equal(await page.locator('.row.play').count(), 1);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
  },

  async 'scrolls smoothly with the song, while the yellow line steps from row to row'(page) {
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.querySelector('.grid-scroll').scrollTop > 60);
    const frames = await page.evaluate(() => new Promise((done) => {
      const seen = [];
      const look = () => {
        seen.push([document.querySelector('.grid-scroll').scrollTop, Number(document.querySelector('.row.play').dataset.r), document.querySelector('.row.play').getBoundingClientRect().top]);
        if (seen.length < 60) requestAnimationFrame(look);
        else done(seen);
      };
      look();
    }));
    const rows = frames.map(([, row]) => row);
    assert.ok(new Set(rows).size >= 4 && rows.every((row, i) => !i || row - rows[i - 1] <= 1), `rows ${rows}`);
    const places = frames.map(([, , top]) => top);
    assert.ok(Math.max(...places) - Math.min(...places) < 30, 'the playing row strays from the middle');
    const steps = frames.slice(1).map(([top], i) => top - frames[i][0]);
    assert.ok(Math.max(...steps) < 15, `the page jumped by ${Math.max(...steps)}`);
    assert.ok(steps.filter((step) => step > 0).length > 30, 'the page did not glide');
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
    assert.match(await page.locator('.rack-btn.kept').getAttribute('title'), /^Bedrock.*still here: Bedrock Bass/);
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

  async 'shows the title over the tracker, and renames the song there'(page) {
    const title = page.locator('.song-headline');
    const before = await title.inputValue();
    const notes = await page.locator('.grid-scroll').textContent();
    await title.fill('');
    await title.pressSequentially('Zebra Crossing');
    // A song that plays on to its next pattern leaves the typing alone.
    await page.locator('.order-slot').nth(1).dispatchEvent('click');
    assert.equal(await title.inputValue(), 'Zebra Crossing');
    await page.locator('.order-slot').first().dispatchEvent('click');
    await page.keyboard.press('Enter');
    await page.keyboard.press('F3');
    assert.equal(await page.inputValue('.song-title'), 'Zebra Crossing');
    await page.keyboard.press('F1');
    assert.equal(await page.locator('.grid-scroll').textContent(), notes, 'typing a title wrote notes');
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await title.inputValue(), before);
  },

  async 'opens and plays any part of a playing song'(page) {
    const slot = (pos) => page.locator(`.order-slot[data-pos="${pos}"]`);
    const at = (order) => page.waitForFunction((start) => document.querySelector('.pos').textContent.startsWith(start), `0${order} · `);
    const follows = () => page.locator('.btn.toggle.on:text-is("Follow")').count();
    // With nothing playing, a click only opens the part.
    await slot(1).click();
    assert.equal(await follows(), 1);
    await slot(0).click();
    await page.keyboard.press('Space');
    await at(0);
    // The song plays on, and the part stays open.
    await slot(3).click();
    await page.waitForTimeout(600);
    assert.match(await slot(3).getAttribute('class'), / on/);
    assert.match(await slot(0).getAttribute('class'), / playing/);
    assert.equal(await follows(), 0);
    await slot(2).locator('.order-play').click();
    await at(2);
    assert.match(await slot(2).getAttribute('class'), / on.* playing/);
    assert.equal(await page.locator('.row.play').count(), 1);
    assert.equal(await follows(), 1);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    // It also starts a stopped song.
    await slot(1).locator('.order-play').click();
    await at(1);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
  },

  async 'opens and closes every dialog'(page) {
    for (const name of ['.version', '.menu >> text=Songs', '.menu >> text=?', '.side-hint']) {
      await page.click(name);
      await page.waitForSelector('dialog[open]');
      assert.equal(await page.locator('.modal').evaluate((el) => el.scrollTop), 0, `${name} opens at the top`);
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

  async 'remembers the song after a reload, even at once'(page) {
    await loadSong(page, 'Leave a Light On');
    await rename(page, 'Zebra Crossing');
    await page.reload();
    assert.equal(await page.inputValue('.song-headline'), 'Zebra Crossing');
    assert.equal(await page.inputValue('.pat-name'), 'Kitchen Table');
    // Listening to something else is not worth remembering.
    await powerOn(page);
    await loadSong(page, 'Something Moves');
    await page.reload();
    assert.equal(await page.inputValue('.song-headline'), 'Zebra Crossing');
  },

  async 'listens to a demo and goes back to the same place, with undo'(page) {
    const back = page.locator('.back-to');
    const title = () => page.inputValue('.song-headline');
    await rename(page, 'Zebra Crossing');
    await page.locator('.order-slot').nth(2).click();
    await page.locator('.row[data-r="6"] [data-t="1"] [data-c="0"]').click();
    assert.equal(await back.isVisible(), false);
    await loadSong(page, 'Something Moves');
    // Playing and muting are listening.
    await page.click('.th-btn.m >> nth=0');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    assert.match(await back.textContent(), /Zebra Crossing/);
    await loadSong(page, 'Leave a Light On');
    await back.click();
    assert.equal(await title(), 'Zebra Crossing');
    assert.equal(await back.isVisible(), false);
    assert.match(await page.locator('.order-slot').nth(2).getAttribute('class'), / on/);
    assert.equal(await page.locator('.cur-row').getAttribute('data-r'), '6');
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await title(), 'First Light');
    await page.click('.menu >> text=Songs');
    assert.equal(await page.locator('.song').count(), 1, 'listening kept something');
  },

  async 'makes a copy of a demo with the first change'(page) {
    const title = () => page.inputValue('.song-headline');
    await rename(page, 'Zebra Crossing');
    for (const expected of ['Something Moves', 'Something Moves 2']) {
      await loadSong(page, 'Something Moves');
      await page.click('.pattern-bar >> text=Clone');
      assert.equal(await title(), expected);
      assert.equal(await page.locator('.back-to').isVisible(), false);
    }
    await page.click('.menu >> text=Songs');
    assert.deepEqual(await page.locator('.song b').allTextContents(), ['Something Moves 2', 'Something Moves', 'Zebra Crossing']);
    await page.click('.song:has-text("Zebra Crossing")');
    assert.equal(await title(), 'Zebra Crossing');
  },

  async 'keeps songs on cassettes, and gives them back from the trash'(page) {
    const songs = () => page.locator('.song b').allTextContents();
    const cassette = (name) => page.locator('.cassette', { hasText: name });
    await rename(page, 'Zebra Crossing');
    await page.click('.menu >> text=Songs');
    await page.click('.cassette.blank');
    await page.keyboard.type('Night drives');
    // The click that ends the typing counts.
    await page.click('.songs-actions >> text=New song');
    await rename(page, 'Owl');
    await page.click('.menu >> text=Songs');
    assert.deepEqual(await songs(), ['Owl']);
    assert.match(await page.locator('.cassette.on').textContent(), /Night drives1 song/);
    await page.click('.song-tools-btn');
    await page.selectOption('.song-tools select', { label: 'My songs' });
    assert.deepEqual(await songs(), []);
    await cassette('My songs').click();
    assert.deepEqual(await songs(), ['Owl', 'Zebra Crossing']);
    await page.click('.song-row:has-text("Owl") .song-tools-btn');
    await page.click('.song-tools >> text=Delete');
    assert.deepEqual(await songs(), ['Zebra Crossing']);
    assert.equal(await page.inputValue('.song-headline'), 'Zebra Crossing');
    await page.click('.songs-actions >> text=Trash (1)');
    await page.click('text=Bring back');
    assert.deepEqual((await songs()).sort(), ['Owl', 'Zebra Crossing']);
    await page.click('.song-row:has-text("Owl") .song-tools-btn');
    await page.click('.song-tools >> text=Delete');
    await page.click('.songs-actions >> text=Trash (1)');
    await page.click('text=Delete for good');
    assert.deepEqual(await songs(), ['Zebra Crossing']);
    assert.equal(await page.locator('text=Trash (').count(), 0);
  },

  async 'writes songs by chance, and keeps only the ones you want'(page) {
    const title = () => page.inputValue('.song-headline');
    const strip = (text) => page.click(`.way-back >> text=${text}`);
    await rename(page, 'Zebra Crossing');
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Surprise me');
    await page.waitForFunction(() => document.querySelector('.tbtn.play').textContent === '■');
    const first = await title();
    assert.equal(await page.locator('text=Last one').isVisible(), false);
    // Two songs in a row may get the same title, once in a few hundred.
    let second = first;
    for (let i = 0; i < 5 && second === first; i++) {
      await strip('Another one');
      second = await title();
    }
    assert.notEqual(second, first);
    await strip('Last one');
    assert.equal(await title(), first);
    // The same from the keyboard, where no click follows to refresh the strip.
    assert.equal(await page.locator('text=Last one').isVisible(), false);
    await page.click('.tab >> text=Mixer');
    await page.focus('.way-back >> text=Another one');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('text=Last one').isVisible(), true);
    await page.focus('.way-back >> text=Last one');
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('text=Last one').isVisible(), false);
    await page.click('.tab >> text=Tracker');
    assert.equal(await title(), first);
    // Only listened to, so nothing was added.
    await page.click('.menu >> text=Songs');
    assert.deepEqual(await page.locator('.song b').allTextContents(), ['First Light', "Nobody's Frequency", 'Something Moves', 'Leave a Light On']);
    await page.click('.cassette:has-text("My songs")');
    assert.deepEqual(await page.locator('.song b').allTextContents(), ['Zebra Crossing']);
    await page.keyboard.press('Escape');
    await strip('Back to');
    assert.equal(await title(), 'Zebra Crossing');
    assert.equal(await page.locator('.way-back').isVisible(), false);
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Surprise me');
    const kept = await title();
    await strip('Keep it');
    assert.equal(await page.locator('.way-back').isVisible(), false);
    await page.reload();
    await powerOn(page);
    assert.equal(await title(), kept);
  },

  async 'rolls one part of a song again, or its band'(page) {
    const names = () => page.locator('.inst-label').allTextContents();
    assert.equal(await page.locator('.die').count(), 0);
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Surprise me');
    await page.keyboard.press('Space');
    assert.equal(await page.locator('.inst-row .die').count(), 6);
    const before = await names();
    // Rolling is a change like any other: the song is kept, and undo takes it back.
    await page.click('.inst-row .die >> nth=5');
    assert.match(await page.locator('.status-text').textContent(), /new drums/);
    assert.equal(await page.locator('.way-back').isVisible(), false);
    assert.deepEqual(await names(), before);
    await page.dblclick('.inst-row .die >> nth=5');
    assert.equal(await page.locator('.synth-view').isVisible(), false);
    await page.setViewportSize({ width: 1000, height: 800 });
    const [sidebar, add] = [await page.locator('.sidebar').boundingBox(), await page.locator('.side-head [title^="Add an instrument"]').boundingBox()];
    assert.ok(add.x + add.width <= sidebar.x + sidebar.width, 'the + button is cut off');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.click('text=New band');
    const after = await names();
    assert.equal(after.filter((n, i) => n === before[i]).length <= 1, true);
    await page.keyboard.press('ControlOrMeta+z');
    assert.deepEqual(await names(), before);
    await page.click('.tab >> text=Mixer');
    assert.equal(await page.locator('.strip .die').count(), 6);
  },

  async 'takes all songs to another browser in one file'(page, url) {
    await rename(page, 'Zebra Crossing');
    await page.click('.menu >> text=New');
    await rename(page, 'Owl');
    await page.click('.menu >> text=Songs');
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('text=Back up all')]);
    const context = await page.context().browser().newContext();
    const other = await context.newPage();
    other.setDefaultTimeout(8000);
    await other.goto(url);
    await powerOn(other);
    await other.click('.menu >> text=Songs');
    const [chooser] = await Promise.all([other.waitForEvent('filechooser'), other.click('text=Open file')]);
    await chooser.setFiles(await file.path());
    await other.click('.cassette:has-text("My songs2 songs")');
    assert.deepEqual(await other.locator('.song b').allTextContents(), ['Owl', 'Zebra Crossing']);
    await context.close();
  },

  async 'shows a song as another tab leaves it'(page, url) {
    await rename(page, 'Zebra Crossing');
    // Saved now, not when the first tab happens to get to it.
    await page.click('.menu >> text=Songs');
    await page.keyboard.press('Escape');
    const other = await page.context().newPage();
    await other.goto(url);
    await powerOn(other);
    assert.equal(await other.inputValue('.song-headline'), 'Zebra Crossing');
    await rename(other, 'Owl');
    await page.waitForFunction(() => document.querySelector('.song-headline').value === 'Owl');
    await other.close();
    // Safari can report a save by the page itself. That is no news.
    await page.click('.tab >> text=Mixer');
    await page.keyboard.press(']');
    const said = await page.locator('.status-text').textContent();
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((k) => k.startsWith('afterglow.songs.v1.'));
      window.dispatchEvent(new StorageEvent('storage', { key }));
    });
    assert.equal(await page.locator('.status-text').textContent(), said);
  },

  async 'does not lose a song that it has no room to save'(page) {
    const title = () => page.inputValue('.song-headline');
    await rename(page, 'Zebra Crossing');
    await page.click('.menu >> text=Songs');
    await page.keyboard.press('Escape');
    await fillStorage(page);
    await rename(page, 'Owl');
    await loadSong(page, 'Something Moves');
    assert.equal(await title(), 'Owl');
    assert.match(await page.locator('.status-text').textContent(), /no room/);
    // It cannot be deleted without its last changes either.
    await page.click('.menu >> text=Songs');
    await page.click('.song-tools-btn');
    await page.click('.song-tools >> text=Delete');
    assert.equal(await title(), 'Owl');
    // A backup has it as it is now.
    const [file] = await Promise.all([page.waitForEvent('download'), page.click('text=Back up all')]);
    assert.deepEqual(JSON.parse(await readFile(await file.path(), 'utf8')).songs.map((s) => s.song.title), ['Owl']);
    await page.keyboard.press('Escape');
    await rename(page, 'Barn Owl');
    await loadSong(page, 'Something Moves');
    assert.equal(await title(), 'Barn Owl');
    // Once it is in a file, it can be left.
    await Promise.all([page.waitForEvent('download'), page.click('.menu >> text=Save')]);
    await loadSong(page, 'Something Moves');
    assert.equal(await title(), 'Something Moves');
  },

  async 'opens a link even if there is no room to keep it'(page) {
    const link = await songLink(page);
    await fillStorage(page);
    await page.evaluate((song) => (location.hash = `song=${song}`), link);
    await page.waitForFunction(() => document.querySelector('.song-headline').value === 'Something Moves');
    assert.match(await page.locator('.status-text').textContent(), /no room/);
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

  async 'goes back to the right place from a playing demo, even if busy'(page) {
    await rename(page, 'Zebra Crossing');
    await page.locator('.order-slot').nth(2).click();
    for (let i = 0; i < 3; i++) {
      await loadSong(page, 'Something Moves');
      await page.locator('.order-slot').nth(5).locator('.order-play').click();
      await page.waitForFunction(() => document.querySelector('.row.play'));
      await page.evaluate(() => {
        const busy = performance.now() + 300;
        while (performance.now() < busy);
        document.querySelector('.back-to').click();
      });
      await page.waitForFunction(() => !document.querySelector('.play.on'));
      assert.match(await page.locator('.order-slot').nth(2).getAttribute('class'), / on/);
    }
  },

  async 'opens a link pasted into the open page'(page, url) {
    const link = await songLink(page);
    await page.evaluate((song) => (location.hash = `song=${song}`), link);
    await page.waitForFunction(() => document.querySelector('.song-headline').value === 'Something Moves');
    assert.equal(page.url(), url);
  },

  async 'keeps a pattern name being typed while the song plays on'(page) {
    await page.locator('.pat-rows').fill('8');
    await page.locator('.pat-rows').blur();
    const cells = await page.locator('.grid-scroll .rows').textContent();
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    const name = page.locator('.pat-name');
    await name.fill('');
    await name.pressSequentially('Verse', { delay: 60 });
    await page.waitForFunction(() => document.querySelector('.pos').textContent.startsWith('01'));
    assert.equal(await name.inputValue(), 'Verse');
    await page.keyboard.press('Enter');
    // The page turns once the name is done.
    await page.waitForFunction(() => document.querySelector('.pat-name').value === 'Waking');
    await page.keyboard.press('Space');
    await page.locator('.order-slot').first().click();
    assert.equal(await name.inputValue(), 'Verse');
    assert.equal(await page.locator('.grid-scroll .rows').textContent(), cells);
  },

  async 'keeps its place in the song order, and never changes it by scrolling'(page) {
    const slots = page.locator('.order-slot');
    const order = () => page.locator('.order-pat').allTextContents();
    const selected = () => slots.evaluateAll((all) => all.findIndex((el) => el.matches('.on')));
    const before = await order();
    await slots.nth(2).hover();
    await page.mouse.wheel(0, 100);
    await page.mouse.wheel(-60, 0);
    assert.deepEqual(await order(), before);
    // Taking out an earlier slot leaves the selected one selected.
    await slots.nth(2).click();
    await slots.nth(0).hover();
    await slots.nth(0).locator('[title="Remove this slot"]').click();
    assert.equal(await selected(), 1);
    // A pattern twice in a row: the selection moves along all the same.
    await page.locator('.pat-rows').fill('8');
    await page.locator('.pat-rows').blur();
    await page.click('.add-slot');
    await slots.nth(1).locator('.order-play').click();
    await page.waitForFunction(() => document.querySelectorAll('.order-slot')[2].matches('.on.playing'));
    await page.keyboard.press('Space');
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

  async 'starts in a browser that blocks storage'(page, url) {
    const context = await page.context().browser().newContext();
    const visitor = await context.newPage();
    await visitor.addInitScript(() => Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('Blocked', 'SecurityError'); } }));
    await visitor.goto(url);
    await powerOn(visitor);
    await visitor.click('.version');
    await visitor.waitForSelector('dialog[open]');
    await context.close();
  },

  async 'tries again when the sound could not load'(page, url) {
    const context = await page.context().browser().newContext({ viewport: { width: 1440, height: 900 } });
    const visitor = await context.newPage();
    visitor.setDefaultTimeout(8000);
    await visitor.addInitScript(() => {
      // The first download of the engine fails.
      const { addModule } = AudioWorklet.prototype;
      AudioWorklet.prototype.addModule = async function () {
        AudioWorklet.prototype.addModule = addModule;
        throw new DOMException('Offline', 'AbortError');
      };
      const { postMessage } = MessagePort.prototype;
      MessagePort.prototype.postMessage = function (message, ...rest) {
        if (message?.type === 'song') window.sentSong = message.song;
        return postMessage.call(this, message, ...rest);
      };
    });
    await visitor.goto(url);
    await powerOn(visitor);
    await visitor.waitForFunction(() => document.querySelector('.status-text').textContent.startsWith('The sound could not start'));
    // A knob turned meanwhile counts too.
    await visitor.evaluate(async () => (await import('/src/state/store.ts')).store.setParam('cutoff', 321, 'test'));
    await visitor.keyboard.press('Space');
    await visitor.waitForFunction(() => parseInt(document.querySelector('.voices').textContent) > 0);
    assert.equal(await visitor.evaluate(() => window.sentSong.instruments[0].patch.cutoff), 321);
    await context.close();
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

const PHONE = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true };

/** Real touches, with several fingers if need be: each step is a list of [x, y], one per finger still down. */
async function touch(page, steps) {
  const cdp = await page.context().newCDPSession(page);
  let down = 0;
  for (const fingers of steps) {
    const type = fingers.length < down ? 'touchEnd' : fingers.length > down ? 'touchStart' : 'touchMove';
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: fingers.map(([x, y], id) => ({ x, y, id })) });
    down = fingers.length;
  }
}

const middle = async (locator) => {
  const { x, y, width, height } = await locator.boundingBox();
  return [x + width / 2, y + height * 0.7];
};

const phoneChecks = {
  async 'moves a slider with a finger, on the machine in use'(page) {
    await page.tap('.inst-row:has-text("Horizon Arp")');
    await page.tap('.tab:has-text("Synth")');
    const [strip, on] = await Promise.all(['.rack', '.rack-btn.on'].map((s) => page.locator(s).boundingBox()));
    assert.ok(on.x >= strip.x - 1 && on.x + on.width <= strip.x + strip.width + 1, 'the machine in use is out of sight');
    const slider = page.locator('.slider', { hasText: 'Cutoff' }).first();
    const slot = slider.locator('.sl-slot');
    await slot.evaluate((el) => el.scrollIntoView({ block: 'center' }));
    const before = await slider.locator('.k-value').textContent();
    const at = (await slot.boundingBox()).y;
    const [x, y] = await middle(slot);
    await touch(page, [[[x, y]], ...[8, 16, 24, 32, 40].map((d) => [[x, y - d]]), []]);
    assert.notEqual(await slider.locator('.k-value').textContent(), before);
    assert.equal(await slider.getAttribute('class'), 'knob slider');
    assert.equal((await slot.boundingBox()).y, at, 'the page scrolled');
  },

  async 'plays a song from the tape'(page) {
    await page.tap('.songs-btn');
    await page.tap('.song:has-text("Something Moves")');
    await page.waitForSelector('dialog', { state: 'detached' });
    await page.tap('.play');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    await page.tap('.play');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    // Nothing was being worked on, so there is nothing to go back to.
    assert.equal(await page.locator('.way-back').isVisible(), false);
  },

  async 'jumps to a part of a playing song'(page) {
    await page.tap('.play');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    await page.tap('.order-slot[data-pos="2"] .order-play');
    await page.waitForFunction(() => document.querySelector('.order-slot[data-pos="2"]').matches('.on.playing'));
    // Tapping a part opens it. The next start follows the song again.
    await page.tap('.order-slot[data-pos="3"] .order-name');
    await page.waitForTimeout(400);
    assert.match(await page.locator('.order-slot[data-pos="3"]').getAttribute('class'), / on/);
    await page.tap('.play');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    const top = () => page.evaluate(() => document.querySelector('.grid-scroll').scrollTop);
    const before = await top();
    await page.tap('.play');
    await page.waitForFunction((from) => document.querySelector('.grid-scroll').scrollTop > from + 40, before);
    await page.tap('.play');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
  },

  async 'plays chords on the piano, an octave at a time'(page) {
    const held = () => page.locator('.pk.held').evaluateAll((keys) => keys.map((k) => Number(k.dataset.note)));
    const [c, e, g] = await Promise.all([60, 64, 67].map((n) => middle(page.locator(`.pk[data-note="${n}"]`))));
    await touch(page, [[c], [c, e], [c, e, g]]);
    assert.deepEqual((await held()).sort(), [60, 64, 67]);
    await touch(page, [[c, e, g], []]);
    assert.deepEqual(await held(), []);
    await page.tap('.oct-btn >> nth=1');
    await page.waitForFunction(() => {
      const view = document.querySelector('.piano-view').getBoundingClientRect();
      return Math.abs(document.querySelector('.pk[data-note="72"]').getBoundingClientRect().left - view.left) < 2;
    });
  },

  async 'turns a knob by its dial, and scrolls the page by its label'(page) {
    await page.tap('.tab:has-text("Synth")');
    const knob = page.locator('.knob', { hasText: 'Width' }).first();
    await knob.scrollIntoViewIfNeeded();
    const value = () => knob.locator('.k-value').textContent();
    const top = () => page.evaluate(() => document.querySelector('.synth-view').scrollTop);
    const drag = async (locator) => {
      const [x, y] = await middle(locator);
      await touch(page, [[[x, y]], ...[10, 20, 30, 40, 50].map((d) => [[x, y - d]]), []]);
      await page.waitForTimeout(100);
    };
    const [value0, top0] = [await value(), await top()];
    await drag(knob.locator('svg'));
    const value1 = await value();
    assert.notEqual(value1, value0);
    assert.equal(await top(), top0);
    await drag(knob.locator('.k-label'));
    assert.equal(await value(), value1);
    assert.notEqual(await top(), top0);
  },

  async 'scrolls the pattern with a finger, and taps to place the cursor'(page) {
    const [x, y] = await middle(page.locator('.row[data-r="8"] [data-t="1"]'));
    await touch(page, [[[x, y]], ...[10, 30, 60, 90].map((d) => [[x - d, y]]), []]);
    await page.waitForFunction(() => document.querySelector('.grid-scroll').scrollLeft > 20);
    await touch(page, [[[x, y]], []]);
    assert.equal(await page.locator('.cur-row').getAttribute('data-r'), '8');
    assert.equal(await page.locator('.cell.sel').count(), 0);
  },
};

// Every page fits, without scrolling the window or losing a button off its edge.
for (const [width, height] of [[320, 568], [360, 640], [430, 800], [820, 1106], [844, 340]]) {
  phoneChecks[`fits a ${width} by ${height} touch screen`] = async (page) => {
    await rename(page, 'A Song with Quite a Long Title for a Small Screen');
    await loadSong(page, 'First Light');
    await page.setViewportSize({ width, height });
    await page.tap('.inst-row:has-text("Deep Machine")');
    for (const view of ['Tracker', 'Synth', 'Mixer']) {
      await page.tap(`.tab:has-text("${view}")`);
      const lost = await page.evaluate(() => [...document.querySelectorAll('.header button, .way-back button, .preset-nav button, .piano button')]
        .map((b) => [b.textContent, b.getBoundingClientRect()])
        .filter(([, box]) => box.width && (box.left < 0 || box.right > innerWidth || box.bottom > innerHeight))
        .map(([name]) => name));
      assert.deepEqual(lost, [], view);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
      const wide = await page.evaluate(() => [...document.querySelectorAll('.main .psec')].filter((s) => s.offsetParent && s.scrollWidth > s.clientWidth + 1).map((s) => s.textContent.slice(0, 20)));
      assert.deepEqual(wide, [], `${view} sections`);
      const main = await page.locator('.main').boundingBox();
      assert.ok(main.height > height * 0.38, `${view} is only ${main.height} high`);
    }
  };
}

const AT_ONCE = 4;
const only = process.argv.slice(2).join(' ');

await withApp(async (open, url) => {
  const queue = [
    ...Object.entries(checks).map(([name, check]) => [name, check, {}]),
    ...Object.entries(phoneChecks).map(([name, check]) => [`${name} (phone)`, check, PHONE]),
  ].filter(([name]) => name.includes(only));
  let failed = 0;
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, check, options] = next;
      const page = await open(options);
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
