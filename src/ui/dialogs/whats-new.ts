import changelog from '../../../CHANGELOG.md?raw';
import { parseChangelog, releaseHtml } from '../../changelog';
import { COMMIT, VERSION, storageKey } from '../../version';
import { button, h } from '../dom';
import { openDialog } from './dialog';

const SEEN_KEY = storageKey('seenVersion');

function openWhatsNew() {
  const releases = parseChangelog(changelog).map(({ version, date, body }) =>
    h('section', { class: 'release' },
      h('h4', null, h('span', { class: 'rel-version' }, version), h('span', { class: 'rel-date' }, date)),
      h('div', { class: 'release-body', innerHTML: releaseHtml(body) }),
    ),
  );
  openDialog('whats-new', "What's new", releases);
}

// A browser can block storage. Then there is no telling what was seen, and no dot.

function isSeen(): boolean {
  try {
    return localStorage.getItem(SEEN_KEY) === VERSION;
  } catch {
    return true;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, VERSION);
  } catch {
    // The dot comes back next time.
  }
}

/** The version number in the header. A dot marks changes that have not been looked at. */
export function versionButton(): HTMLElement {
  const el = button(VERSION, `What's new in Afterglow (build ${COMMIT})`, () => {
    markSeen();
    el.classList.remove('unseen');
    openWhatsNew();
  }, 'version');
  el.classList.toggle('unseen', !isSeen());
  return el;
}
