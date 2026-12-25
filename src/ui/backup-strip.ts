import { store } from '../state/store';
import { button, h } from './dom';
import { backUpSongs, plural } from './song-files';

const strip = h('div', { class: 'backup-strip', hidden: true });

/** A strip above every page that now and then suggests a backup. */
export const createBackupStrip = () => strip;

/** Shows it if it is time for a backup. Someone who only listens is not asked. */
export function suggestBackup() {
  const { library } = store;
  const missing = library.needsBackup();
  if (!missing) return;
  strip.replaceChildren(
    h('span', { class: 'backup-note' }, `${plural(missing, 'song')} ${missing === 1 ? 'is' : 'are'} not in a backup yet, and only in this browser.`),
    button('Back up all', 'Save all your songs in one file', () => {
      backUpSongs();
      strip.hidden = true;
    }),
    button('Later', 'Close this. It comes back in three days at the earliest.', () => {
      strip.hidden = true;
      library.backupSuggested();
    }),
  );
  strip.hidden = false;
  // The other strip can be in its place. Then it was not seen.
  if (strip.getClientRects().length) library.backupSuggested();
  // Also when the backup is made in the Songs window.
  const stop = store.on('library', () => {
    if (library.needsBackup(0)) return;
    strip.hidden = true;
    stop();
  });
}
