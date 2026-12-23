// Uses the app in a real browser the way a person would, and checks what happens.
// Usage: npm run smoke [-- words in the names of the checks to run]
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
    assert.match(await page.locator('.brand-model').textContent(), /Bedrock/);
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
    await page.waitForFunction(() => /^peak −\d+\.\d dB$/.test(document.querySelector('.readout.top.right').textContent));
    await page.waitForFunction(() => /^loudest tone [\d.]+ Hz · [A-G][-#]\d$/.test(document.querySelector('.readout.bottom').textContent));
    await page.waitForTimeout(300);
    assert.ok((await lit()) > 500, 'the big scope draws the sound');
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    await page.keyboard.press('F1');
  },

  async 'brings back a scope that has gone deaf'(page) {
    await page.keyboard.press('Space');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    // Every analyser made so far hears nothing from here on.
    await page.evaluate(() => {
      const { prototype } = AnalyserNode;
      const read = prototype.getFloatTimeDomainData;
      const make = AudioContext.prototype.createAnalyser;
      const alive = new Set();
      AudioContext.prototype.createAnalyser = function () {
        const analyser = make.call(this);
        alive.add(analyser);
        return analyser;
      };
      prototype.getFloatTimeDomainData = function (data) {
        if (!alive.has(this)) return void data.fill(0);
        read.call(this, data);
        window.scopeHears = data.some((v) => v !== 0);
      };
    });
    await page.waitForFunction(() => window.scopeHears, null, { timeout: 5000 });
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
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
    for (const name of ['.version', '.menu >> text=Demos', '.menu >> text=?', '.side-hint']) {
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
    await page.reload();
    assert.equal(await page.inputValue('.pat-name'), 'Kitchen Table');
  },

  async 'opens a link pasted into the open page'(page, url) {
    const link = await page.evaluate(async () => {
      const [{ encodeSong }, { SONGS }] = await Promise.all([import('/src/song/link.ts'), import('/src/songs/index.ts')]);
      return encodeSong(SONGS[2].make());
    });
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
  async 'plays a song from the tape'(page) {
    await page.tap('.demos-btn');
    await page.tap('.demo:has-text("Something Moves")');
    await page.waitForSelector('dialog', { state: 'detached' });
    await page.tap('.play');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    await page.tap('.play');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    await page.tap('.undo');
    assert.equal(await page.locator('.inst-row:has-text("Rain City Brass")').count(), 1);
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
    await page.setViewportSize({ width, height });
    await page.tap('.inst-row:has-text("Deep Machine")');
    for (const view of ['Tracker', 'Synth', 'Mixer']) {
      await page.tap(`.tab:has-text("${view}")`);
      const lost = await page.evaluate(() => [...document.querySelectorAll('.header button, .preset-nav button, .piano button')]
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
