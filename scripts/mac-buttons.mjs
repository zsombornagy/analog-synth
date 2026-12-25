// Presses "next" the way headphones or a media key do, in the real Safari of a Mac, on a page that was just opened.
// It takes over the mouse for a moment and opens a tab, so nobody should be using the computer. The terminal needs
// the permission to control the computer, under Privacy & Security, Accessibility.
// An iPhone is stricter than a Mac: it ignores buttons that the page has not claimed after its first sound. So this
// checks for that as well.
// Usage: npm run mac-buttons
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'vite';

const PATIENCE_MS = 12000;

/** Runs in the page before the app. It tells this script what the app claims, what it hears and what is open. */
function spy() {
  const { mediaSession } = navigator;
  const seen = { claimed: [], heard: [] };
  const claim = mediaSession.setActionHandler.bind(mediaSession);
  let hasSound = false;
  mediaSession.setActionHandler = (action, run) => {
    if (hasSound) seen.claimed.push(action);
    claim(action, run && ((details) => { seen.heard.push(action); run(details); }));
  };
  const { play } = HTMLMediaElement.prototype;
  HTMLMediaElement.prototype.play = function () {
    this.addEventListener('playing', () => (hasSound = true), { once: true });
    return play.call(this);
  };
  setInterval(() => {
    const at = document.querySelector('.power-non-stop')?.getBoundingClientRect();
    const button = at && { x: screenX + at.x + at.width / 2, y: screenY + outerHeight - innerHeight + at.y + at.height / 2 };
    const title = document.querySelector('.song-headline')?.value;
    const plays = !!document.querySelector('.listen-btn.play.on');
    void fetch('/seen', { method: 'POST', body: JSON.stringify({ ...seen, button, title, plays }) });
  }, 200);
}

let seen = {};
const server = await createServer({
  logLevel: 'error',
  server: { port: 0, hmr: false, watch: null },
  plugins: [{
    name: 'spy',
    transformIndexHtml: () => [{ tag: 'script', children: `(${spy})()`, injectTo: 'head-prepend' }],
    configureServer: ({ middlewares }) => void middlewares.use('/seen', async (request, response) => {
      let body = '';
      for await (const part of request) body += part;
      seen = JSON.parse(body);
      response.end();
    }),
  }],
});

const until = async (what, isTrue) => {
  for (const start = Date.now(); !isTrue(seen); ) {
    assert.ok(Date.now() - start < PATIENCE_MS, `${what}: ${JSON.stringify(seen)}`);
    await new Promise((done) => setTimeout(done, 100));
  }
  console.log(`✓ ${what}`);
};
const onMac = (code, ...args) => execFileSync('osascript', ['-l', 'JavaScript', '-e', `function run(args) { ${code} }`, ...args.map(String)]);
const click = ({ x, y }) => onMac(`
  ObjC.import('CoreGraphics');
  const at = $.CGPointMake(Number(args[0]), Number(args[1]));
  for (const type of [$.kCGEventMouseMoved, $.kCGEventLeftMouseDown, $.kCGEventLeftMouseUp]) {
    $.CGEventPost($.kCGHIDEventTap, $.CGEventCreateMouseEvent(null, type, at, $.kCGMouseButtonLeft));
    delay(0.1);
  }`, x, y);
const NEXT = 4;
const press = (command) => onMac(`
  $.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/MediaRemote.framework').load;
  ObjC.bindFunction('MRMediaRemoteSendCommand', ['bool', ['int', 'id']]);
  $.MRMediaRemoteSendCommand(Number(args[0]), $());
  delay(0.3);`, command);

await server.listen();
const url = server.resolvedUrls.local[0];
try {
  execFileSync('open', ['-a', 'Safari', url]);
  await until('opens in Safari', ({ button }) => button);
  // The window may still be on its way to the front.
  await new Promise((done) => setTimeout(done, 1000));
  click(seen.button);
  await until('plays the first song', ({ plays }) => plays);
  await until('claims the buttons once there is sound', ({ claimed }) => claimed.includes('nexttrack') && claimed.includes('previoustrack'));
  const { title } = seen;
  press(NEXT);
  await until('hears the button', ({ heard }) => heard.includes('nexttrack'));
  await until('goes to the next song', (now) => now.plays && now.title !== title);
} finally {
  onMac(`for (const w of Application('Safari').windows()) for (const t of w.tabs()) if (t.url()?.startsWith(args[0])) { t.close(); return; }`, url);
  await server.close();
}
