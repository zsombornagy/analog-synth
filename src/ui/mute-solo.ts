import type { Song } from '../song/types';
import { store } from '../state/store';
import { button } from './dom';

type Switches = { mute?: boolean; solo?: boolean };

/** The M and S buttons of a track or an instrument. `find` gets it from the song. */
export function muteAndSolo(now: Switches, find: (s: Song) => Switches): HTMLElement[] {
  const make = (key: keyof Switches, letter: string, title: string) => {
    const toggle = () => store.change((s) => {
      const it = find(s);
      it[key] = !it[key];
    }, { listening: true });
    const el = button(letter, title, toggle, `th-btn ${letter.toLowerCase()}${now[key] ? ' on' : ''}`);
    el.setAttribute('aria-pressed', String(!!now[key]));
    return el;
  };
  return [make('mute', 'M', 'Mute'), make('solo', 'S', 'Solo')];
}
