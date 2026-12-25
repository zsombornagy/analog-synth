import { TAPES } from '../songs';
import { store } from '../state/store';

const BUILT_IN_COLOURS = ['var(--red)', '#c79a3a', '#8d6bff'];
const COLOURS = ['var(--cyan)', 'var(--yellow)', 'var(--pink)', 'var(--green)', '#ff7a00'];

/** The colour of the stripe on a cassette. */
export function tapeColour(id: string): string {
  const ours = TAPES.findIndex((tape) => tape.id === id);
  if (ours >= 0) return BUILT_IN_COLOURS[ours];
  return COLOURS[Math.max(0, store.library.tapes().findIndex((tape) => tape.id === id)) % COLOURS.length];
}
