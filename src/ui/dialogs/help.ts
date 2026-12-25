import { EFFECTS } from '../../song/types';
import { store } from '../../state/store';
import { COMMIT, VERSION } from '../../version';
import { h } from '../dom';
import { openDialog } from './dialog';

const KEYS: [keys: string, action: string][] = [
  ['Space', 'Play / stop (Shift: from the cursor row)'],
  ['Enter', 'Play the pattern from the cursor row'],
  ['Esc', 'Edit mode on / off (or clear the selection). Starting the song switches it off until the song stops'],
  ['Z S X D C … / Q 2 W 3 E …', 'Play notes, two octaves. Edit mode writes them at the cursor, or into the row that plays while Follow is on'],
  ['1 or `', 'Note off (===) in edit mode'],
  ['[ ]', 'Octave down / up'],
  ['Shift [ ]', 'Step size down / up (rows to move after typing)'],
  ['0-9 A-F', 'Type instrument, volume and effect values'],
  ['Arrows, Tab, PgUp/PgDn', 'Move around the pattern'],
  ['Shift + arrows, PgUp/PgDn, Home/End, or drag', 'Select a block'],
  ['⌘/Ctrl A', 'Select the track (twice: the whole pattern)'],
  ['⌘/Ctrl C X V', 'Copy, cut, paste'],
  ['⌘/Ctrl I', 'Fill the rows between the first and the last effect of the selection. In the volume column: volumes'],
  ['⌘/Ctrl ↑ ↓', 'Transpose a semitone (with Shift: an octave)'],
  ['Delete / Backspace', 'Clear the field (Shift: whole cell)'],
  ['Insert', 'Insert a row in this track'],
  ['Alt ↑ ↓', 'Previous / next instrument'],
  ['⌘/Ctrl Z, Shift ⌘/Ctrl Z', 'Undo, redo'],
  ['⌘/Ctrl S', 'Save the song as a file'],
  ['F1 F2 F3', 'Tracker, synth panel, mixer'],
];

const grid = (rows: [string, string][]) => h('div', { class: 'help-grid' }, ...rows.flatMap(([key, text]) => [h('kbd', null, key), h('span', null, text)]));

export function openHelp() {
  openDialog('help', 'Keys', [
    grid(KEYS),
    h('h3', null, 'MIDI keyboard'),
    h('p', null, 'requestMIDIAccess' in navigator
      ? 'A connected MIDI keyboard plays the selected instrument, or another one that is chosen in the strip above the piano. The strip can also split the keyboard in two halves with an instrument each. If the strip does not show, the browser may not have permission to use MIDI.'
      : 'This browser does not support MIDI keyboards on web pages. Safari does not, on any device. Chrome, Edge and Firefox on a computer do.'),
    h('h3', null, 'Pattern columns'),
    h('p', null, 'Each cell reads NOTE · INSTRUMENT · VOLUME · EFFECT. A note without a volume plays at 64 (hex). A new note in a track releases the one before it; === releases it on its own. Chords use several tracks.'),
    h('h3', null, 'Knobs'),
    h('p', null, 'A description appears when the mouse is over a knob. Dragging up and down changes it, Shift makes the steps smaller, and a double-click resets it.'),
    h('h3', null, 'Effects'),
    grid(EFFECTS.map((e) => [e.usage, `${e.name}. ${e.text}`])),
    h('p', { class: 'build' }, `Afterglow ${VERSION} (${COMMIT})${store.audio.ctx ? `, sound at ${store.audio.ctx.sampleRate} Hz` : ''}`),
  ]);
}
