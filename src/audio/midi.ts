const NOTE_OFF = 0x80;
const NOTE_ON = 0x90;

export interface MidiHandlers {
  noteOn(key: number, velocity: number): void;
  noteOff(key: number): void;
  /** Whether any keyboard is connected. Called at the start, and when one is plugged in or out. */
  connected(any: boolean): void;
}

/** Listens to every connected MIDI keyboard, including ones plugged in later. */
export async function connectMidi(handlers: MidiHandlers) {
  if (!('requestMIDIAccess' in navigator)) return;
  const onMessage = ({ data }: MIDIMessageEvent) => {
    if (!data || data.length < 3) return;
    const [status, key, velocity] = data;
    const command = status & 0xf0;
    // Many keyboards send a note-on with no velocity to mean note-off.
    if (command === NOTE_ON && velocity > 0) handlers.noteOn(key, velocity / 127);
    else if (command === NOTE_OFF || command === NOTE_ON) handlers.noteOff(key);
  };
  try {
    const access = await navigator.requestMIDIAccess();
    const bind = () => {
      const inputs = [...access.inputs.values()].filter((input) => input.state === 'connected');
      for (const input of inputs) input.onmidimessage = onMessage;
      handlers.connected(inputs.length > 0);
    };
    bind();
    access.onstatechange = bind;
  } catch {
    // No permission or no MIDI: the computer keyboard still works.
  }
}
