import { Player } from '../state/player';
import { store } from '../state/store';

const TYPING_MS = 500;

/** The field that someone is writing in. */
function openField(): HTMLInputElement | null {
  const el = document.activeElement;
  return el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'number') ? el : null;
}

/** Leaves the field, so that what is in it goes to the song that is open now, and not to the next one. */
export const finishTyping = () => openField()?.blur();

/** What someone writes is about the open song, or is lost if a window is drawn again. */
function whenFree(run: () => void) {
  if (openField()) setTimeout(() => whenFree(run), TYPING_MS);
  else run();
}

export const player = new Player(store, whenFree);
