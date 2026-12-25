// Keeping, opening and sharing songs, the dialogs, and what happens when the browser does not help.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadSong, powerOn } from '../browser.mjs';
import { fillStorage, inStore, playTheEnd, rename, songLink } from './helpers.mjs';

export const checks = {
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
    assert.deepEqual(await page.locator('.song b').allTextContents(), ['Zebra Crossing', 'Something Moves', 'Something Moves 2']);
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
    // It comes last on the other one, wherever it was before.
    assert.deepEqual(await songs(), ['Zebra Crossing', 'Owl']);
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

  async 'puts the songs of a cassette in order, and plays it'(page) {
    const songs = async () => (await page.locator('.song-list .song b').allTextContents()).join(' ');
    const row = (title) => page.locator(`.song-row:has-text("${title}")`);
    const playing = (title) => page.waitForFunction((t) => document.querySelector('.song-headline').value === t && document.querySelector('.play.on'), title);
    const note = () => page.locator('.way-back-note').textContent();
    await rename(page, 'One');
    for (const title of ['Two', 'Three']) {
      await page.click('.menu >> text=New');
      await rename(page, title);
    }
    await page.click('.menu >> text=Songs');
    assert.equal(await songs(), 'One Two Three');
    // Dragging does not open the song that is let go.
    await row('Three').hover();
    await page.mouse.down();
    const { x, y } = await row('One').boundingBox();
    await page.mouse.move(x + 90, y + 6, { steps: 6 });
    assert.match(await row('One').getAttribute('class'), /drop-before/);
    // Escape lets go, and the window stays open.
    await page.keyboard.press('Escape');
    await page.mouse.up();
    assert.equal(await songs(), 'One Two Three');
    await row('Three').hover();
    await page.mouse.down();
    await page.mouse.move(x + 90, y + 6, { steps: 6 });
    await page.mouse.up();
    assert.equal(await songs(), 'Three One Two');
    await row('One').locator('.song-tools-btn').click();
    await page.click('.song-tools >> [title="Move down on this cassette"]');
    assert.equal(await songs(), 'Three Two One');
    assert.ok(await page.locator('.song-tools >> [title="Move down on this cassette"]').isDisabled());
    // A cassette plays from its first song, and after the last it starts again.
    await page.click('text=Play cassette');
    await playing('Three');
    // On the screen for listening, a click in the list plays that song. The strip leads back to the screen.
    const label = () => page.locator('.listen-style').textContent();
    assert.equal(await label(), 'My songs, song 1 of 3');
    assert.deepEqual(await page.locator('.listen-item').allTextContents(), ['Three', 'Two', 'One']);
    await page.click('.listen-item >> text=One');
    await playing('One');
    assert.equal(await page.locator('.listen-list .on').textContent(), 'One');
    assert.equal(await page.locator('.listen-item[aria-current="true"]').textContent(), 'One');
    // A long message can be read to its end.
    const full = 'There is no room left in the browser to save this song. Press Save to keep it as a file, or empty the trash under Songs.';
    await inStore(page, (store, text) => store.status(text), full);
    assert.ok(await page.locator('.listen-note').evaluate((el) => el.textContent.length > 100 && el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight));
    await page.click('.listen-btn[title="Next song"]');
    await playing('Three');
    await page.click('.listen-btn[title="Previous song"]');
    await playing('One');
    assert.equal(await page.locator('.listen-btn.keep').isVisible(), false);
    await page.click('.listening >> text=Tracker');
    await page.click('.way-back >> text=Player');
    // If the cassette ends, as when another tab removes the song from it, this is still not a generated song.
    await page.evaluate(() => import('/src/ui/player.ts').then(({ player }) => player.onlyThis()));
    assert.equal(await page.locator('.listen-more').isVisible(), false);
    assert.equal(await page.locator('.listen-item').count(), 0);
    await page.click('.listen-btn[title="Next song"]');
    await playing('Three');
    await page.click('.listen-btn[title="Previous song"]');
    await playing('One');
    assert.equal(await label(), 'My songs, song 3 of 3');
    await page.click('.listen-item >> text=Three');
    await page.click('.listening >> text=Tracker');
    await playing('Three');
    assert.equal(await note(), 'My songs, song 1 of 3.');
    await playTheEnd(page);
    await playing('Two');
    await page.click('.way-back >> text=Next');
    await playing('One');
    await playTheEnd(page);
    await playing('Three');
    await page.click('.way-back >> text=Previous');
    await playing('One');
    // Changing the song ends it: the song repeats.
    await page.click('.pattern-bar >> text=New');
    assert.equal(await page.locator('.way-back').isVisible(), false);
    await page.reload();
    await powerOn(page);
    await page.click('.menu >> text=Songs');
    assert.equal(await songs(), 'Three Two One');
    // The ones that come with the app play the same way, and opening another song ends that too.
    await page.click('.cassette >> text="Classics"');
    await page.click('text=Play cassette');
    await playing('Prelude in C');
    await page.click('.listening >> text=Tracker');
    await page.click('.way-back >> text=Next');
    await playing('Gymnopédie No. 1');
    assert.equal(await note(), 'Classics, song 2 of 5.');
    await page.click('.back-to');
    assert.equal(await page.locator('.way-back').isVisible(), false);
  },

  async 'ends a cassette when its song is changed or taken off it'(page) {
    const strip = page.locator('.way-back');
    const playTape = async () => {
      await page.click('.menu >> text=Songs');
      await page.click('.cassette >> text="My songs"');
      await page.click('text=Play cassette');
      await page.click('.listening >> text=Tracker');
      await page.waitForSelector('.way-back:has-text("song 1 of")');
    };
    await rename(page, 'One');
    await page.click('.menu >> text=New');
    await rename(page, 'Two');
    await page.click('.menu >> text=Songs');
    await page.click('.song:has-text("One")');
    await page.click('.pattern-bar >> text=New');
    await playTape();
    // Muting is part of listening, and so is taking it back.
    await page.evaluate(async () => {
      const { store } = await import('/src/state/store.ts');
      store.change((s) => (s.tracks[0].mute = true), { listening: true });
      store.undo();
    });
    assert.equal(await strip.isVisible(), true);
    await page.keyboard.press('ControlOrMeta+z');
    assert.equal(await strip.isVisible(), false);
    await playTape();
    await page.click('.menu >> text=Songs');
    await page.click('.cassette.blank');
    await page.fill('.tape-name', 'Sketches');
    await page.press('.tape-name', 'Enter');
    await page.click('.cassette >> text="My songs"');
    await page.click('.song-row:has-text("One") .song-tools-btn');
    await page.selectOption('.song-tools select', { label: 'Sketches' });
    assert.equal(await strip.isVisible(), false);
  },

  async 'suggests a backup now and then'(page) {
    // Older versions of Safari do not have this.
    await page.addInitScript(() => delete Element.prototype.checkVisibility);
    const strip = page.locator('.backup-strip');
    assert.equal(await strip.isVisible(), false);
    await rename(page, 'Zebra Crossing');
    await page.waitForTimeout(700);
    // Two days later.
    await page.clock.install({ time: Date.now() + 2 * 24 * 3600 * 1000 });
    const start = async (how) => {
      await page.reload();
      await page.click(how);
      await page.waitForSelector('.power', { state: 'detached' });
    };
    // Not to someone who only listens.
    await start('.power-non-stop');
    await page.click('.listening >> text=Tracker');
    await page.click('.way-back >> text=Non-stop');
    assert.equal(await strip.isVisible(), false);
    // Nor is it used up while the other strip is in its place.
    await page.evaluate(async () => {
      const { SONGS } = await import('/src/songs/index.ts');
      const { store } = await import('/src/state/store.ts');
      store.visit(SONGS[1].make(), '');
      (await import('/src/ui/backup-strip.ts')).suggestBackup();
    });
    assert.equal(await strip.isVisible(), false);
    await start('.power-btn');
    assert.match(await strip.textContent(), /^1 song is not in a backup yet/);
    // Later counts, also if the strip only appeared once the other one had gone.
    const forget = () => page.evaluate(() => Object.keys(localStorage).filter((key) => key.includes('backupSuggested')).forEach((key) => localStorage.removeItem(key)));
    await page.evaluate(async () => {
      const { SONGS } = await import('/src/songs/index.ts');
      const { store } = await import('/src/state/store.ts');
      store.visit(SONGS[1].make(), '');
    });
    assert.equal(await strip.isVisible(), false);
    await forget();
    await page.click('.way-back >> text=Back to');
    await strip.locator('text=Later').click();
    await start('.power-btn');
    assert.equal(await strip.isVisible(), false);
    await forget();
    await start('.power-btn');
    assert.equal(await strip.isVisible(), true);
    const [file] = await Promise.all([page.waitForEvent('download'), strip.locator('text=Back up all').click()]);
    assert.match(file.suggestedFilename(), /^afterglow-songs/);
    await strip.waitFor({ state: 'hidden' });
    await start('.power-btn');
    assert.equal(await strip.isVisible(), false);
  },

  async 'does not say that a song is kept when there is no room for it'(page) {
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Non-stop');
    await page.waitForSelector('.listen-btn.play.on');
    await page.evaluate(() => {
      window.setItem = Storage.prototype.setItem;
    });
    await fillStorage(page);
    await page.click('.listen-btn.keep');
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Keep it');
    assert.match(await page.locator('.listen-note').textContent(), /no room/);
    await page.evaluate(() => {
      Storage.prototype.setItem = window.setItem;
    });
    await page.click('.listen-btn.keep');
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Kept');
    assert.match(await page.locator('.listen-note').textContent(), /is saved now$/);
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
    assert.deepEqual(await other.locator('.song b').allTextContents(), ['Zebra Crossing', 'Owl']);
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

  async 'plays a classical piece from its cassette'(page) {
    await loadSong(page, 'Canon in D', 'Classics');
    assert.equal(await page.inputValue('.song-headline'), 'Canon in D');
    assert.equal(await page.evaluate(() => navigator.mediaSession.metadata.album), 'Classics');
    await page.click('.play');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    // The window opens where the song is from, and none of this keeps a copy.
    await page.click('.menu >> text=Songs');
    assert.match(await page.locator('.cassette.on').textContent(), /Classics/);
    assert.equal(await page.locator('.song-list .song').count(), 5);
    assert.match(await page.locator('.cassette:has-text("My songs")').textContent(), /0 songs/);
    assert.equal(await page.locator('.cassette:has-text("Club Classics")').count(), 0);
  },

  async 'shows the hidden cassette if the address asks for it'(page, url) {
    await page.goto(`${url}?club`);
    await powerOn(page);
    // A link that is opened does not take that away.
    const link = await songLink(page);
    await page.evaluate((song) => (location.hash = `song=${song}`), link);
    await page.waitForFunction(() => document.querySelector('.song-headline').value === 'Something Moves');
    assert.equal(page.url(), `${url}?club`);
    await page.click('.menu >> text=Songs');
    await page.click('.cassette:has-text("Club Classics")');
    assert.equal(await page.locator('.song-list .song').count(), 4);
    assert.match(await page.locator('.song:has-text("Rondo alla Turca") .song-meta').textContent(), /^1:32 /);
    // With From friends, there are five, and each has a colour of its own.
    const colours = await page.locator('.cassette:not(.blank)').evaluateAll((all) => all.map((el) => el.style.getPropertyValue('--stripe')));
    assert.equal(new Set(colours.filter(Boolean)).size, 5);
  },

  async 'opens a link pasted into the open page'(page, url) {
    const link = await songLink(page);
    await page.evaluate((song) => (location.hash = `song=${song}`), link);
    await page.waitForFunction(() => document.querySelector('.song-headline').value === 'Something Moves');
    assert.equal(page.url(), url);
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
};
