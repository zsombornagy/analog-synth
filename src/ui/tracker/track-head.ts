import type { Track } from '../../song/types';
import { store } from '../../state/store';
import { h, textField } from '../dom';
import { muteAndSolo } from '../mute-solo';

/** A track's name with its mute and solo buttons. */
export function createTrackHead(track: Track, index: number): HTMLElement {
  return h('span', { class: `th${track.mute ? ' muted' : ''}` },
    textField(track.name, (name) => store.change((s) => (s.tracks[index].name = name || `Track ${index + 1}`)), { class: 'th-name' }),
    ...muteAndSolo(track, (s) => s.tracks[index]),
  );
}
