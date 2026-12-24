// The header fits in windows of every width.
import assert from 'node:assert/strict';

export const checks = {};

for (const width of [1100, 1280, 1440, 1920]) {
  checks[`fits a window ${width} wide`] = async (page) => {
    await page.setViewportSize({ width, height: 800 });
    assert.equal(await page.evaluate(() => document.querySelector('.header').scrollWidth), width);
    const { x, width: w } = await page.locator('.menu .btn').last().boundingBox();
    assert.ok(x + w <= width, `the menu ends at ${x + w}`);
  };
}
