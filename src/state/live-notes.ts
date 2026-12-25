import type { AudioHost } from '../audio/host';
import { MAX_NOTE, MIN_NOTE } from '../song/notes';
import { isInstrumentAudible } from '../song/song';
import type { Song } from '../song/types';
import { PLAIN_MIDI, renumber, sideOf, type MidiHalf, type MidiSetup, type MidiSide } from './midi-setup';

interface Host {
  readonly song: Song;
  readonly instrumentIndex: number;
  readonly audio: Pick<AudioHost, 'noteOn' | 'noteOff'>;
  readonly paused: boolean;
  stop(): void;
  ensureAudio(): Promise<boolean>;
  status(text: string): void;
  emit(topic: 'notes' | 'midi'): void;
}

/** What is added to the keys of the MIDI keyboard, to tell them from the notes played on this computer. */
const MIDI_KEYS = 128;

/** The notes someone plays by hand, on the keys of the computer, on the screen, or on a MIDI keyboard. */
export class LiveNotes {
  /**
   * The notes being held, by the key that plays them, and the instrument each one started on. Notes played on this
   * computer have their own number as the key. The keys of a MIDI keyboard come after those.
   */
  readonly held = new Map<number, { instrument: number; note: number }>();
  /** What the MIDI keyboard plays. */
  midi = PLAIN_MIDI;
  midiConnected = false;
  /** The next key that is pressed there, or on the piano on the screen, becomes the split point. */
  midiSplitting = false;

  constructor(private readonly host: Host) {}

  /** Plays a note until noteOff, on the selected instrument unless told otherwise. */
  async noteOn(note: number, velocity = 0.8, { key = note, instrument = this.host.instrumentIndex } = {}) {
    const { host } = this;
    // While the song stands still, nothing sounds, and so the key would not either.
    if (host.paused) host.stop();
    this.noteOff(key);
    const playing = { instrument, note };
    this.held.set(key, playing);
    if (!isInstrumentAudible(host.song, instrument)) host.status(`${host.song.instruments[instrument].name} is silent: see its M and S buttons in the mixer`);
    host.emit('notes');
    await host.ensureAudio();
    // The key may have come up while the audio was starting.
    if (this.held.get(key) === playing) host.audio.noteOn(playing.instrument, key, note, velocity);
  }

  noteOff(key: number) {
    const playing = this.held.get(key);
    if (!playing) return;
    this.held.delete(key);
    this.host.audio.noteOff(playing.instrument, key);
    this.host.emit('notes');
  }

  /** Plays a key of the MIDI keyboard. Returns what it played, or null if that is not a note. */
  midiNoteOn(key: number, velocity: number): { key: number; note: number; instrument: number } | null {
    if (this.midiSplitting) {
      this.splitMidiAt(key);
      return null;
    }
    const { instrument, octaves } = this.midi[sideOf(this.midi, key)];
    const played = { key: MIDI_KEYS + key, note: key + octaves * 12, instrument: instrument ?? this.host.instrumentIndex };
    if (played.note < MIN_NOTE || played.note > MAX_NOTE) return null;
    void this.noteOn(played.note, velocity, { key: played.key, instrument: played.instrument });
    return played;
  }

  midiNoteOff(key: number) {
    this.noteOff(MIDI_KEYS + key);
  }

  setMidiConnected(on: boolean) {
    if (on === this.midiConnected) return;
    this.midiConnected = on;
    this.midiSplitting = false;
    // Nobody can let go of a key that is unplugged.
    if (!on) for (const key of [...this.held.keys()]) if (key >= MIDI_KEYS) this.noteOff(key);
    this.host.emit('midi');
  }

  setMidiHalf(side: MidiSide, changes: Partial<MidiHalf>) {
    this.setMidi({ ...this.midi, [side]: { ...this.midi[side], ...changes } });
  }

  setMidiSplit(split: boolean) {
    this.setMidi({ ...this.midi, split });
  }

  /** Waits for a key to split the keyboard at, or stops waiting. */
  askForMidiSplit(on: boolean) {
    this.midiSplitting = on;
    if (on) this.host.status('Press the lowest key of the right half, on the MIDI keyboard or on the piano on the screen');
    this.host.emit('midi');
  }

  splitMidiAt(key: number) {
    this.setMidi({ ...this.midi, splitAt: key });
  }

  setMidi(midi: MidiSetup) {
    this.midi = midi;
    this.midiSplitting = false;
    this.host.emit('midi');
  }

  /** Another song has other instruments. The place of the split stays. */
  forgetMidiInstruments() {
    this.setMidi({ ...PLAIN_MIDI, splitAt: this.midi.splitAt });
  }

  /** Keeps the MIDI keyboard on its instruments when those get other numbers. */
  renumberMidi(newNumber: (instrument: number) => number | null) {
    const { left, right } = this.midi;
    if ([left, right].some(({ instrument: i }) => i !== null && newNumber(i) !== i)) this.setMidi(renumber(this.midi, newNumber));
  }

  /** The same for the notes that are held. Those of an instrument that is gone have ended. */
  renumberHeld(newNumber: (instrument: number) => number | null) {
    for (const [key, playing] of this.held) {
      const instrument = newNumber(playing.instrument);
      if (instrument === null) this.held.delete(key);
      else playing.instrument = instrument;
    }
  }
}
