import { hex2 } from '../song/notes';
import { store } from '../state/store';
import { isDialogOpen } from './dialogs/dialog';
import { openHelp } from './dialogs/help';
import { liveKeys } from './live-keys';
import { popup } from './popup';
import { saveSongFile } from './song-files';
import { patternKeydown } from './tracker/pattern-keys';

const COMMANDS: Record<string, (e: KeyboardEvent) => void> = {
  KeyZ: (e) => (e.shiftKey ? store.redo() : store.undo()),
  KeyY: () => store.redo(),
  KeyS: () => saveSongFile(),
};

function stepOrOctave(step: boolean, by: number) {
  if (step) store.setStep(store.step + by);
  else store.setOctave(store.octave + by);
  popup(step ? 'Step' : 'Octave', step ? store.step : store.octave);
}

const ACTIONS: Record<string, (e: KeyboardEvent) => void> = {
  F1: () => store.setView('tracker'),
  F2: () => store.setView('synth'),
  F3: () => store.setView('mixer'),
  Space: (e) => (e.shiftKey ? void store.playFromCursor() : store.togglePlay()),
  BracketLeft: (e) => stepOrOctave(e.shiftKey, -1),
  BracketRight: (e) => stepOrOctave(e.shiftKey, 1),
};

/** Handles a key anywhere in the app. Returns true when it used it. */
function keydown(e: KeyboardEvent): boolean {
  const run = (e.metaKey || e.ctrlKey ? COMMANDS : ACTIONS)[e.code];
  if (run) {
    run(e);
    return true;
  }
  if (e.key === '?') {
    openHelp();
    return true;
  }
  if (e.altKey && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
    store.selectInstrument(store.instrumentIndex + (e.code === 'ArrowUp' ? -1 : 1));
    popup(`Instrument ${hex2(store.instrumentIndex)}`, store.instrument.name);
    return true;
  }
  if (store.view !== 'tracker') return liveKeys.press(e) !== null;
  if (e.code === 'Enter') {
    void store.playFromCursor();
    return true;
  }
  const { editing } = store;
  const used = patternKeydown(e);
  if (store.editing !== editing) popup('Edit mode', store.editing ? 'On' : 'Off');
  return used;
}

/** A fader is an input too, but takes no letters. */
const isTyping = (target: EventTarget | null) => target instanceof HTMLElement && target.matches('input:not([type="range"]), textarea');

/** What someone needs to choose from a list. Any other key leaves the list, and does what it does elsewhere. */
const LIST_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', 'Enter', 'Escape', 'Tab', 'Shift', 'Control', 'Alt', 'Meta']);

export function installShortcuts() {
  window.addEventListener('keydown', (e) => {
    if (isTyping(e.target) || isDialogOpen()) return;
    if (e.target instanceof HTMLSelectElement) {
      if (LIST_KEYS.has(e.key)) return;
      e.target.blur();
    }
    if (keydown(e)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => liveKeys.release(e));
  window.addEventListener('blur', () => liveKeys.releaseAll());
}
