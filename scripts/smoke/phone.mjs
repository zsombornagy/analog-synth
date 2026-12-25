// On a phone or tablet, by touch.
import assert from 'node:assert/strict';
import { loadSong } from '../browser.mjs';
import { rename } from './helpers.mjs';

/** As in Safari, where a context keeps the sample rate that the speakers had when it was made. */
async function likeSafari(page) {
  await page.evaluate(() => {
    const Real = window.AudioContext;
    window.opened = [];
    navigator.audioSession = { type: 'auto' };
    window.AudioContext = class extends Real {
      constructor(options) {
        super({ ...options, sampleRate: window.rate });
        window.opened.push(this);
      }
    };
  });
  return {
    audio: (fn) => page.evaluate(`import('/src/state/store.ts').then(({ store }) => (${fn})(store))`),
    speakers: (rate) => page.evaluate((rate) => { window.rate = rate; }, rate),
    /** The app looks at most every three seconds. */
    tapAside: async () => {
      await page.waitForTimeout(3100);
      await page.tap('.tab:has-text("Tracker")');
    },
  };
}

export const PHONE = { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true };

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

export const checks = {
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

  async 'tells the phone what is playing'(page) {
    const shown = () => page.evaluate(() => {
      const { title, artist, album, artwork } = navigator.mediaSession.metadata;
      return [title, artist, album, artwork[0].src];
    });
    const [title, artist, album, picture] = await shown();
    assert.deepEqual([title, artist, album], ['First Light', 'Afterglow', 'Demo tape']);
    assert.equal(await page.evaluate(async (src) => (await fetch(src)).headers.get('content-type'), picture), 'image/jpeg');
    await page.tap('.songs-btn');
    await page.tap('.songs-actions >> text=Surprise me');
    await page.waitForFunction(() => navigator.mediaSession.metadata.album === 'Generated songs');
    assert.equal((await shown())[0], await page.inputValue('.song-headline'));
    await page.tap('.way-back >> text=Keep it');
    assert.equal((await shown())[2], 'My songs');
  },

  async 'opens the sound again when it goes to speakers with another rate'(page) {
    const { audio, speakers, tapAside } = await likeSafari(page);
    const live = () => page.evaluate(() => window.opened.filter((c) => c.state !== 'closed').map((c) => c.sampleRate));
    await speakers(48000);
    await page.tap('.order-slot[data-pos="2"] .order-play');
    await page.waitForFunction(() => document.querySelector('.order-slot[data-pos="2"]').matches('.playing'));
    // Nothing happens while the rate is the same.
    await audio('(s) => { window.first = s.audio.ctx; }');
    await tapAside();
    assert.equal(await audio('(s) => s.audio.ctx === window.first'), true);
    // The song goes on in the same part, and a held note sounds on.
    await audio('(s) => s.noteOn(60)');
    await speakers(44100);
    await tapAside();
    await page.waitForFunction(() => window.first.state === 'closed');
    await page.waitForFunction(`import('/src/state/store.ts').then(({ store }) => store.audio.running)`);
    assert.deepEqual(await live(), [44100]);
    const row = await audio('(s) => s.transport.row');
    await page.waitForFunction((row) => import('/src/state/store.ts').then(({ store }) => store.transport.playing && store.transport.row > row), row);
    assert.equal(await audio('(s) => s.transport.order'), 2);
    // The stop button stops it, also when the tap on it is the one that finds the change.
    await speakers(48000);
    await page.waitForTimeout(3100);
    await page.tap('.play');
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    await page.waitForTimeout(2500);
    assert.deepEqual(await live(), [48000]);
    assert.equal(await audio('(s) => s.transport.playing'), false);
    const voices = () => audio("(s) => new Promise((done) => { const off = s.on('meters', (m) => { done(m.voices); off?.(); }); })");
    assert.ok(await voices() > 0, 'the held note is gone');
    await audio('(s) => s.noteOff(60)');
    await page.waitForFunction(`import('/src/state/store.ts').then(({ store }) => store.held.size === 0)`);
  },

  async 'stops playing if the sound cannot be opened again'(page) {
    const { audio, speakers, tapAside } = await likeSafari(page);
    await speakers(48000);
    await page.tap('.play');
    await page.waitForFunction(() => document.querySelector('.row.play'));
    await page.evaluate(() => {
      const { addModule } = AudioWorklet.prototype;
      AudioWorklet.prototype.addModule = () => Promise.reject(new Error('no connection'));
      window.reconnect = () => (AudioWorklet.prototype.addModule = addModule);
    });
    await speakers(44100);
    await tapAside();
    await page.waitForFunction(() => !document.querySelector('.play.on'));
    // Neither does a click on play that came to nothing start the song at some later time.
    await page.tap('.play');
    await page.waitForTimeout(300);
    await page.evaluate(() => window.reconnect());
    await audio('(s) => s.noteOn(60).then(() => s.noteOff(60))');
    await page.waitForTimeout(400);
    assert.equal(await audio('(s) => s.audio.running && !s.transport.playing'), true);
    await page.tap('.play');
    await page.waitForFunction(() => document.querySelector('.row.play'));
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

  async 'lights the way to the keys that the song plays out of sight'(page) {
    await loadSong(page, 'First Light');
    await page.tap('.inst-row:has-text("Bedrock Bass")');
    // The bass comes in with the second part.
    await page.tap('.order-play >> nth=1');
    await page.waitForSelector('.oct-btn.played');
    assert.match(await page.locator('.oct-btn.played').getAttribute('title'), /down/);
    for (let i = 0; i < 3; i++) await page.tap('.oct-btn >> nth=0');
    await page.waitForFunction(() => {
      const { left, right } = document.querySelector('.piano-view').getBoundingClientRect();
      return [...document.querySelectorAll('.pk.played')].some((k) => k.getBoundingClientRect().left >= left - 1 && k.getBoundingClientRect().right <= right + 1);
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
for (const [width, height] of [[320, 568], [360, 640], [430, 800], [820, 1106], [844, 340]]) for (const theme of ['magazine', 'amber', 'nineties', 'biomech', 'plain']) {
  checks[`fits a ${width} by ${height} touch screen in ${theme}`] = async (page) => {
    await page.evaluate((id) => import('/src/ui/themes.ts').then(({ setTheme }) => setTheme(id)), theme);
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

for (const [width, height] of [[320, 520], [393, 660], [820, 1106], [844, 340]]) {
  checks[`has every button for listening in reach at ${width} by ${height}`] = async (page) => {
    await page.setViewportSize({ width, height });
    await page.reload();
    for (const theme of ['magazine', 'amber', 'nineties', 'biomech', 'plain']) {
      await page.evaluate((id) => import('/src/ui/themes.ts').then(({ setTheme }) => setTheme(id)), theme);
      const cover = await page.locator('.power-non-stop').boundingBox();
      assert.ok(cover.x >= 0 && cover.y >= 0 && cover.x + cover.width <= width && cover.y + cover.height <= height, `${theme}: the button on the cover is cut off`);
    }
    await page.tap('.power-non-stop');
    await page.tap('.listen-btn[title="Next song"]');
    for (const theme of ['magazine', 'amber', 'nineties', 'biomech', 'plain']) {
      await page.evaluate((id) => import('/src/ui/themes.ts').then(({ setTheme }) => setTheme(id)), theme);
      const lost = await page.evaluate(() => [...document.querySelectorAll('.listening :is(button, select)')]
        .map((b) => [b.title || b.textContent, b.getBoundingClientRect()])
        .filter(([, box]) => box.left < 0 || box.right > innerWidth || box.bottom > innerHeight || box.height < 44)
        .map(([name]) => name));
      assert.deepEqual(lost, [], theme);
    }
  };
}
