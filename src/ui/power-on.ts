import { VERSION } from '../version';
import { h } from './dom';

const FADE_MS = 700;

/**
 * The opening screen. Browsers only allow sound after a click or key press, so this asks
 * for one, then calls onStart from inside it.
 */
export function showPowerOn(onStart: () => void) {
  const screen = h('div', { class: 'power' },
    h('div', { class: 'power-inner' },
      h('div', { class: 'power-title' }, 'Afterglow'),
      h('div', { class: 'power-sub' }, 'A vintage analog polysynth and tracker'),
      h('div', { class: 'power-version' }, `Version ${VERSION}`),
      h('button', { class: 'power-btn', type: 'button' }, h('span', { class: 'power-led' }), 'Power on'),
      h('div', { class: 'power-hint' }, 'Opens with "First Light". Press Space to play it; there are more songs under Demos.'),
    ),
  );
  const start = () => {
    window.removeEventListener('keydown', onKey, true);
    screen.classList.add('gone');
    setTimeout(() => screen.remove(), FADE_MS);
    onStart();
  };
  // Until it starts, every key belongs to this screen.
  const onKey = (e: KeyboardEvent) => {
    e.stopImmediatePropagation();
    if (e.code !== 'Space' && e.code !== 'Enter') return;
    e.preventDefault();
    start();
  };
  screen.addEventListener('click', start, { once: true });
  window.addEventListener('keydown', onKey, true);
  document.body.append(screen);
}
