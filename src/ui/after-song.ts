import { store } from '../state/store';

const TYPING_MS = 500;

/** Whether someone is writing in a field. What they write is about the open song, or is lost if a window is drawn again. */
function isTyping(): boolean {
  const el = document.activeElement;
  return el instanceof HTMLInputElement && (el.type === 'text' || el.type === 'number');
}

/** Runs something each time a song has played to its end, but not before someone who is writing has finished. */
export function afterSong(run: () => void) {
  const go = () => {
    if (store.transport.playing) return;
    if (isTyping()) setTimeout(go, TYPING_MS);
    else run();
  };
  store.on('ended', go);
}
