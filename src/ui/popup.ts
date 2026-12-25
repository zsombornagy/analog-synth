import { h } from './dom';

const SHOWN_MS = 900;

const name = h('span', { class: 'popup-name' });
const value = h('b', { class: 'popup-value' });
// The line at the bottom says the same, and is the one that is read aloud.
const el = h('div', { class: 'popup', attrs: { 'aria-hidden': 'true' } }, name, value);
let timer = 0;

/** Shows for a moment, in the middle of the screen, what a key has just changed. */
export function popup(what: string, to: string | number) {
  if (!el.isConnected) document.body.append(el);
  name.textContent = what;
  value.textContent = String(to);
  el.classList.add('shown');
  clearTimeout(timer);
  timer = window.setTimeout(() => el.classList.remove('shown'), SHOWN_MS);
}
