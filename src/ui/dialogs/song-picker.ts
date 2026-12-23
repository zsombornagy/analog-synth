import { songSeconds } from '../../song/song';
import { SONGS } from '../../songs';
import { store } from '../../state/store';
import { h } from '../dom';
import { openDialog } from './dialog';

const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.round(seconds) % 60).padStart(2, '0')}`;

export function openSongPicker() {
  const cards = SONGS.map(({ title, mood, make }) => {
    const song = make();
    const open = () => {
      close();
      store.replaceSong(song, `Loaded "${title}". Undo brings your song back.`);
    };
    return h('button', { class: 'demo', type: 'button', on: { click: open } },
      h('b', null, title),
      h('span', { class: 'demo-meta' }, `${minutes(songSeconds(song))} · ${song.bpm} BPM · ${song.instruments.length} instruments`),
      h('span', { class: 'demo-mood' }, mood),
    );
  });
  const close = openDialog('demos', 'Built-in songs', [h('div', { class: 'demo-list' }, ...cards)]);
}
