// Writing patterns, and following a song through them.
import assert from 'node:assert/strict';
import { loadSong } from '../browser.mjs';

export const checks = {
  async 'plays the opening song, and the playhead moves'(page) {
    await page.keyboard.press('Space');
    await page.waitForFunction(() => /^00 · 00 · 0[3-9]/.test(document.querySelector('.pos').textContent));
    await page.waitForFunction(() => parseInt(document.querySelector('.voices').textContent) > 0);
    assert.equal(await page.locator('.row.play').count(), 1);
    await page.keyboard.press('Space');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
  },

  async 'selects one track, then the whole pattern'(page) {
    const selected = () => page.evaluate(() => import('/src/state/store.ts').then(({ store: { selection: s } }) => s && [s.r0, s.t0, s.r1, s.t1]));
    await page.keyboard.press('Tab');
    for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ControlOrMeta+KeyA');
    assert.deepEqual(await selected(), [0, 1, 63, 1]);
    for (let i = 0; i < 2; i++) {
      await page.keyboard.press('ControlOrMeta+KeyA');
      assert.deepEqual(await selected(), [0, 0, 63, 9]);
    }
    // The next track is added to one that is selected.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ControlOrMeta+KeyA');
    await page.keyboard.press('Shift+ArrowRight');
    assert.deepEqual(await selected(), [0, 1, 63, 2]);
    await page.locator('.row[data-r="6"] [data-t="1"]').click();
    await page.keyboard.press('Shift+End');
    assert.deepEqual(await selected(), [6, 1, 63, 1]);
    // From where it began, upwards.
    await page.keyboard.press('Shift+Home');
    assert.deepEqual(await selected(), [6, 1, 0, 1]);
    // Back to front, that is a whole track too.
    await page.keyboard.press('End');
    await page.keyboard.press('Shift+Home');
    await page.keyboard.press('ControlOrMeta+KeyA');
    assert.deepEqual(await selected(), [0, 0, 63, 9]);
  },

  async 'leaves what is on a button alone while the song plays'(page) {
    // Safari forgets a click if the text under it is replaced between pressing and letting go.
    await page.click('.play');
    await page.waitForSelector('.play.on');
    const replaced = await page.evaluate(async () => {
      const found = new Set();
      const watch = new MutationObserver((changes) => changes.forEach(({ target }) => {
        const el = target.nodeType === Node.ELEMENT_NODE ? target : target.parentElement;
        if (el?.closest('button, select') && getComputedStyle(el).pointerEvents !== 'none') found.add(el.className);
      }));
      watch.observe(document.body, { childList: true, characterData: true, subtree: true });
      await new Promise((done) => setTimeout(done, 2000));
      watch.disconnect();
      return [...found];
    });
    assert.deepEqual(replaced, []);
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

  async 'shows on the piano what the selected instrument plays'(page) {
    // Everything that lit up in a while, from the moment it is asked.
    const seen = (ms) => page.evaluate(async (ms) => {
      const notes = new Set();
      for (const end = performance.now() + ms; performance.now() < end; await new Promise(requestAnimationFrame)) {
        for (const key of document.querySelectorAll('.pk.played')) notes.add(Number(key.dataset.note));
      }
      return [...notes];
    }, ms);
    await loadSong(page, 'Something Moves');
    const lit = () => page.locator('.pk.played').count();
    assert.equal(await lit(), 0);
    const written = (index) => page.evaluate(async (index) => {
      const { store } = await import('/src/state/store.ts');
      return store.song.patterns.flatMap((p) => p.cells.flat()).filter((c) => c.inst === index && c.note >= 0).map((c) => c.note);
    }, index);
    await page.click('.order-slot >> nth=4');
    await page.click('.play');
    for (const name of ['Tunnel Kit', 'Raider Pulse']) {
      const row = page.locator('.inst-row', { hasText: name });
      await row.click();
      const index = parseInt(await row.locator('.inst-idx').textContent(), 16);
      await page.waitForFunction(() => document.querySelector('.pk.played'));
      const notes = await seen(2500);
      const own = await written(index);
      assert.ok(notes.length > 0, `${name} lit nothing`);
      assert.deepEqual(notes.filter((n) => !own.includes(n)), [], name);
    }
    await page.click('.play');
    await page.waitForFunction(() => !document.querySelector('.pk.played'));
  },

  async 'lets a piano key go up between fast strokes on the same drum'(page) {
    const ups = await page.evaluate(async () => {
      const { store } = await import('/src/state/store.ts');
      store.change((s) => {
        s.bpm = 125;
        for (const row of s.patterns[0].cells) Object.assign(row[7], { note: 64, inst: 4 });
      });
      store.selectInstrument(4);
      const key = document.querySelector('.pk[data-note="64"]');
      const { animate } = key;
      let ups = 0;
      key.animate = (...args) => {
        ups++;
        return animate.apply(key, args);
      };
      await store.play();
      await new Promise((done) => setTimeout(done, 3000));
      return ups;
    });
    // A stroke every 120 ms.
    assert.ok(ups > 12, `it went up ${ups} times`);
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

  async 'records what is played into the row that plays'(page) {
    await page.click('.menu >> text=New');
    await page.locator('.row[data-r="30"] [data-t="1"] [data-c="0"]').click();
    await page.click('.tbtn.loop');
    await page.click('.tbtn.rec', { modifiers: ['Shift'] });
    await page.waitForSelector('.row.play .cell.rec[data-t="1"]');
    assert.equal(await page.locator('.tbtn.rec.on.live').count(), 1);
    const written = () => page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.pattern.cells.flatMap((cells, r) => cells.flatMap((c, t) => (c.note === -1 ? [] : [[r, t, c.note]])))));
    const row = () => page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.transport.row));
    const starts = [];
    for (const key of ['KeyZ', 'KeyC']) {
      starts.push(await row());
      await page.keyboard.down(key);
      await page.waitForTimeout(500);
      await page.keyboard.up(key);
      await page.waitForTimeout(2000);
    }
    const notes = await written();
    assert.deepEqual(notes.map(([, t, note]) => [t, note]), [[1, 60], [1, -2], [1, 64], [1, -2]]);
    // The browser that runs this is not a steady player, so a row more or less is fine.
    [notes[0], notes[2]].forEach(([r], i) => assert.ok(Math.abs(r - starts[i]) <= 2, `in row ${r}, played in ${starts[i]}`));
    assert.ok(notes[1][0] > notes[0][0] && notes[3][0] > notes[2][0]);
    assert.equal(await page.locator('.row.cur-row').getAttribute('data-r'), '30');
    await page.keyboard.press('Space');
    // One recording is one step.
    await page.keyboard.press('ControlOrMeta+z');
    assert.deepEqual(await written(), []);
    assert.match(await page.locator('.status-text').textContent(), /^Undone: 4 cells of /);

    // In the other columns, keys change the cell at the cursor as before.
    await page.locator('.row[data-r="30"] [data-t="1"] [data-c="4"]').click();
    await page.keyboard.press('Space');
    await page.waitForSelector('.play.on');
    await page.keyboard.press('Escape');
    await page.keyboard.press('Digit1');
    assert.deepEqual(await written(), []);
    assert.equal(await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.pattern.cells[30][1].vol >= 0)), true);
    await page.keyboard.press('Space');
    await page.keyboard.press('ControlOrMeta+z');

    // With Follow off, notes go to the cursor.
    await page.locator('.row[data-r="30"] [data-t="1"] [data-c="0"]').click();
    await page.click('text=Follow');
    await page.keyboard.press('Space');
    await page.waitForSelector('.play.on');
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyZ');
    assert.deepEqual(await written(), [[30, 1, 60]]);
    assert.equal(await page.locator('.cell.rec').count(), 0);
    await page.keyboard.press('Space');
  },

  async 'shows for a moment what a key has changed'(page) {
    const shown = () => page.locator('.popup.shown').textContent();
    for (const [key, text] of [['Shift+BracketRight', 'Step2'], ['Shift+BracketRight', 'Step3'], ['BracketLeft', 'Octave3'], ['Alt+ArrowDown', 'Instrument 01Bedrock Bass'], ['Escape', 'Edit modeOn'], ['Escape', 'Edit modeOff']]) {
      await page.keyboard.press(key);
      assert.equal(await shown(), text);
    }
    // It is not in the way of the mouse, and goes away.
    assert.ok(await page.evaluate(() => !document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('.popup')));
    await page.waitForSelector('.popup', { state: 'hidden' });
  },

  async 'switches edit mode off while the song plays, and on again after it'(page) {
    const editing = () => page.locator('.tbtn.rec').getAttribute('aria-pressed');
    const stopped = () => page.waitForSelector('.tbtn.play:not(.on)');
    const cells = () => page.evaluate(() => import('/src/state/store.ts').then(({ store }) => JSON.stringify(store.song.patterns)));
    await page.locator('.row[data-r="9"] [data-t="3"] [data-c="0"]').click();
    await page.keyboard.press('Escape');
    assert.equal(await editing(), 'true');
    const before = await cells();
    for (const start of [() => page.keyboard.press('Space'), () => page.keyboard.press('Enter'), () => page.click('.play'), () => page.click('.order-slot.on .order-play')]) {
      await start();
      await page.waitForSelector('.play.on');
      assert.equal(await editing(), 'false');
      await page.keyboard.press('KeyZ');
      await page.click('.play');
      await stopped();
      await page.waitForSelector('.tbtn.rec.on');
    }
    assert.equal(await cells(), before);
    // What is chosen during the song stays after it.
    await page.keyboard.press('Space');
    await page.waitForSelector('.play.on');
    await page.click('.tbtn.rec');
    await page.waitForSelector('.tbtn.rec.live');
    await page.click('.tbtn.rec');
    await page.keyboard.press('Space');
    await stopped();
    assert.equal(await editing(), 'false');
    // It does not follow into another song.
    await page.keyboard.press('Escape');
    await page.keyboard.press('Space');
    await page.waitForSelector('.play.on');
    await page.click('.menu >> text=New');
    await stopped();
    await page.waitForTimeout(300);
    assert.equal(await editing(), 'false');
  },

  async 'stays where the song stopped, also if edit mode comes back'(page) {
    await page.locator('.row[data-r="0"] [data-t="0"] [data-c="0"]').click();
    await page.keyboard.press('Escape');
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => { store.pauseEditing(); store.audio.play('pattern', 0, 0, 44); }));
    await page.waitForFunction(() => Number(document.querySelector('.row.play')?.dataset.r) > 45);
    const top = () => page.locator('.grid-scroll').evaluate((el) => el.scrollTop);
    await page.keyboard.press('Space');
    await page.waitForSelector('.tbtn.rec.on');
    await page.waitForTimeout(300);
    assert.ok((await top()) > 300, `it went back to ${await top()}`);
  },

  async 'does not write into another song that starts at once'(page) {
    await page.click('.menu >> text=Songs');
    await page.click('text=Surprise me');
    await page.waitForSelector('.tbtn.play.on');
    await page.keyboard.press('Escape');
    await page.waitForSelector('.tbtn.rec.live');
    await page.click('.way-back >> text=Another one');
    await page.waitForTimeout(400);
    await page.waitForSelector('.tbtn.play.on');
    assert.equal(await page.locator('.tbtn.rec').getAttribute('aria-pressed'), 'false');
  },

  async 'does not say that it records without sound'(page) {
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => {
      Object.defineProperty(store.audio, 'running', { get: () => false });
      store.audio.start = () => Promise.reject(new Error('offline'));
    }));
    await page.click('.tbtn.rec', { modifiers: ['Shift'] });
    assert.match(await page.locator('.status-text').textContent(), /^The sound could not start/);
  },

  async 'says what undo changed, and goes there'(page) {
    const message = () => page.locator('.status-text').textContent();
    const undo = () => page.keyboard.press('ControlOrMeta+z');
    await page.locator('.row[data-r="9"] [data-t="3"] [data-c="0"]').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyZ');
    await page.keyboard.press('Escape');
    await page.click('.inst-row >> nth=3');
    await page.keyboard.press('F2');
    await page.click('.sw-btn:has-text("Pulse") >> nth=0');
    await page.click('.inst-row >> nth=0');
    await page.keyboard.press('F3');
    await page.click('.order-slot[data-pos="4"]');

    await undo();
    assert.equal(await message(), 'Undone: Rain City Brass, Tone I: Wave Saw → Pulse');
    assert.ok(await page.locator('.synth-view').isVisible());
    assert.match(await page.locator('.inst-row.on').textContent(), /Rain City Brass/);
    await undo();
    assert.equal(await message(), 'Undone: Bass in Dawn, row 09: empty → C-4 00');
    assert.ok(await page.locator('.tracker-view').isVisible());
    assert.equal(await page.locator('.row.cur-row').getAttribute('data-r'), '9');
    assert.equal(await page.locator('.cur-cell').getAttribute('data-t'), '3');
    assert.equal(await page.locator('.pat-name').inputValue(), 'Dawn');
    await page.keyboard.press('ControlOrMeta+Shift+z');
    assert.equal(await message(), 'Redone: Bass in Dawn, row 09: empty → C-4 00');
    assert.match(await page.locator('.row[data-r="9"] [data-t="3"]').textContent(), /^C-4/);
  },

  async 'undoes a note from the mixer while following the song'(page) {
    await page.locator('.row[data-r="9"] [data-t="3"] [data-c="0"]').click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyZ');
    await page.keyboard.press('Escape');
    await page.click('.order-slot[data-pos="1"] .order-play');
    await page.waitForFunction(() => /^01 · 01/.test(document.querySelector('.pos').textContent));
    await page.keyboard.press('F3');
    // The mixer does not turn the pages of the tracker, so the store still has the first one there.
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => (store.patternIndex = 0)));
    await page.keyboard.press('ControlOrMeta+z');
    assert.match(await page.locator('.status-text').textContent(), /^Undone: Bass in Dawn, row 09/);
    assert.ok(await page.locator('.mixer-view').isVisible());
  },

  async 'forgets a selection that undo cuts off'(page) {
    const undo = () => page.keyboard.press('ControlOrMeta+z');
    await page.locator('.pat-rows').fill('80');
    await page.locator('.pat-rows').blur();
    await page.keyboard.press('Escape');
    await page.locator('.row[data-r="0"] [data-t="0"]').click();
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('ControlOrMeta+c');
    await page.locator('.row[data-r="70"] [data-t="0"]').click();
    await page.keyboard.press('ControlOrMeta+v');
    await undo();
    assert.equal(await page.locator('.cell.sel').count(), 2);
    await undo();
    assert.equal(await page.locator('.cell.sel').count(), 0);
    await page.keyboard.press('ControlOrMeta+c');
  },

  async 'selects by dragging and with Shift'(page) {
    await page.locator('.row[data-r="2"] [data-t="1"]').click();
    await page.locator('.row[data-r="5"] [data-t="1"]').click({ modifiers: ['Shift'] });
    assert.equal(await page.locator('.cell.sel').count(), 4);
    assert.equal(await page.evaluate(() => getSelection().toString()), '');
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

  async 'fills the rows between two values of the selection'(page) {
    await page.click('.pattern-bar >> text=New');
    const cell = (row, col) => page.locator(`.row[data-r="${row}"] [data-t="0"] [data-c="${col}"]`);
    const type = async (row, col, keys) => {
      await cell(row, col).click();
      for (const key of keys) await page.keyboard.press(key);
    };
    const text = (row) => page.locator(`.row[data-r="${row}"] [data-t="0"]`).textContent();
    const button = page.locator('.pattern-bar >> text=Fill');
    assert.equal(await button.isVisible(), false);
    await page.keyboard.press('Escape');
    await type(0, 5, ['c', '4', '0']);
    await type(8, 5, ['c', '8', '0']);
    await cell(0, 5).click();
    const barHeight = () => page.locator('.pattern-bar').evaluate((el) => el.offsetHeight);
    const height = await barHeight();
    await cell(8, 5).click({ modifiers: ['Shift'] });
    assert.ok(await button.isVisible());
    // The pattern does not move under the mouse when the button appears.
    assert.equal(await barHeight(), height);
    await page.keyboard.press('ControlOrMeta+i');
    assert.equal(await page.locator('.popup.shown').textContent(), 'Filled7 rows');
    assert.match(await text(4), /C60$/);
    // One undo takes all of it back. The button does the same as the keys.
    await page.keyboard.press('ControlOrMeta+z');
    assert.doesNotMatch(await text(4), /C60/);
    assert.match(await text(8), /C80$/);
    await cell(0, 5).click();
    await cell(8, 5).click({ modifiers: ['Shift'] });
    await button.click();
    assert.match(await text(4), /C60$/);
    await button.click();
    assert.equal(await page.locator('.popup.shown').textContent(), 'FillNothing to fill');
    // After the last value is changed, Shift replaces the steps.
    await type(8, 5, ['c', 'c', '0']);
    await cell(0, 5).click();
    await cell(8, 5).click({ modifiers: ['Shift'] });
    await button.click();
    assert.match(await text(4), /C60$/);
    await button.click({ modifiers: ['Shift'] });
    assert.match(await text(4), /C80$/);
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

  async 'moves a part of the song by dragging it'(page) {
    const order = async () => (await page.locator('.order-name').allTextContents()).join(' ');
    const selected = () => page.locator('.order-slot.on').getAttribute('data-pos');
    const drag = async (from, to, below) => {
      await page.locator(`.order-slot[data-pos="${from}"] .order-name`).hover();
      await page.mouse.down();
      const { x, y, height } = await page.locator(`.order-slot[data-pos="${to}"]`).boundingBox();
      await page.mouse.move(x + 90, y + height * (below ? 0.8 : 0.2), { steps: 6 });
    };
    const before = await order();
    assert.equal(before, 'Dawn Waking Signal Raid Raid II Raid Raid II Afterglow');
    // The song plays Signal, which gets another place.
    await page.click('.order-slot[data-pos="2"] .order-play');
    await page.waitForSelector('.order-slot[data-pos="2"].playing');
    await drag(0, 3, true);
    assert.equal(await page.locator('.order-slot.drop-before').getAttribute('data-pos'), '4');
    await page.mouse.up();
    assert.equal(await order(), 'Waking Signal Raid Dawn Raid II Raid Raid II Afterglow');
    await page.waitForFunction(() => /^01 · 02 · /.test(document.querySelector('.pos').textContent));
    assert.equal(await page.locator('.order-slot.playing').getAttribute('data-pos'), '1');
    await page.waitForTimeout(400);
    assert.match(await page.locator('.pos').textContent(), /^01 · 02 · /);
    await page.keyboard.press('Space');
    // The selected one itself, to the end.
    await drag(1, 7, true);
    assert.equal(await page.locator('.order-slot.drop-after').count(), 1);
    await page.mouse.up();
    assert.equal(await order(), 'Waking Raid Dawn Raid II Raid Raid II Afterglow Signal');
    assert.equal(await selected(), '7');
    // Esc puts it back, and letting go afterwards opens nothing.
    await drag(2, 0, false);
    await page.keyboard.press('Escape');
    await page.locator('.order-slot[data-pos="2"] .order-name').hover();
    await page.mouse.up();
    assert.equal(await selected(), '7');
    assert.equal(await page.locator('.picked, .drop-before, .drop-after').count(), 0);
    assert.equal(await order(), 'Waking Raid Dawn Raid II Raid Raid II Afterglow Signal');
    assert.equal(await page.locator('.tracker-view.editing').count(), 0);
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await page.locator('.status-text').textContent(), 'Undone: Signal moved from slot 01 to 07');
    assert.equal(await selected(), '1');
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await order(), before);
    // A click still opens a slot.
    await page.click('.order-slot[data-pos="4"] .order-name');
    assert.equal(await selected(), '4');
  },

  async 'moves parts in a narrow window, and lets go when something comes in between'(page) {
    const order = async () => (await page.locator('.order-pat').allTextContents()).join(' ');
    const center = async (pos, x = 0.5) => {
      const box = await page.locator(`.order-slot[data-pos="${pos}"]`).boundingBox();
      return [box.x + box.width * x, box.y + box.height * 0.7];
    };
    const pick = async (from, to, x) => {
      await page.mouse.move(...await center(from));
      await page.mouse.down();
      await page.mouse.move(...await center(to, x), { steps: 5 });
    };
    await page.setViewportSize({ width: 850, height: 800 });
    await pick(0, 2, 0.8);
    await page.mouse.up();
    assert.equal(await order(), '01 02 00 03 04 03 04 05');

    // The list changes under the pointer.
    await pick(3, 1, 0.2);
    assert.equal(await page.locator('.picked').count(), 1);
    await page.keyboard.press('ControlOrMeta+z');
    await page.mouse.move(...await center(0));
    assert.equal(await page.locator('.picked').count(), 0);
    await page.mouse.up();
    assert.equal(await order(), '00 01 02 03 04 03 04 05');

    // Let go in another window: the next click is a real one.
    await pick(0, 2, 0.8);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.evaluate(() => (window.lost = (e) => e.stopImmediatePropagation(), window.addEventListener('pointerup', window.lost, { capture: true })));
    await page.mouse.up();
    await page.evaluate(() => window.removeEventListener('pointerup', window.lost, { capture: true }));
    await page.click('.play');
    await page.waitForSelector('.play.on');
    await page.click('.play');

    // In a loop, the slot that plays stays the selected one.
    await page.click('.order-slot[data-pos="1"] .order-name');
    await page.click('.tbtn.loop');
    await page.click('.play');
    await page.waitForFunction(() => /^01 · 01/.test(document.querySelector('.pos').textContent) && document.querySelector('.play.on'));
    await pick(1, 2, 0.8);
    await page.mouse.up();
    await page.waitForTimeout(500);
    assert.equal(await page.locator('.order-slot.on').getAttribute('data-pos'), '2');
    await page.click('.play');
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
};
