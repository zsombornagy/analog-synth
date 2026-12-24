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
