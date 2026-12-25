// Keeping, opening and sharing songs, the dialogs, and what happens when the browser does not help.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { loadSong, powerOn } from '../browser.mjs';
import { rename, fillStorage, songLink, until } from './helpers.mjs';

/** Plays the last two rows of the open song. The last notes then ring for some seconds. */
const playTheEnd = (page) => page.evaluate(async () => {
  const { store } = await import('/src/state/store.ts');
  const { order, patterns } = store.song;
  store.audio.play('song', order.length - 1, 0, patterns[order.at(-1)].rows - 2);
});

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
    await page.click('.listening >> text=Last one');
    assert.equal(await title(), first);
    // One that is kept stays when the next one starts by itself.
    await page.click('.listen-btn.keep');
    assert.equal(await page.locator('.listen-btn.keep').textContent(), 'Kept');
    await plays();
    await playTheEnd(page);
    await page.waitForFunction((than) => document.querySelector('.listen-title').textContent !== than, first);
    assert.equal(await page.locator('.listen-btn.keep').isEnabled(), true);
    // Choosing a style goes to a song in it at once, but not if this one is in it.
    await page.selectOption('.listening select', { label: 'No beat' });
    assert.equal(await page.locator('.listen-style').textContent(), 'No beat');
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

  async 'calls off a start that still waits for the sound'(page) {
    const paused = () => until(page, (s) => s.paused && s.audio.ctx.state === 'suspended');
    /** Pauses or stops in the same moment, and tells what came of it. */
    const callOff = (start, end) => page.evaluate(([start, end]) => import('/src/state/store.ts').then(async ({ store }) => {
      const started = store[start]();
      store[end]();
      await started;
      await new Promise((done) => setTimeout(done, 300));
      return [store.paused, store.transport.playing, store.playsPattern, store.transport.order];
    }), [start, end]);
    await loadSong(page, 'First Light');
    await page.click('.order-slot[data-pos="2"] .order-play');
    await until(page, (s) => s.transport.playing && s.transport.order === 2);
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.pause()));
    for (const start of ['record', 'playFromCursor', 'resume']) {
      await paused();
      assert.deepEqual(await callOff(start, 'pause'), [true, false, false, 2], start);
    }
    await paused();
    assert.deepEqual((await callOff('record', 'stop')).slice(0, 2), [false, false]);
    // Before the first row has sounded, the place is the one that was asked for.
    assert.deepEqual(await page.evaluate(() => import('/src/state/store.ts').then(async ({ store }) => {
      await store.playSlot(4);
      store.pause();
      return [store.paused, store.transport.order, store.transport.pattern === store.song.order[4]];
    })), [true, 4, true]);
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

  async 'treats a paused song like one that stopped, until it goes on'(page) {
    const store = (fn) => page.evaluate(`import('/src/state/store.ts').then(({ store }) => (${fn})(store))`);
    const place = () => store('(s) => [s.transport.order, s.transport.row]');
    const pause = async () => {
      await page.waitForSelector('.tbtn.play.on');
      await page.waitForTimeout(500);
      await store('(s) => s.pause()');
      await page.waitForSelector('.tbtn.play:not(.on)');
      await page.waitForTimeout(150);
      return place();
    };
    const isEditing = () => page.locator('.tbtn.rec').getAttribute('aria-pressed');
    await page.click('.order-slot[data-pos="2"] .order-play');
    const [order, row] = await pause();
    // The page can be scrolled, and a loop does not start it.
    await page.locator('.grid-scroll').evaluate((el) => (el.scrollTop = 700));
    await page.waitForTimeout(200);
    assert.equal(await page.locator('.grid-scroll').evaluate((el) => el.scrollTop), 700);
    await page.click('.tbtn.loop');
    await page.waitForTimeout(200);
    assert.deepEqual(await place(), [order, row]);
    assert.equal(await store('(s) => s.paused'), true);
    // It goes on in the same place, now as a loop, and edit mode goes off as when a song starts.
    await page.keyboard.press('Escape');
    assert.equal(await isEditing(), 'true');
    await page.click('.tbtn.play');
    await page.waitForSelector('.tbtn.play.on');
    assert.equal(await isEditing(), 'false');
    await until(page, ({ transport: t }, [o, r]) => t.order === o && t.row > r && t.row < r + 12, [order, row]);
    // In a pause edit mode is back, and a note is written at the cursor.
    await pause();
    assert.equal(await isEditing(), 'true');
    const at = await store('(s) => [s.patternIndex, s.cursor.row, s.cursor.track]');
    await page.keyboard.press('KeyZ');
    assert.equal(await page.evaluate(([p, r, t]) => import('/src/state/store.ts').then(({ store }) => store.song.patterns[p].cells[r][t].note), at), 60);
    // Shift and the record button go on from the pause, and record.
    await page.keyboard.press('Space');
    const [, stood] = await pause();
    await page.click('.tbtn.rec', { modifiers: ['Shift'] });
    await page.waitForSelector('.tbtn.rec.live');
    assert.ok((await place())[1] - stood < 12);
    // Who was recording goes on recording.
    await pause();
    await page.keyboard.press('Space');
    await page.waitForSelector('.tbtn.rec.live');
    // The phone may stop the sound by itself, and its play button brings it back.
    await store('(s) => s.audio.ctx.suspend()');
    await store('(s) => s.resume()');
    await until(page, (s) => s.audio.running);
    // A part that is opened in a pause is where it goes on, and what a loop repeats.
    await page.keyboard.press('Escape');
    await pause();
    await page.click('.order-slot[data-pos="5"]');
    assert.equal(await store('(s) => s.paused'), false);
    await page.click('.tbtn.play');
    await until(page, ({ transport: t, song }) => t.playing && t.pattern === song.order[5]);
  },

  async 'keeps the tempo of a paused song when a loop is switched on or off'(page) {
    const store = (fn) => page.evaluate(`import('/src/state/store.ts').then(({ store }) => (${fn})(store))`);
    await store("(s) => s.change((song) => Object.assign(song.patterns[song.order[0]].cells[0][0], { fx: 'F', param: 200 }))");
    await page.click('.order-slot[data-pos="0"] .order-play');
    const fast = () => page.waitForFunction(() => document.querySelector('.bpm').value === '200');
    await fast();
    await store('(s) => s.pause()');
    await page.click('.tbtn.loop');
    await page.click('.tbtn.play');
    await page.waitForSelector('.tbtn.play.on');
    await page.waitForTimeout(400);
    await fast();
    assert.equal(await store('(s) => s.audio.playing.mode'), 'pattern');
  },

  async 'listens to the buttons of a car or headphones'(page) {
    // The browser gives no way to press them, so this remembers what the app would do.
    await page.addInitScript(() => {
      window.pressed = {};
      navigator.mediaSession.setActionHandler = (action, run) => (window.pressed[action] = run);
      // What started last, which is what Safari gives the buttons to.
      window.AudioContext = class extends AudioContext {
        constructor(options) {
          super(options);
          window.first = 'context';
        }
        async resume() {
          const { state } = this;
          await super.resume();
          if (state !== 'running') window.first = 'context';
        }
      };
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function () {
        window.first = 'track';
        return play.call(this);
      };
    });
    await page.reload();
    await powerOn(page);
    const press = (action) => page.evaluate((action) => window.pressed[action](), action);
    const state = () => page.evaluate(() => navigator.mediaSession.playbackState);
    const title = () => page.inputValue('.song-headline');
    // A song of your own has no next one, but it can be started and paused.
    assert.equal(await page.evaluate(() => window.pressed.nexttrack), null);
    await press('play');
    await page.waitForSelector('.tbtn.play.on');
    assert.equal(await state(), 'playing');
    // Safari gives the buttons to the silent track, if that plays with the song and the other sound is off in a pause.
    const sound = (track, context) => until(page, ({ audio }, [track, context]) => audio.track.playing === track && audio.ctx.state === context && (!track || window.first === 'track'), [track, context]);
    await sound(true, 'running');
    await press('pause');
    await page.waitForSelector('.tbtn.play:not(.on)');
    assert.equal(await state(), 'paused');
    await sound(false, 'suspended');
    // The silent track starts before the song goes on, as a start may interrupt what sounds.
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => {
      window.late = 0;
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function () {
        if (!store.paused) window.late++;
        return play.call(this);
      };
    }));
    await press('play');
    await sound(true, 'running');
    await until(page, (s) => s.transport.playing);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.late), 0);
    // A phone may refuse the sound, for example during a call. The song then stays paused.
    await press('pause');
    await sound(false, 'suspended');
    await page.evaluate(() => {
      window.resume = AudioContext.prototype.resume;
      AudioContext.prototype.resume = () => new Promise(() => {});
    });
    await press('play');
    await page.waitForFunction(() => document.querySelector('.status-text').textContent.includes('still paused'));
    assert.equal(await state(), 'paused');
    await page.evaluate(() => {
      AudioContext.prototype.resume = window.resume;
    });
    await press('play');
    await sound(true, 'running');
    // After a call only one of the two may come back.
    await page.evaluate(() => import('/src/state/store.ts').then(async ({ store: { audio } }) => {
      audio.track.pause();
      await audio.ctx.suspend();
      await audio.ctx.resume();
    }));
    await sound(true, 'running');
    // A pause right after the start counts too, before the audio thread has said that the song plays.
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.stop()));
    await until(page, (s) => !s.transport.playing && !s.paused);
    await page.evaluate(() => import('/src/state/store.ts').then(async ({ store }) => {
      const started = store.play();
      store.pause();
      await started;
    }));
    await page.waitForTimeout(600);
    assert.equal(await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.transport.playing)), false, 'the song starts in spite of the pause');
    await press('play');
    await until(page, (s) => s.transport.playing);
    // Without a song the track stops again, also if the phone takes its time to switch on the sound.
    await press('pause');
    await sound(false, 'suspended');
    await page.evaluate(() => {
      const { resume } = AudioContext.prototype;
      AudioContext.prototype.resume = async function () {
        AudioContext.prototype.resume = resume;
        await new Promise((done) => setTimeout(done, 500));
        return resume.call(this);
      };
    });
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.stop()));
    await page.waitForTimeout(1200);
    await sound(false, 'running');
    await press('play');
    await sound(true, 'running');
    // Opening the sound afresh, as for a car that is plugged in, does not end a pause.
    await press('pause');
    await sound(false, 'suspended');
    await page.evaluate(() => import('/src/state/store.ts').then(({ store: { audio } }) => {
      const load = AudioWorklet.prototype.addModule;
      AudioWorklet.prototype.addModule = async function (url) {
        AudioWorklet.prototype.addModule = load;
        await new Promise((done) => setTimeout(done, 600));
        return load.call(this, url);
      };
      audio.reopen();
    }));
    await page.waitForTimeout(1300);
    await sound(false, 'suspended');
    await press('play');
    await sound(true, 'running');
    // Nor does it get in the way of going on, while the new sound is still loading.
    await press('pause');
    await sound(false, 'suspended');
    await page.evaluate(() => import('/src/state/store.ts').then(async ({ store }) => {
      const load = AudioWorklet.prototype.addModule;
      AudioWorklet.prototype.addModule = async function (url) {
        AudioWorklet.prototype.addModule = load;
        await new Promise((done) => setTimeout(done, 900));
        return load.call(this, url);
      };
      store.audio.reopen();
      await store.resume();
    }));
    await until(page, (s) => s.transport.playing && s.audio.running);
    // So quickly that the sound was not off yet.
    await press('pause');
    await press('play');
    await page.waitForTimeout(500);
    await sound(true, 'running');
    await press('pause');
    await sound(false, 'suspended');
    // The button on the screen goes on too.
    await page.click('.tbtn.play');
    await page.waitForSelector('.tbtn.play.on');
    // A key that is played sounds, also in a pause.
    await press('pause');
    await page.keyboard.press('KeyZ');
    await until(page, (s) => !s.paused && !s.transport.playing);
    await sound(false, 'running');
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Surprise me');
    const first = await title();
    assert.equal(await page.evaluate(() => window.pressed.previoustrack), null);
    await press('pause');
    await press('nexttrack');
    assert.notEqual(await title(), first);
    await page.waitForSelector('.tbtn.play.on');
    await press('previoustrack');
    assert.equal(await title(), first);
  },

  async 'tells the lock screen when a song starts again'(page) {
    await page.evaluate(() => {
      window.places = [];
      navigator.mediaSession.setPositionState = (at) => window.places.push(at);
    });
    await page.evaluate(() => import('/src/state/store.ts').then(({ store }) => store.change((s) => Object.assign(s, { order: [s.order[0]], bpm: 300 }))));
    await page.click('.tbtn.play');
    await page.waitForFunction(() => window.places.length > 1);
    const { length } = await page.evaluate(() => window.places);
    await page.waitForFunction((n) => window.places.length > n, length, { timeout: 20000 });
    const { position, duration } = await page.evaluate(() => window.places.at(-1));
    assert.ok(position < 0.5 && duration > 3, `${position} of ${duration}`);
    // Some versions of Safari show the time of the silent track, so that has to be at the same place.
    const track = () => page.evaluate(() => import('/src/state/store.ts').then(async ({ store }) => {
      const { songSeconds } = await import('/src/song/song.ts');
      return [store.audio.track.el.currentTime, songSeconds(store.song, store.transport), store.audio.track.el.duration];
    }));
    await loadSong(page, 'First Light');
    await page.click('.order-slot[data-pos="3"] .order-play');
    await page.waitForTimeout(1500);
    const [shown, is, whole] = await track();
    assert.ok(is > 30 && Math.abs(shown - is) < 1.7, `the track is at ${shown}, the song at ${is}`);
    assert.equal(whole, 600);
    await page.click('.order-slot[data-pos="1"] .order-play');
    await page.waitForTimeout(700);
    const [back, now] = await track();
    assert.ok(now < is && Math.abs(back - now) < 1.7, `the track is at ${back}, the song at ${now}`);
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
      const [, style] = (await message()).match(/style: ([^.]+)\./);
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
