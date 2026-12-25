import { hex2 } from '../song/notes';
import { store, type View } from '../state/store';
import { PREVIEW } from '../version';
import { exportWav } from './dialogs/export-wav';
import { openHelp } from './dialogs/help';
import { newSong, openSongs } from './dialogs/songs';
import { openThemes } from './dialogs/theme';
import { versionButton } from './dialogs/whats-new';
import { button, h, numberField } from './dom';
import { marked } from './marks';
import { createScopeButton } from './scope';
import { saveSongFile, shareLink } from './song-files';

export function createHeader(): HTMLElement {
  return h('header', { class: 'header' },
    h('div', { class: 'logo' },
      h('span', { class: 'logo-row' }, h('span', { class: 'logo-word' }, 'Afterglow'), versionButton()),
      PREVIEW
        ? h('a', { class: 'logo-sub preview', href: '../', title: 'A try-out of the next version, with songs of its own. Click for the regular one.' }, 'preview', h('span', { class: 'wide-only' }, ' of the next issue'))
        : h('span', { class: 'logo-sub' }, 'analog polysynth & tracker'),
    ),
    transport(),
    tabs(),
    createScopeButton(),
    h('div', { class: 'menu' },
      button('Songs', 'Your songs and the demo songs', openSongs, 'btn songs-btn'),
      button('New', 'Start a new, empty song', () => newSong(), 'btn wide-only'),
      button('Save', 'Save the song as a file. In this browser it is saved automatically.', () => saveSongFile()),
      button('Export WAV', 'Render the song to a WAV file', exportWav),
      button('Share', 'Copy a link that contains the whole song', () => void shareLink()),
      button('Theme', 'Choose how the app looks', openThemes),
      button('?', 'Keys and effects (?)', openHelp, 'btn wide-only'),
    ),
  );
}

function transport() {
  const play = marked(['play', 'stop'], 'Play / stop (Space)', () => store.togglePlay(), 'tbtn play');
  const loop = marked(['loop'], 'Loop the current pattern instead of playing the song', () => store.setLoopPattern(!store.loopPattern), 'tbtn loop');
  const edit = marked(['ring', 'edit'], 'Edit mode: keys write notes into the pattern, or record them while it plays (Esc). With Shift, it starts the song and records', (e) => (e.shiftKey ? void store.record() : store.setEditing(!store.editing)), 'tbtn rec wide-only');
  const undo = button('Undo', 'Undo', () => store.undo(), 'tbtn undo narrow-only');
  const bpm = numberField(store.song.bpm, 32, 255, (n) => store.change((s) => (s.bpm = n), { merge: 'bpm' }), { class: 'bpm', title: 'Tempo in beats per minute' });
  const position = h('span', { class: 'pos', title: 'Slot · pattern · row' });

  const showPosition = () => {
    const { playing, order, pattern, row } = store.transport;
    const at = playing ? [order, pattern, row] : [store.orderPos, store.patternIndex, store.cursor.row];
    position.textContent = at.map(hex2).join(' · ');
    play.classList.toggle('on', playing && !store.paused);
    loop.classList.toggle('on', store.loopPattern);
    edit.classList.toggle('on', store.editing);
    edit.classList.toggle('live', store.recording);
    edit.setAttribute('aria-pressed', String(store.editing));
  };
  const showTempo = (tempo: number) => {
    if (document.activeElement !== bpm) bpm.value = String(tempo);
  };
  store.on('transport', showPosition);
  store.on('cursor', showPosition);
  store.on('view', showPosition);
  store.on('editing', showPosition);
  store.on('song', () => {
    showPosition();
    showTempo(store.song.bpm);
  });
  // The F effect can change the tempo while playing.
  store.on('meters', (m) => store.transport.playing && showTempo(m.bpm));
  showPosition();

  return h('div', { class: 'transport' }, play, loop, edit, undo, h('label', { class: 'bpm-wrap wide-only' }, bpm, h('span', null, 'BPM')), position);
}

function tabs() {
  const views: [View, string, string][] = [['tracker', 'Tracker', 'F1'], ['synth', 'Synth', 'F2'], ['mixer', 'Mixer', 'F3']];
  const buttons = views.map(([view, label, key]) => button(label, `${label} (${key})`, () => store.setView(view), 'tab'));
  const light = () => buttons.forEach((b, i) => b.classList.toggle('on', views[i][0] === store.view));
  store.on('view', light);
  light();
  return h('div', { class: 'tabs' }, ...buttons);
}
