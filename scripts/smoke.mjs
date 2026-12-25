// Uses the app in a real browser the way a person would, and checks what happens. The checks are in smoke/.
// Usage: npm run smoke [-- words in the names of the checks to run]
import { powerOn, withApp } from './browser.mjs';
import { checks as generated } from './smoke/generated.mjs';
import { checks as instruments } from './smoke/instruments.mjs';
import { checks as midi } from './smoke/midi.mjs';
import { PHONE, checks as phone } from './smoke/phone.mjs';
import { checks as playing } from './smoke/playing.mjs';
import { checks as songs } from './smoke/songs.mjs';
import { checks as themes } from './smoke/themes.mjs';
import { checks as tracker } from './smoke/tracker.mjs';
import { checks as windows } from './smoke/windows.mjs';

const AT_ONCE = 4;
const only = process.argv.slice(2).join(' ');

await withApp(async (open, url) => {
  const queue = [
    ...Object.entries({ ...tracker, ...instruments, ...songs, ...generated, ...playing, ...midi, ...windows, ...themes }).map(([name, check]) => [name, check, {}]),
    ...Object.entries(phone).map(([name, check]) => [`${name} (phone)`, check, PHONE]),
  ].filter(([name]) => name.includes(only));
  let failed = 0;
  const worker = async () => {
    for (let next = queue.shift(); next; next = queue.shift()) {
      const [name, check, options] = next;
      const page = await open(options);
      page.setDefaultTimeout(8000);
      try {
        await powerOn(page);
        await check(page, url);
        console.log(`✓ ${name}`);
      } catch (err) {
        failed++;
        console.error(`✗ ${name}\n${err.stack}`);
      }
      await page.context().close();
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  if (failed) process.exitCode = 1;
});
