import { Player } from '../state/player';
import { store } from '../state/store';

const TYPING_MS = 500;

function isTyping(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'number');
}

/** What someone writes is about the open song, or is lost if a window is drawn again. */
function whenFree(run: () => void) {
  if (isTyping()) setTimeout(() => whenFree(run), TYPING_MS);
  else run();
}

export const player = new Player(store, whenFree);
