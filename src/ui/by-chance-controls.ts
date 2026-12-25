// The dice that write one part of a generated song again, its other band, and the list of styles.

import { canRollBand, partOf, rollBand, rollPart } from '../songs/generate/reroll';
import { store } from '../state/store';
import { STYLE_CHOICES, wantStyle, wantedStyle } from '../state/style-choice';
import { button, h, svg } from './dom';

const PIPS = [[4, 4], [12, 4], [8, 8], [4, 12], [12, 12]];

/** A button with a die on it. */
function dieButton(title: string, run: () => void, className: string): HTMLButtonElement {
  const el = button('', title, (e) => {
    e.stopPropagation();
    run();
  }, `die ${className}`);
  el.append(svg('svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' },
    svg('rect', { x: 0.75, y: 0.75, width: 14.5, height: 14.5, rx: 3 }),
    ...PIPS.map(([cx, cy]) => svg('circle', { cx, cy, r: 1.5 })),
  ));
  return el;
}

/** A list of the styles. `onChoice` is called after another one is chosen. */
export function styleSelect(onChoice = () => {}): HTMLElement {
  const el = h('select', { title: 'The style of the songs from Surprise me and Non-stop', 'aria-label': 'Style of generated songs' },
    ...STYLE_CHOICES.map(({ id, name, about }) => h('option', { value: id, title: about }, name)));
  el.value = wantedStyle();
  el.addEventListener('change', () => {
    wantStyle(el.value);
    onChoice();
  });
  return el;
}

const NEW: Record<string, string> = { drums: 'new drums', bass: 'a new bass line', arp: 'a new arpeggio', tune: 'a new tune', answers: 'new answers to the tune', bells: 'new bells' };

/** The dice of an instrument in a generated song, or null if it has none. */
export function partDie(index: number, className = ''): HTMLButtonElement | null {
  const part = partOf(store.song, index);
  if (!part) return null;
  return dieButton(`Generate ${NEW[part]}. The rest of the song stays the same.`, () => {
    let names: string[] | null = null;
    store.change((s) => (names = rollPart(s, index)));
    store.status(names ? `Generated ${NEW[part]} for ${(names as string[]).join(' and ')}. Undo restores the old one.` : 'No different version was found');
  }, className);
}

/** Swaps every sound of a generated song. Null for other songs. */
export function bandButton(className: string): HTMLButtonElement | null {
  if (!canRollBand(store.song)) return null;
  return button('New band', 'Play the same notes with other instruments', () => {
    store.change(rollBand);
    store.status(`A new band: ${store.song.instruments.map((i) => i.name).join(', ')}. Undo restores the old one.`);
  }, className);
}
