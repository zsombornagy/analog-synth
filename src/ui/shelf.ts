import { TAPES } from '../songs';

const asked = new URLSearchParams(location.search);

/** The cassettes that come with the app and are shown. A hidden one is there if the address asks for it, as in `?club`. */
export const SHELF = TAPES.filter((tape) => !tape.hidden || asked.has(tape.id));
