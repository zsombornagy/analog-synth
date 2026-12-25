import artwork from '../assets/now-playing.jpg';
import { SONGS } from '../songs';
import { MY_SONGS } from '../state/song-library';
import { store } from '../state/store';
import { earlier, hasEarlier, isNonStop, isPassing, surprise } from './by-chance';

/** Where the open song is from, in the place of an album. */
function album(): string {
  const { library, song, songId } = store;
  if (isPassing(song)) return 'Generated songs';
  const saved = songId && library.find(songId);
  if (!saved) return SONGS.some(({ title }) => title === song.title) && !songId ? 'Demo tape' : MY_SONGS.name;
  const tape = library.tapeOf(saved);
  return library.tapes().find(({ id }) => id === tape)?.name ?? MY_SONGS.name;
}

/** Lets the buttons of the phone, the car, headphones or a keyboard work the song. Not every browser knows all of them. */
function listenToButtons() {
  const { mediaSession } = navigator;
  const set = (action: MediaSessionAction, run: (() => void) | null) => {
    try {
      mediaSession.setActionHandler(action, run);
    } catch {
      // The others may still work.
    }
  };
  set('play', () => void store.resume());
  set('pause', () => store.pause());
  // Only among generated songs is there a next one. Other songs would be left by mistake.
  const showOthers = () => {
    const generated = isPassing(store.song) || isNonStop();
    set('nexttrack', generated ? () => void surprise() : null);
    set('previoustrack', generated && hasEarlier() ? earlier : null);
  };
  store.on('library', showOthers);
  showOthers();
  store.on('transport', () => {
    const state = store.transport.playing && !store.paused ? 'playing' : 'paused';
    if (mediaSession.playbackState !== state) mediaSession.playbackState = state;
  });
}

/** Tells the phone, the car or the keyboard what is playing. Without it they show the address of the page. */
export function announceSong() {
  if (!('mediaSession' in navigator)) return;
  listenToButtons();
  let shown = '';
  const announce = () => {
    const about = { title: store.song.title, artist: 'Afterglow', album: album() };
    if (JSON.stringify(about) === shown) return;
    shown = JSON.stringify(about);
    navigator.mediaSession.metadata = new MediaMetadata({ ...about, artwork: [{ src: new URL(artwork, location.href).href, sizes: '512x512', type: 'image/jpeg' }] });
  };
  store.on('song', (scope) => scope === 'all' && announce());
  store.on('library', announce);
  announce();
}
