// Plays, pauses, jumps and goes to the next song in the engine of Safari, on a screen like that of a phone.
// The lock screen itself is only on a real phone, but it shows what this checks: the state, and where the silent track is.
// Usage: npm run safari
import assert from 'node:assert/strict';
import { webkit } from 'playwright';
import { withApp } from './browser.mjs';
import { until } from './smoke/helpers.mjs';

/** A phone counts by itself in between, so this much is not noticed. */
const CLOSE = 1.7;

const phone = { viewport: { width: 393, height: 660 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 };

await withApp(async (open) => {
  const page = await open(phone);
  page.setDefaultTimeout(9000);
  const inApp = (fn, arg) => page.evaluate(`import('/src/state/store.ts').then(({ store }) => (${fn})(store, ${JSON.stringify(arg)}))`);
  const check = async (what, playing) => {
    await until(page, (s, playing) => s.transport.playing === playing && s.audio.track.playing === playing && s.audio.ctx.state === (playing ? 'running' : 'suspended'), playing);
    if (playing) await page.waitForTimeout(1500);
    const [track, song, state] = await inApp(async (store) => {
      const { songSeconds } = await import('/src/song/song.ts');
      return [store.audio.track.el.currentTime, songSeconds(store.song, store.transport), navigator.mediaSession?.playbackState];
    });
    assert.ok(Math.abs(track - song) < CLOSE, `${what}: the silent track is at ${track}, the song at ${song}`);
    assert.equal(state ?? 'none', state ? (playing ? 'playing' : 'paused') : 'none', what);
    console.log(`✓ ${what}`);
  };
  await page.tap('.power-non-stop');
  await check('plays', true);
  await inApp((store) => void store.playSlot(2));
  await check('jumps', true);
  await page.tap('.listen-btn.play');
  await check('pauses', false);
  await page.tap('.listen-btn.play');
  await check('goes on', true);
  await page.tap('.listen-btn[title="Next song"]');
  await check('goes to the next song', true);
}, webkit);
