import type { Machine } from '../../song/machines';
import { h } from '../dom';
import { currentTheme, onColours } from '../themes';

/** Every picture by its file, without loading it. The magazine has printed ones, and some themes have their own. */
const FILES = {
  ...import.meta.glob<string>('../../assets/print/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }),
  ...import.meta.glob<string>('../../assets/photos/*/*.webp', { eager: true, query: '?url&no-inline', import: 'default' }),
};

/** The themes with pictures of the machines, and the folder they are in. */
const FOLDERS: Record<string, string> = { magazine: 'print', amber: 'photos/amber', nineties: 'photos/nineties' };

const nameOf = (id: string) => (id === 'heartbeat' ? 'drum-machine' : id);

/** The address of a machine's picture in the look of the page, or null in a theme without them. */
function addressOf({ id }: Machine, size: 'large' | 'small'): string | null {
  const folder = FOLDERS[currentTheme().id];
  return folder ? FILES[`../../assets/${folder}/${nameOf(id)}${size === 'small' ? '-small' : ''}.webp`] : null;
}

/** A picture of the machine, or nothing in a theme without them. */
export function photo(machine: Machine, size: 'large' | 'small'): HTMLImageElement | null {
  const src = addressOf(machine, size);
  return src === null ? null : h('img', { class: size === 'large' ? 'panel-photo' : '', src, alt: '', draggable: false });
}

/** The pictures that are ready to show. The browser may drop them if nothing holds on to them. */
let ready: HTMLImageElement[] = [];
let readyFor = '';

/** Loads those of the theme once the cover is there, so that the synth page does not open without them. */
export function preparePhotos(machines: Machine[]) {
  const load = () => {
    if (readyFor === currentTheme().id) return;
    readyFor = currentTheme().id;
    ready = machines.flatMap((m) => [photo(m, 'large'), photo(m, 'small')]).filter((el) => el !== null);
    // One that fails is tried again when the page shows it.
    for (const el of ready) el.decode().catch(() => {});
  };
  onColours(load);
  if (document.readyState === 'complete') load();
  else window.addEventListener('load', load, { once: true });
}
