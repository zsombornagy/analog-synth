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

/**
 * Plays the last two rows of the open song, and waits until it has rung out or starts again. That takes some seconds, and
 * more when the computer is busy, as the sound then falls behind.
 */
export const playTheEnd = (page) => page.evaluate(async () => {
  const { store } = await import('/src/state/store.ts');
  // A song that was only just opened starts a moment later, and would go back to its first row.
  while (!store.audio.place) await new Promise((done) => setTimeout(done, 20));
  const { order, patterns } = store.song;
  const last = { order: order.length - 1, row: patterns[order.at(-1)].rows - 2 };
  await new Promise((done, fail) => {
    setTimeout(() => fail(new Error('The song did not end')), 40000);
    store.on('ended', done);
    let isThere = false;
    store.on('transport', () => {
      const { playing, order: slot, row } = store.transport;
      const isLast = playing && slot === last.order && row >= last.row;
      if (isThere && playing && !isLast) done();
      isThere ||= isLast;
    });
    store.audio.play('song', last.order, 0, last.row);
  });
});
