// Generated songs: one by one, without end, in the style someone chose, and one part of a song again.
import assert from 'node:assert/strict';
import { loadSong, powerOn } from '../browser.mjs';
import { inStore, playTheEnd, rename, until } from './helpers.mjs';

export const checks = {
  async 'stops writing songs when one that comes with the app is opened'(page) {
    for (const [title, tape] of [['Canon in D', 'Classics'], ['First Light', 'Demo tape']]) {
      await page.click('.menu >> text=Songs');
      await page.click('.songs-actions >> text=Non-stop');
      await page.waitForFunction(() => document.querySelector('.tbtn.play.on'));
      await page.click('.listening >> text=Tracker');
      await loadSong(page, title, tape);
      // Nothing was being worked on, so there is nothing to show above the page.
      assert.equal(await page.locator('.way-back').isVisible(), false, title);
    }
    await page.click('.play');
    await playTheEnd(page);
    await page.waitForTimeout(5500);
    assert.equal(await page.inputValue('.song-headline'), 'First Light');
  },

  async 'plays songs by chance without end, until you work on one'(page) {
    const title = () => page.inputValue('.song-headline');
    const nonStop = () => page.locator('.way-back .toggle').getAttribute('aria-pressed');
    const toTheEnd = () => playTheEnd(page);
    const another = (than) => page.waitForFunction((than) => document.querySelector('.song-headline').value !== than && document.querySelector('.tbtn.play.on'), than);
    await rename(page, 'Zebra Crossing');
    await page.click('.tbtn.loop');
    assert.equal(await page.locator('.tbtn.loop.on').count(), 1);
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Non-stop');
    await page.waitForFunction(() => document.querySelector('.tbtn.play.on'));
    await page.click('.listening >> text=Tracker');
    assert.equal(await nonStop(), 'true');
    // A pattern that loops would never end.
    assert.equal(await page.locator('.tbtn.loop.on').count(), 0);
    const first = await title();
    await toTheEnd();
    await another(first);
    // One that is kept as it is does not end it.
    const second = await title();
    await page.click('.way-back >> text=Keep it');
    assert.equal(await nonStop(), 'true');
    assert.equal(await page.locator('.way-back >> text=Keep it').isVisible(), false);
    await toTheEnd();
    await another(second);
    await page.waitForSelector(`.back-to:has-text("${second}")`);
    // One that is changed does.
    const third = await title();
    await rename(page, 'Mine Now');
    assert.equal(await page.locator('.way-back .toggle').isVisible(), false);
    await toTheEnd();
    await page.waitForTimeout(5500);
    assert.notEqual(third, 'Mine Now');
    assert.equal(await title(), 'Mine Now');
    assert.equal(await page.locator('.tbtn.play.on').count(), 1);
  },

  async 'does not go on by chance while you write, and stops doing so once you work'(page) {
    const title = () => page.inputValue('.song-headline');
    const isOn = () => page.locator('.way-back .toggle.on').isVisible();
    const start = async () => {
      await page.click('.menu >> text=Songs');
      await page.click('.songs-actions >> text=Non-stop');
      await page.waitForFunction(() => document.querySelector('.tbtn.play.on'));
      await page.click('.listening >> text=Tracker');
      assert.equal(await isOn(), true);
    };
    // One pattern over and over has no end.
    await start();
    await page.click('.tbtn.loop');
    assert.equal(await isOn(), false);
    await start();
    await page.keyboard.press('Shift+Space');
    assert.equal(await isOn(), false);
    // A knob or a note after it was kept.
    await start();
    await page.click('.way-back >> text=Keep it');
    assert.equal(await isOn(), true);
    await page.click('.tab >> text=Synth');
    await page.locator('.knob').first().focus();
    await page.keyboard.press('ArrowUp');
    assert.equal(await isOn(), false);
    await page.click('.tab >> text=Tracker');
    // A title that is being written belongs to the song that has just ended.
    await start();
    const notes = await page.evaluate(async () => JSON.stringify((await import('/src/state/store.ts')).store.song.patterns));
    await page.fill('.song-headline', 'My Tune');
    await playTheEnd(page);
    await page.waitForFunction(() => !document.querySelector('.tbtn.play.on'));
    await page.waitForTimeout(800);
    await page.press('.song-headline', 'Enter');
    await page.waitForTimeout(800);
    assert.equal(await title(), 'My Tune');
    assert.equal(await page.evaluate(async () => JSON.stringify((await import('/src/state/store.ts')).store.song.patterns)), notes);
  },

  async 'plays without end from the front cover, on a screen for listening'(page) {
    const title = () => page.locator('.listen-title').textContent();
    const at = () => page.evaluate(() => import('/src/state/store.ts').then(({ store: { transport: t, paused } }) => ({ row: t.order * 128 + t.row, paused })));
    const plays = () => page.waitForSelector('.listen-btn.play.on');
    await rename(page, 'Zebra Crossing');
    await page.reload();
    await page.click('.power-non-stop');
    await plays();
    const first = await title();
    // A pause stands still, and the space bar works as elsewhere.
    await page.waitForTimeout(400);
    await page.click('.listen-btn.play');
    await page.waitForSelector('.listen-btn.play:not(.on)');
    await page.waitForTimeout(150);
    const before = await at();
    await page.waitForTimeout(500);
    assert.deepEqual(await at(), before);
    assert.equal(before.paused, true);
    // Not the button that was clicked last.
    await page.focus('.listen-btn[title="Next song"]');
    await page.keyboard.press('Space');
    await plays();
    assert.equal(await title(), first);
    await until(page, ({ transport: t }, row) => t.order * 128 + t.row > row && t.order * 128 + t.row < row + 16, before.row);
    // Another one, and back.
    await page.click('.listen-btn[title="Next song"]');
    const second = await title();
    assert.notEqual(second, first);
    await page.click('.listen-btn[title="Previous song"]');
    assert.equal(await title(), first);
    // The list has both, and the one that is open is marked. Going back does not take the other one away.
    assert.deepEqual(await page.locator('.listen-item').allTextContents(), [first, second]);
    await page.click(`.listen-item >> text="${second}"`);
    assert.equal(await title(), second);
    await page.click(`.listen-item >> text="${first}"`);
    assert.equal(await page.locator('.listen-list .on').textContent(), first);
    // One that is kept stays when the next one starts by itself.
    await page.click('.listen-btn.keep');
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Kept');
    await plays();
    await playTheEnd(page);
    await page.waitForFunction((than) => document.querySelector('.listen-title').textContent !== than, first);
    assert.equal(await page.locator('.listen-btn.keep').isEnabled(), true);
    // Going back to it opens the one that was saved, and another song still follows.
    const third = await title();
    await page.click(`.listen-item >> text="${first}"`);
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Kept');
    await plays();
    await playTheEnd(page);
    await page.waitForFunction((not) => !not.includes(document.querySelector('.listen-title').textContent), [first, second, third]);
    // Choosing a style goes to a song in it at once, but not if this one is in it.
    await page.selectOption('.listening select', { label: 'No beat' });
    assert.match(await page.locator('.listen-style').textContent(), /^No beat · .+ on [A-G]#?\s·\s\d\/\d$/);
    const quiet = await title();
    await page.selectOption('.listening select', { label: 'Without a kick drum' });
    assert.equal(await title(), quiet);
    // The tracker shows the same song, which plays on. Non-stop leads back to it.
    await plays();
    await page.click('.listening >> text=Tracker');
    assert.equal(await page.inputValue('.song-headline'), quiet);
    await page.waitForSelector('.tbtn.play.on');
    await page.click('.menu >> text=Songs');
    await page.click('.cassette:has-text("My songs")');
    assert.deepEqual((await page.locator('.song b').allTextContents()).sort(), [first, 'Zebra Crossing'].sort());
    // Another cassette is for this song too. If it was paused, it goes on.
    await page.click('.cassette.blank');
    await page.fill('.tape-name', 'Car');
    await page.press('.tape-name', 'Enter');
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.pause()));
    await page.click('.songs-actions >> text=Non-stop');
    assert.equal(await title(), quiet);
    await plays();
    // Coming back once more, without choosing a cassette, leaves it at that.
    await page.click('.listening >> text=Tracker');
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Non-stop');
    await page.click('.listen-btn.keep');
    // The button that was clicked is off now, and the space bar still works. So it does after a choice from the list.
    for (const mark of [':not(.on)', '.on']) {
      await page.keyboard.press('Space');
      await page.waitForSelector(`.listen-btn.play${mark}`);
    }
    await page.focus('.listening select');
    await page.keyboard.press('Space');
    await page.waitForSelector('.listen-btn.play:not(.on)');
    await page.click('.listening >> text=Tracker');
    await page.click('.menu >> text=Songs');
    await page.click('.cassette:has-text("Car")');
    assert.deepEqual(await page.locator('.song b').allTextContents(), [quiet]);
    // One that was changed in the tracker is kept as well, and opens from the list as it is now.
    await page.click('.songs-actions >> text=Non-stop');
    await page.click('.listen-btn[title="Next song"]');
    await page.click('.listening >> text=Tracker');
    await rename(page, 'Mine Now');
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Non-stop');
    await page.click('.listen-item >> text=Mine Now');
    assert.equal(await title(), 'Mine Now');
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Kept');
  },

  async 'lists the songs heard as they are now, also after a full storage and a copy'(page) {
    const title = () => page.locator('.listen-title').textContent();
    const items = () => page.locator('.listen-item').allTextContents();
    const nonStop = async () => {
      await page.click('.menu >> text=Songs');
      await page.click('.songs-actions >> text=Non-stop');
    };
    await nonStop();
    const first = await title();
    // There is no room to keep it, and so it does not go on. Once there is, it is kept, and the screen stays as it is.
    await page.evaluate(() => {
      window.setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = () => {
        throw new DOMException('Full', 'QuotaExceededError');
      };
    });
    await page.click('.listen-btn.keep');
    await playTheEnd(page);
    assert.equal(await title(), first);
    await page.evaluate(() => (Storage.prototype.setItem = window.setItem));
    await page.click('.listen-btn.keep');
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Kept');
    assert.deepEqual(await items(), [first]);
    // A copy has a title of its own, and does not take the place of the song.
    await inStore(page, (store) => {
      const { songId, library } = store;
      library.copy(songId);
      store.openSaved(library.songs().find((s) => s.id !== songId).id);
    });
    await page.click('.listening >> text=Tracker');
    await nonStop();
    assert.equal((await items())[0], first);
    await page.click(`.listen-item >> text="${first}"`);
    await page.click('.listening >> text=Tracker');
    // One in the trash is generated again, with the title it had.
    await rename(page, 'Mine Now');
    await inStore(page, (store) => {
      window.trashed = store.songId;
      store.trashSong(store.songId);
    });
    await nonStop();
    assert.equal((await items())[0], first);
    await page.click(`.listen-item >> text="${first}"`);
    assert.equal(await title(), first);
    // Kept again, it is a new song, also if the other one has come back.
    await inStore(page, (store) => store.library.restore(window.trashed));
    await page.click('.listen-btn.keep');
    assert.equal((await items())[0], await title());
    // A cassette can go on with the same song. Once that ends, it is only a song, and next goes on with the cassette.
    await page.evaluate(async () => {
      const { player } = await import('/src/ui/player.ts');
      const { store } = await import('/src/state/store.ts');
      player.playTape('mine', store.library.songsOn('mine').findIndex((s) => s.id === store.songId));
      player.onlyThis();
    });
    assert.equal(await page.locator('.listen-more').isVisible(), false);
    assert.equal(await page.locator('.listen-item').count(), 0);
    await page.click('.listening >> text=Tracker');
    await nonStop();
    // The list was hidden on the small screen, and shows the song that plays when there is room again.
    for (let i = 0; i < 16; i++) await page.click('.listen-btn[title="Next song"]');
    await page.setViewportSize({ width: 800, height: 700 });
    await page.click('.listen-btn[title="Next song"]');
    await page.setViewportSize({ width: 1000, height: 640 });
    await inStore(page, (store) => store.emit('library'));
    const [list, on] = await Promise.all(['.listen-list', '.listen-list .on'].map((name) => page.locator(name).boundingBox()));
    assert.ok(on.y >= list.y - 1 && on.y + on.height <= list.y + list.height + 1);
  },

  async 'writes songs by chance, and keeps only the ones you want'(page) {
    const title = () => page.inputValue('.song-headline');
    const strip = (text) => page.click(`.way-back >> text=${text}`);
    await rename(page, 'Zebra Crossing');
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Surprise me');
    await page.waitForFunction(() => document.querySelector('.tbtn.play.on'));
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

  async 'writes songs in the style you choose, and remembers it'(page) {
    const kinds = () => page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.song.instruments.map((i) => i.kind)));
    const message = () => page.locator('.status-text').textContent();
    await page.click('.menu >> text=Songs');
    await page.selectOption('.songs-actions select', { label: 'Strings and voices' });
    await page.click('.songs-actions >> text=Surprise me');
    for (let i = 0; i < 3; i++) {
      assert.match(await message(), /style: strings and voices/);
      assert.equal((await kinds()).includes('drums'), false);
      await page.click('.way-back >> text=Another one');
    }
    await page.reload();
    await powerOn(page);
    await page.click('.menu >> text=Songs');
    assert.equal(await page.locator('.songs-actions select').inputValue(), 'strings');
    // With several to choose from, one never follows itself.
    await page.selectOption('.songs-actions select', { label: 'Without a kick drum' });
    await page.click('.songs-actions >> text=Surprise me');
    let before = '';
    for (let i = 0; i < 8; i++) {
      const [, style] = (await message()).match(/style: ([^,]+), scale: .+ on [A-G]/);
      assert.notEqual(style, 'band');
      assert.notEqual(style, before);
      before = style;
      await page.click('.way-back >> text=Another one');
    }
  },

  async 'rolls one part of a song again, or its band'(page) {
    const names = () => page.locator('.inst-label').allTextContents();
    assert.equal(await page.locator('.die').count(), 0);
    await page.click('.menu >> text=Songs');
    await page.selectOption('.songs-actions select', { label: 'Band' });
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
};
