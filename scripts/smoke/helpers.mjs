// Things several of the checks do.

export const rename = async (page, title) => {
  await page.fill('.song-headline', title);
  await page.press('.song-headline', 'Enter');
};

/** From here on the browser has no room to store anything. */
export const fillStorage = (page) => page.evaluate(() => {
  Storage.prototype.setItem = () => {
    throw new DOMException('Full', 'QuotaExceededError');
  };
});

/** What a link to "Something Moves" holds. */
export const songLink = (page) => page.evaluate(async () => {
  const [{ encodeSong }, { SONGS }] = await Promise.all([import('/src/song/link.ts'), import('/src/songs/index.ts')]);
  return encodeSong(SONGS[2].make());
});

/** Calls fn in the page with the store and `arg`, and returns what it returns. */
export const inStore = (page, fn, arg) => page.evaluate(`import('/src/state/store.ts').then(({ store }) => (${fn})(store, ${JSON.stringify(arg)}))`);

/**
 * Waits until fn, which gets the store and `arg`, returns something true. For page.waitForFunction, a promise is true at
 * once, so that cannot wait for anything that first has to be imported.
 */
export async function until(page, fn, arg) {
  const end = Date.now() + 8000;
  while (!(await inStore(page, fn, arg))) {
    if (Date.now() > end) throw new Error(`Still not true after 8 seconds: ${fn}`);
    await page.waitForTimeout(30);
  }
}

/** Plays the last two rows of the open song. The last notes then ring for some seconds. */
export const playTheEnd = (page) => page.evaluate(async () => {
  const { store } = await import('/src/state/store.ts');
  // A song that was only just opened starts a moment later, and would go back to its first row.
  while (!store.audio.place) await new Promise((done) => setTimeout(done, 20));
  const { order, patterns } = store.song;
  store.audio.play('song', order.length - 1, 0, patterns[order.at(-1)].rows - 2);
});
