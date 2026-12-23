const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;

export interface MidiHandlers {
  noteOn(note: number, velocity: number): void;
  noteOff(note: number): void;
}

/** Listens to every connected MIDI keyboard, including ones plugged in later. */
export async function connectMidi(handlers: MidiHandlers) {
  if (!('requestMIDIAccess' in navigator)) return;
  const onMessage = ({ data }: MIDIMessageEvent) => {
    if (!data || data.length < 3) return;
    const [status, note, velocity] = data;
    const command = status & 0xf0;
    // Many keyboards send a note-on with no velocity to mean note-off.
    if (command === NOTE_ON && velocity > 0) handlers.noteOn(note, velocity / 127);
    else if (command === NOTE_OFF || command === NOTE_ON) handlers.noteOff(note);
  };
  try {
    const access = await navigator.requestMIDIAccess();
    const bind = () => access.inputs.forEach((input) => (input.onmidimessage = onMessage));
    bind();
    access.onstatechange = bind;
  } catch {
    // No permission or no MIDI: the computer keyboard still works.
  }
}
