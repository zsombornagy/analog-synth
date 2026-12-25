// Starting, pausing and stopping, also from the buttons of a phone, a car or headphones.
import assert from 'node:assert/strict';
import { loadSong, powerOn } from '../browser.mjs';
import { inStore, until } from './helpers.mjs';

/**
 * Opens the app again in a browser that tells what Safari would do with the buttons of a phone or a car. They cannot be
 * pressed from here, so `press` does what the app has asked for.
 */
async function withButtons(page) {
  await page.addInitScript(() => {
    window.pressed = {};
    window.claimed = new Set();
    navigator.mediaSession.setActionHandler = (action, run) => {
      window.pressed[action] = run;
      // Safari forgets it if the page has not made a sound yet.
      if (window.first) window.claimed.add(action);
    };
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
      // As Safari does by itself.
      navigator.mediaSession.playbackState = 'playing';
      return play.call(this);
    };
  });
  await page.reload();
  await powerOn(page);
  const press = (action, details = {}) => page.evaluate(([action, details]) => window.pressed[action]({ action, ...details }), [action, details]);
  const state = () => page.evaluate(() => navigator.mediaSession.playbackState);
  /** Safari gives the buttons to the silent track, if that plays with the song and the other sound is off in a pause. */
  const sound = (track, context) => until(page, ({ audio }, [track, context]) => audio.track.playing === track && audio.ctx.state === context && (!track || window.first === 'track'), [track, context]);
  const pause = async () => {
    await press('pause');
    await sound(false, 'suspended');
  };
  return { press, state, sound, pause };
}

export const checks = {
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

  async 'treats a paused song like one that stopped, until it goes on'(page) {
    const store = (fn) => inStore(page, fn);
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
    const store = (fn) => inStore(page, fn);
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
    const { press, state, sound, pause } = await withButtons(page);
    const title = () => page.inputValue('.song-headline');
    // Without these two, an iPhone shows buttons for ten seconds back and forward.
    assert.deepEqual(await page.evaluate(() => [typeof window.pressed.nexttrack, typeof window.pressed.previoustrack]), ['function', 'function']);
    await press('play');
    await page.waitForSelector('.tbtn.play.on');
    assert.equal(await state(), 'playing');
    assert.deepEqual(await page.evaluate(() => [...window.claimed].sort()), ['nexttrack', 'pause', 'play', 'previoustrack', 'seekto']);
    await sound(true, 'running');
    await pause();
    await page.waitForSelector('.tbtn.play:not(.on)');
    assert.equal(await state(), 'paused');
    // If the phone stops only the silent track, that comes back, as the engine alone would get the buttons and ignore most.
    await press('play');
    await sound(true, 'running');
    const stopTrack = () => inStore(page, (store) => {
      window.first = 'context';
      store.audio.track.el.pause();
    });
    // Only in Safari, which this pretends to be for a moment. In other browsers it means that another app has the sound.
    await stopTrack();
    await page.waitForTimeout(1200);
    assert.equal(await page.evaluate(() => window.first), 'context');
    await page.evaluate(() => Object.defineProperty(navigator, 'audioSession', { value: { type: 'playback' }, configurable: true }));
    await inStore(page, (store) => store.audio.track.play());
    await stopTrack();
    await page.waitForFunction(() => window.first === 'track');
    await sound(true, 'running');
    // A second time soon after, it waits for a while, in case another app has the sound after all.
    await inStore(page, (store) => (store.audio.returnedAt = performance.now() - 18000));
    await stopTrack();
    await page.waitForTimeout(1000);
    assert.equal(await page.evaluate(() => window.first), 'context');
    await page.waitForFunction(() => window.first === 'track');
    // It also comes first when the screen is locked.
    await page.evaluate(() => {
      window.first = 'context';
      Object.defineProperty(document, 'hidden', { value: true, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.hidden;
      delete navigator.audioSession;
    });
    assert.equal(await page.evaluate(() => window.first), 'track');
    await sound(true, 'running');
    await pause();
    await page.waitForSelector('.tbtn.play:not(.on)');
    // The silent track starts before the song goes on, as a start may interrupt what sounds.
    await inStore(page, (store) => {
      window.late = 0;
      const { play } = HTMLMediaElement.prototype;
      HTMLMediaElement.prototype.play = function () {
        if (!store.paused) window.late++;
        return play.call(this);
      };
    });
    await press('play');
    await sound(true, 'running');
    await until(page, (s) => s.transport.playing);
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => window.late), 0);
    // So quickly that the sound was not off yet.
    await press('pause');
    await press('play');
    await page.waitForTimeout(500);
    await sound(true, 'running');
    await pause();
    // The button on the screen goes on too.
    await page.click('.tbtn.play');
    await page.waitForSelector('.tbtn.play.on');
    // Generated songs have a next one, and one before.
    await page.click('.menu >> text=Songs');
    await page.click('.songs-actions >> text=Surprise me');
    const first = await title();
    // There is none before it, so it starts again.
    await press('previoustrack');
    assert.equal(await title(), first);
    await press('pause');
    await press('nexttrack');
    assert.notEqual(await title(), first);
    await page.waitForSelector('.tbtn.play.on');
    await press('previoustrack');
    assert.equal(await title(), first);
  },

  async 'changes the song and the place in it from the lock screen'(page) {
    const { press, pause } = await withButtons(page);
    const title = () => page.inputValue('.song-headline');
    const place = () => inStore(page, async (store) => (await import('/src/song/song.ts')).songSeconds(store.song, store.transport));
    const isNear = async (seconds) => {
      const now = await place();
      assert.ok(now >= seconds - 0.5 && now < seconds + 3, `at ${now}, not ${seconds}`);
    };
    await loadSong(page, 'Canon in D', 'Classics');
    await press('play');
    await until(page, (s) => s.transport.playing);
    await press('seekto', { seekTime: 60 });
    await until(page, (s) => s.transport.order > 2);
    await isNear(60);
    // In a pause, the song goes on from the new place.
    await pause();
    await press('seekto', { seekTime: 20 });
    await isNear(20);
    await page.waitForTimeout(300);
    await isNear(20);
    await press('play');
    await until(page, (s) => s.transport.playing);
    await page.waitForTimeout(600);
    await isNear(20);
    // Also when another start is called off.
    await pause();
    await press('seekto', { seekTime: 40 });
    await inStore(page, async (store) => {
      const start = store.playSlot(0);
      store.pause();
      await start;
    });
    await inStore(page, (store) => store.resume());
    await until(page, (s) => s.transport.playing);
    await page.waitForTimeout(600);
    await isNear(40);
    // A loop that is switched on after moving stays one.
    await pause();
    await press('seekto', { seekTime: 20 });
    const slot = await inStore(page, (store) => {
      store.selectOrder(store.transport.order);
      store.setLoopPattern(true);
      return store.audio.playing?.mode;
    });
    assert.equal(slot, 'pattern');
    await inStore(page, (store) => store.resume());
    await until(page, (s) => s.transport.playing);
    assert.equal(await inStore(page, (store) => store.playsPattern && store.audio.playing.mode), 'pattern');
    await inStore(page, (store) => store.setLoopPattern(false));
    // Next and previous go through the cassette that the song is on.
    await press('nexttrack');
    assert.equal(await title(), 'In the Hall of the Mountain King');
    assert.equal(await page.locator('.way-back-note').textContent(), 'Classics, song 4 of 5.');
    await press('previoustrack');
    await press('previoustrack');
    assert.equal(await title(), 'Gymnopédie No. 1');
    await until(page, (s) => s.transport.playing);
    // What someone is writing is about the song that was open.
    await page.fill('.song-headline', 'My Gymnopédie');
    await press('nexttrack');
    assert.equal(await title(), 'Canon in D');
    assert.equal(await page.locator('.way-back-note').textContent(), 'Classics, song 3 of 5.');
    assert.deepEqual(await inStore(page, (store) => store.library.songs().map((s) => s.song.title)), ['My Gymnopédie']);
  },

  async 'keeps a song paused while the phone refuses the sound'(page) {
    const { press, state, sound, pause } = await withButtons(page);
    await press('play');
    await sound(true, 'running');
    await pause();
    // As during a call.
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
    await inStore(page, async ({ audio }) => {
      audio.track.pause();
      await audio.ctx.suspend();
      await audio.ctx.resume();
    });
    await sound(true, 'running');
  },

  async 'does not lose a pause right after the start'(page) {
    const { press } = await withButtons(page);
    // The sound is on already, but the audio thread has not said yet that the song plays.
    await inStore(page, (store) => store.ensureAudio());
    await inStore(page, async (store) => {
      const started = store.play();
      store.pause();
      await started;
    });
    await page.waitForTimeout(600);
    assert.equal(await inStore(page, (store) => store.transport.playing), false, 'the song starts in spite of the pause');
    await press('play');
    await until(page, (s) => s.transport.playing);
  },

  async 'stops the silent track when no song plays'(page) {
    const { press, sound, pause } = await withButtons(page);
    await press('play');
    await sound(true, 'running');
    await pause();
    // Also if the phone takes its time to switch on the sound.
    await page.evaluate(() => {
      const { resume } = AudioContext.prototype;
      AudioContext.prototype.resume = async function () {
        AudioContext.prototype.resume = resume;
        await new Promise((done) => setTimeout(done, 500));
        return resume.call(this);
      };
    });
    await inStore(page, (store) => store.stop());
    await page.waitForTimeout(1200);
    await sound(false, 'running');
    await press('play');
    await sound(true, 'running');
    // A key that is played sounds, also in a pause.
    await pause();
    await page.keyboard.press('KeyZ');
    await until(page, (s) => !s.paused && !s.transport.playing);
    await sound(false, 'running');
  },

  async 'keeps a pause when the sound moves to a car'(page) {
    const { press, sound, pause } = await withButtons(page);
    /** Opens the sound afresh, and loads it slowly. `goOn` presses play in the same moment. */
    const reopen = (ms, goOn = false) => inStore(page, async (store, [ms, goOn]) => {
      const load = AudioWorklet.prototype.addModule;
      AudioWorklet.prototype.addModule = async function (url) {
        AudioWorklet.prototype.addModule = load;
        await new Promise((done) => setTimeout(done, ms));
        return load.call(this, url);
      };
      store.audio.reopen();
      if (goOn) await store.resume();
    }, [ms, goOn]);
    await press('play');
    await sound(true, 'running');
    await pause();
    await reopen(600);
    await page.waitForTimeout(1300);
    await sound(false, 'suspended');
    await press('play');
    await sound(true, 'running');
    // Nor does it get in the way of going on, while the new sound is still loading.
    await pause();
    await reopen(900, true);
    await until(page, (s) => s.transport.playing && s.audio.running);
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
