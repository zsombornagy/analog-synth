import { connectMidi } from '../audio/midi';
import { hex2, noteName } from '../song/notes';
import { MAX_OCTAVES, type MidiSide } from '../state/midi-setup';
import { store } from '../state/store';
import { button, h } from './dom';
import { writeNote } from './tracker/pattern-keys';

/** Lets a MIDI keyboard play. In edit mode, it also writes into the pattern. */
export function startMidi() {
  return connectMidi({
    connected: (any) => store.live.setMidiConnected(any),
    noteOff: (key) => store.live.midiNoteOff(key),
    noteOn: (key, velocity) => {
      const played = store.live.midiNoteOn(key, velocity);
      if (played && store.editing && store.view === 'tracker') writeNote(played.note, { velocity, ...played });
    },
  });
}

/** What the MIDI keyboard plays, and where it is split in two. Shown above the piano while one is connected. */
export function createMidiStrip(): HTMLElement {
  const left = half('left');
  const right = half('right');
  const split = button('Split', 'Let the two halves of the MIDI keyboard play different instruments', () => store.live.setMidiSplit(!store.live.midi.split), 'btn sm toggle');
  const at = button('', 'Change where the MIDI keyboard is split', () => store.live.askForMidiSplit(!store.live.midiSplitting), 'btn sm toggle midi-at');
  const el = h('div', { class: 'midi-strip' }, h('span', { class: 'midi-title' }, 'MIDI keyboard'), split, at, left.el, right.el);
  const show = () => {
    const { midi, midiConnected, midiSplitting } = store.live;
    el.hidden = !midiConnected;
    if (!midiConnected) return;
    left.el.hidden = at.hidden = !midi.split;
    left.show(`Up to ${pianoName(midi.splitAt - 1)}`);
    right.show(midi.split ? `From ${pianoName(midi.splitAt)}` : '');
    split.classList.toggle('on', midi.split);
    split.setAttribute('aria-pressed', String(midi.split));
    at.classList.toggle('on', midiSplitting);
    at.textContent = midiSplitting ? 'Press a key…' : `at ${pianoName(midi.splitAt)}`;
  };
  store.on('midi', show);
  store.on('song', (scope) => scope === 'all' && show());
  show();
  return el;
}

/** C4 as it is written on the piano, not C-4 as in the tracker. */
const pianoName = (note: number) => noteName(note).replace('-', '');

/** The instrument and the octave of one half, or of the whole keyboard. */
function half(side: MidiSide) {
  const label = h('span', { class: 'midi-label' });
  const choice = h('select', {
    class: 'midi-select',
    title: 'What this part of the MIDI keyboard plays',
    on: {
      change: () => {
        store.live.setMidiHalf(side, { instrument: choice.value === '' ? null : Number(choice.value) });
        // Or the computer keyboard would go on choosing from the list instead of playing.
        choice.blur();
      },
    },
  });
  const octave = h('span', { class: 'midi-octave', title: 'Octaves up or down' });
  const turn = (by: number) => () => {
    const octaves = store.live.midi[side].octaves + by;
    if (Math.abs(octaves) <= MAX_OCTAVES) store.live.setMidiHalf(side, { octaves });
  };
  let listed = '';
  const show = (text: string) => {
    const { instrument, octaves } = store.live.midi[side];
    label.textContent = text;
    label.hidden = !text;
    octave.textContent = octaves > 0 ? `+${octaves}` : String(octaves).replace('-', '−');
    const names = store.song.instruments.map(({ name }, i) => `${hex2(i)} ${name}`);
    // Only when it is different, because that closes the list if it is open.
    if (names.join('\n') !== listed) {
      listed = names.join('\n');
      choice.replaceChildren(h('option', { value: '' }, 'Selected instrument'), ...names.map((name, i) => h('option', { value: String(i) }, name)));
    }
    choice.value = instrument === null ? '' : String(instrument);
  };
  const el = h('span', { class: 'midi-half' }, label, choice, button('−', 'An octave down', turn(-1), 'btn sm'), octave, button('+', 'An octave up', turn(1), 'btn sm'));
  return { el, show };
}
