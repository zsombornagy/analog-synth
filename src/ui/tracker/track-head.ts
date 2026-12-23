import type { Track } from '../../song/types';
import { store } from '../../state/store';
import { button, h, textField } from '../dom';

/** A track's name with its mute and solo buttons. */
export function createTrackHead(track: Track, index: number): HTMLElement {
  const toggle = (key: 'mute' | 'solo') => () => store.change((s) => (s.tracks[index][key] = !s.tracks[index][key]), { listening: true });
  return h('span', { class: `th${track.mute ? ' muted' : ''}` },
    textField(track.name, (name) => store.change((s) => (s.tracks[index].name = name || `Track ${index + 1}`)), { class: 'th-name' }),
    button('M', 'Mute', toggle('mute'), `th-btn m${track.mute ? ' on' : ''}`),
    button('S', 'Solo', toggle('solo'), `th-btn s${track.solo ? ' on' : ''}`),
  );
}
