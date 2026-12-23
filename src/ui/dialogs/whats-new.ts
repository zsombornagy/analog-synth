import changelog from '../../../CHANGELOG.md?raw';
import { parseChangelog, releaseHtml } from '../../changelog';
import { COMMIT, VERSION } from '../../version';
import { button, h } from '../dom';
import { openDialog } from './dialog';

const SEEN_KEY = 'afterglow.seenVersion';

function openWhatsNew() {
  const releases = parseChangelog(changelog).map(({ version, date, body }) =>
    h('section', { class: 'release' },
      h('h4', null, h('span', { class: 'rel-version' }, version), h('span', { class: 'rel-date' }, date)),
      h('div', { class: 'release-body', innerHTML: releaseHtml(body) }),
    ),
  );
  openDialog('whats-new', "What's new", releases);
}

/** The version number in the header. A dot marks changes that have not been looked at. */
export function versionButton(): HTMLElement {
  const el = button(VERSION, `What's new in Afterglow (build ${COMMIT})`, () => {
    localStorage.setItem(SEEN_KEY, VERSION);
    el.classList.remove('unseen');
    openWhatsNew();
  }, 'version');
  el.classList.toggle('unseen', localStorage.getItem(SEEN_KEY) !== VERSION);
  return el;
}
