import { h } from '../dom';
import { THEMES, currentTheme, fontsReady, setTheme, type Theme } from '../themes';
import { isDialogOpen, openDialog } from './dialog';

const CELLS = [['C-4', '00'], ['===', ''], ['G-3', '02'], ['D#5', '03']];

/** A theme as a small picture of itself, in its own colours and letters. */
const card = ({ id, name, text }: Theme) =>
  h('button', { class: 'theme-card', type: 'button', dataset: { theme: id }, on: { click: () => choose(id) } },
    h('span', { class: 'theme-sample', attrs: { 'aria-hidden': 'true' } },
      h('span', { class: 'theme-title' }, 'Afterglow'),
      ...CELLS.map(([note, inst], i) => h('span', { class: `theme-row${i === 2 ? ' play' : ''}` }, h('b', { class: `ic${i}` }, h('span', { class: 'n' }, note)), ` ${inst}`)),
    ),
    h('span', { class: 'theme-name' }, name),
    h('span', { class: 'theme-text' }, text),
  );

function choose(id: string) {
  setTheme(id);
  light();
}

function light() {
  for (const el of document.querySelectorAll<HTMLElement>('.theme-card')) el.setAttribute('aria-pressed', String(el.dataset.theme === currentTheme().id));
}

export async function openThemes() {
  await fontsReady();
  // After a second click.
  if (isDialogOpen()) return;
  openDialog('themes', 'Theme', [h('div', { class: 'theme-cards' }, ...THEMES.map(card))]);
  light();
}
