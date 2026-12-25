import { allowed } from '../state/storage';

export interface Theme {
  id: string;
  name: string;
  text: string;
}

/** The first one is what the stylesheets describe by themselves. The others are in styles/themes/, by their id. */
export const THEMES: Theme[] = [
  { id: 'magazine', name: 'Magazine', text: 'A computer music magazine of the 80s, cut up and pasted down' },
  { id: 'amber', name: 'Amber', text: 'Dark, with warm lights and wooden sides. The first look of this app' },
  { id: 'nineties', name: 'Nineties', text: 'Grey bevelled buttons and pixel letters, like the trackers for DOS' },
  { id: 'plain', name: 'Plain', text: 'No decoration. Light or dark, as the computer is set' },
];

/** Also read in index.html, so that the first thing on the screen is in the right colours. The preview shares it. */
const KEY = 'afterglow.theme';

const root = document.documentElement;
const listeners: (() => void)[] = [];

/** Calls fn when the colours have changed, for what is drawn by script. */
export const onColours = (fn: () => void) => void listeners.push(fn);

export const currentTheme = () => THEMES.find((t) => t.id === root.dataset.theme) ?? THEMES[0];

function show(id: string) {
  if (id === THEMES[0].id) delete root.dataset.theme;
  else root.dataset.theme = id;
  coloursChanged();
}

function coloursChanged() {
  // The bar of a phone's browser takes the colour of the header.
  const paper = getComputedStyle(root).getPropertyValue('--paper');
  if (paper) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', paper);
  for (const fn of listeners) fn();
}

export function setTheme(id: string) {
  show(id);
  try {
    allowed('localStorage')?.setItem(KEY, id);
  } catch {
    // It is full. The theme stays until the page is closed.
  }
}

/** What the themes write with. */
const FONTS = ['400 16px "Barlow Condensed"', '600 16px "Barlow Condensed"', '700 16px "Barlow Condensed"', '500 16px Besley', '16px "Bowlby One"', '400 16px "IBM Plex Mono"', '600 16px "IBM Plex Mono"', '16px VT323'];
const FONTS_MS = 600;
let fonts: Promise<unknown> | null = null;

/** Loads them all. The window with the themes shows every one, and would change its size as they come in. */
export function prepareFonts() {
  const load = () => (fonts ??= Promise.all(FONTS.map((font) => document.fonts.load(font))).catch(() => {}));
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, { once: true });
}

/** Waits for them, but not for long. */
export const fontsReady = () => Promise.race([fonts, new Promise((done) => setTimeout(done, FONTS_MS))]);

export function startThemes() {
  // The one that was kept can be from another version.
  show(currentTheme().id);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', coloursChanged);
}
