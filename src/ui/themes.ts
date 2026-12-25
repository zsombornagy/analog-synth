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
  { id: 'biomech', name: 'Biomech', text: 'Bones, tubes and dark metal' },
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

export function startThemes() {
  // The one that was kept can be from another version.
  show(currentTheme().id);
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', coloursChanged);
}
