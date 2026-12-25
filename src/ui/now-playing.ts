import artwork from '../assets/now-playing.jpg';
import { songSeconds } from '../song/song';
import { builtInTape } from '../songs';
import { MY_SONGS } from '../state/song-library';
import { store } from '../state/store';
import { finishTyping, player } from './player';

/** Where the open song is from, in the place of an album. */
function album(): string {
  const { library, song, songId } = store;
  if (player.isPassing) return 'Generated songs';
  const saved = songId && library.find(songId);
  if (!saved) return (!songId && builtInTape(song.title)?.name) || MY_SONGS.name;
  return library.tapeName(library.tapeOf(saved));
}

/** Lets the buttons of the phone, the car, headphones or a keyboard work the song. Not every browser knows all of them. */
function listenToButtons() {
  const { mediaSession } = navigator;
  const set = (action: MediaSessionAction, run: MediaSessionActionHandler | null) => {
    try {
      mediaSession.setActionHandler(action, run);
    } catch {
      // The others may still work.
    }
  };
  const claim = () => {
    set('play', () => void store.resume());
    set('pause', () => store.pause());
    // The slider for the time, which an iPhone shows anyway.
    set('seekto', ({ seekTime }) => seekTime !== undefined && store.seek(seekTime));
    // Always both, as an iPhone otherwise puts buttons for ten seconds back and forward in their place.
    set('nexttrack', () => player.skip(1, finishTyping));
    set('previoustrack', () => player.skip(-1, finishTyping));
  };
  claim();
  // Not asked of the browser, as Safari says that it plays as soon as the silent track does.
  let wasPlaying: boolean | null = null;
  store.on('transport', () => {
    const { playing } = store.transport;
    if (playing === wasPlaying) return;
    wasPlaying = playing;
    mediaSession.playbackState = playing ? 'playing' : 'paused';
    // Safari forgets the buttons that it is told about before the page has made its first sound.
    if (playing) claim();
  });
}

/** More rows than are missed when the page is busy. */
const JUMP_ROWS = 4;

/** Shows how far the song is. The browser counts on from there, so it is told only when something else happens. */
function showProgress() {
  let shown = '';
  let last = 0;
  const show = () => {
    const { song, playsPattern, transport: { playing, order, row } } = store;
    const now = JSON.stringify([playing, order, playsPattern, song.title, song.bpm, song.order]);
    // A song of one part starts again without going to another one, and someone may have gone to another place in it.
    const isJump = row < last || row > last + JUMP_ROWS;
    last = row;
    if (now === shown && !isJump) return;
    shown = now;
    const duration = playsPattern ? Infinity : songSeconds(song);
    const position = playsPattern ? 0 : Math.min(songSeconds(song, { order, row }), duration);
    navigator.mediaSession.setPositionState?.({ duration, position });
    if (!playsPattern) store.audio.showPlace(position);
  };
  store.on('transport', show);
  store.on('song', (scope) => scope === 'all' && show());
}

/** Tells the phone, the car or the keyboard what is playing. Without it they show the address of the page. */
export function announceSong() {
  if (!('mediaSession' in navigator)) return;
  listenToButtons();
  showProgress();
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
