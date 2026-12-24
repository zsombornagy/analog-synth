// Records the README's animated GIFs from the running app.
// Usage: npm run gifs [-- outdir]
import { writeFileSync } from 'node:fs';
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { loadSong, powerOn, withApp } from './browser.mjs';

const { GIFEncoder, applyPalette, quantize } = gifenc;
const out = process.argv[2] ?? 'docs/images';
const FRAME_MS = 100;
const COLOURS = 127;

/** Takes screenshots while `act` runs, each stamped with when it was taken. */
async function record(page, clip, act) {
  const frames = [];
  let done = false;
  const acting = act().finally(() => (done = true));
  // If a screenshot fails first, nobody is left to wait for this one.
  acting.catch(() => {});
  while (!done) {
    const at = performance.now();
    const png = PNG.sync.read(await page.screenshot({ clip }));
    frames.push({ at, ...png });
    await page.waitForTimeout(Math.max(0, FRAME_MS - (performance.now() - at)));
  }
  await acting;
  return frames;
}

/** One palette for the whole film, and only the pixels that changed in each frame, keep the file small. */
function encode(frames, file) {
  const { width, height } = frames[0];
  const sample = [frames[0], frames[frames.length >> 1], frames.at(-1)].map((f) => f.data);
  const palette = quantize(new Uint8Array(Buffer.concat(sample)), COLOURS);
  const clear = palette.length;
  palette.push([0, 0, 0]);
  const gif = GIFEncoder();
  let shown = null;
  frames.forEach((frame, i) => {
    const indexed = applyPalette(new Uint8Array(frame.data), palette.slice(0, clear));
    const delta = shown ? indexed.map((v, k) => (v === shown[k] ? clear : v)) : indexed;
    const next = frames[i + 1]?.at ?? frame.at + 700;
    gif.writeFrame(delta, width, height, { palette: i === 0 ? palette : undefined, delay: next - frame.at, transparent: i > 0, transparentIndex: clear, dispose: 1 });
    shown = indexed;
  });
  gif.finish();
  writeFileSync(file, gif.bytes());
  console.log(`${file}: ${frames.length} frames, ${Math.round(gif.bytes().length / 1024)} KB`);
}

const wait = (page, ms) => page.waitForTimeout(ms);

const films = {
  /** The tracker playing the opening song. */
  async playing(page) {
    await page.click('.order-slot[data-pos="3"]');
    const clip = { x: 0, y: 0, width: 1100, height: 640 };
    return record(page, clip, async () => {
      await page.keyboard.press('Space');
      await wait(page, 6000);
    });
  },

  /** Writing a bass line in edit mode, then hearing it. */
  async writing(page) {
    await loadSong(page, 'First Light');
    await page.click('.pattern-bar >> text=New');
    await page.click('.inst-row:has-text("Bedrock Bass")');
    await page.keyboard.press('BracketLeft');
    await page.keyboard.press('BracketLeft');
    await page.keyboard.press('Shift+BracketRight');
    await page.locator('.row[data-r="0"] [data-t="3"] [data-c="0"]').click();
    const { x } = await page.locator('.main').boundingBox();
    return record(page, { x, y: 72, width: 820, height: 440 }, async () => {
      await page.keyboard.press('Escape');
      await wait(page, 500);
      // D D A D F D C A, an eighth note apart.
      for (const key of ['KeyX', 'KeyX', 'KeyN', 'KeyX', 'KeyV', 'KeyX', 'KeyZ', 'KeyN']) {
        await page.keyboard.press(key, { delay: 90 });
        await wait(page, 230);
      }
      await wait(page, 400);
      await page.locator('.row[data-r="0"] [data-t="3"] [data-c="0"]').click();
      await page.keyboard.press('Enter');
      await wait(page, 3200);
    });
  },

  /** The arpeggio goes from machine to machine while the song plays. */
  async switching(page) {
    await page.click('.order-slot[data-pos="3"]');
    await page.keyboard.press('F2');
    await page.click('.inst-row:has-text("Horizon Arp")');
    await page.keyboard.press('Space');
    const { x } = await page.locator('.main').boundingBox();
    return record(page, { x, y: 72, width: 1440 - x, height: 560 }, async () => {
      await wait(page, 900);
      for (const name of ['Reverie', 'Bedrock', 'Heartbeat', 'Cinema', 'Horizon']) {
        await page.click(`.rack-btn:has-text("${name}")`);
        await wait(page, 1300);
      }
    });
  },

  /** Opening the filter and stretching its envelope while the song plays. */
  async shaping(page) {
    // Tall enough for the whole panel, clear of the piano.
    await page.setViewportSize({ width: 1440, height: 1500 });
    await page.click('.order-slot[data-pos="3"]');
    await page.keyboard.press('F2');
    await page.click('.inst-row:has-text("Horizon Arp")');
    await page.keyboard.press('Space');
    const filter = await page.locator('.panel-body > .psec', { has: page.locator('h3:text-is("Filter")') }).boundingBox();
    const amp = await page.locator('.panel-body > .psec', { has: page.locator('h3:text-is("Amp envelope")') }).boundingBox();
    const clip = { x: filter.x, y: filter.y, width: amp.x + amp.width - filter.x, height: filter.height };
    const drag = async (section, label, by) => {
      const knob = page.locator('.panel-body > .psec', { has: page.locator(`h3:text-is("${section}")`) }).locator('.knob', { has: page.locator(`:text-is("${label}")`) });
      const box = await knob.boundingBox();
      const [cx, cy] = [box.x + box.width / 2, box.y + 30];
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      for (let i = 1; i <= 14; i++) {
        await page.mouse.move(cx, cy - (by * i) / 14);
        await wait(page, 45);
      }
      await page.mouse.up();
      await wait(page, 150);
    };
    return record(page, clip, async () => {
      await drag('Filter', 'Cutoff', 20);
      await drag('Filter envelope', 'A', 38);
      await drag('Filter envelope', 'S', 34);
      await drag('Amp envelope', 'R', 26);
      await drag('Filter envelope', 'A', -38);
      await drag('Filter envelope', 'S', -34);
      await drag('Amp envelope', 'R', -26);
      await drag('Filter', 'Cutoff', -20);
    });
  },
};

await withApp(async (open) => {
  await Promise.all(
    Object.entries(films).map(async ([name, film]) => {
      const page = await open();
      await powerOn(page);
      const frames = await film(page).catch((e) => {
        throw new Error(`${name}: ${e.message}`);
      });
      encode(frames, `${out}/${name}.gif`);
    }),
  );
});
