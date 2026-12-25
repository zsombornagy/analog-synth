import { MACHINES } from '../song/machines';
import { store } from '../state/store';
import { createBackupStrip, suggestBackup } from './backup-strip';
import { h } from './dom';
import { createHeader } from './header';
import { listenNonStop } from './listening';
import { createMidiStrip, startMidi } from './midi-strip';
import { MixerView } from './mixer-view';
import { announceSong } from './now-playing';
import { createPiano } from './piano';
import { showPowerOn } from './power-on';
import { installShortcuts } from './shortcuts';
import { InstrumentList } from './sidebar/instrument-list';
import { SongOrder } from './sidebar/song-order';
import { openSharedSong } from './song-files';
import { createStatusBar } from './status-bar';
import { preparePhotos } from './synth/photos';
import { SynthView } from './synth/synth-view';
import { TrackerView } from './tracker/tracker-view';
import { prepareFonts, startThemes } from './themes';
import { createWayBack } from './way-back';

/** Puts the interface together and starts it. */
export function startApp(root: HTMLElement) {
  startThemes();
  const views: Record<string, HTMLElement> = {};
  const showView = () => {
    for (const [name, el] of Object.entries(views)) el.hidden = name !== store.view;
  };
  // Before the views listen themselves, so that they are on screen and can measure when they draw.
  store.on('view', showView);
  Object.assign(views, { tracker: new TrackerView().el, synth: new SynthView().el, mixer: new MixerView().el });
  showView();

  root.append(
    createHeader(),
    h('div', { class: 'body' },
      h('aside', { class: 'sidebar' }, new InstrumentList().el, new SongOrder().el),
      h('main', { class: 'main' }, createWayBack(), createBackupStrip(), ...Object.values(views)),
    ),
    h('footer', { class: 'footer' }, createMidiStrip(), createPiano(), createStatusBar()),
  );
  installShortcuts();
  preparePhotos(MACHINES);
  prepareFonts();
  announceSong();
  const start = () => {
    void store.ensureAudio();
    void startMidi();
  };
  showPowerOn(() => {
    start();
    suggestBackup();
  }, () => {
    start();
    listenNonStop();
  });
  void openSharedSong();
  // A link pasted over the address of the open page does not load it again.
  window.addEventListener('hashchange', () => void openSharedSong());
}
