import { beforeEach, describe, expect, it } from 'vitest';
import { LiveNotes } from '../src/state/live-notes';
import { SONGS } from '../src/songs';

let sent: string[];
let host: ConstructorParameters<typeof LiveNotes>[0] & { paused: boolean };
let live: LiveNotes;
beforeEach(() => {
  sent = [];
  host = {
    song: SONGS[0].make(),
    instrumentIndex: 1,
    paused: false,
    audio: {
      noteOn: (instrument, key, note) => void sent.push(`on ${instrument} ${key} ${note}`),
      noteOff: (instrument, key) => void sent.push(`off ${instrument} ${key}`),
    },
    stop: () => void sent.push('stop'),
    ensureAudio: async () => true,
    status: () => {},
    emit: () => {},
  };
  live = new LiveNotes(host);
});

describe('live notes', () => {
  it('plays the selected instrument, and lets go of the one it started on', async () => {
    await live.noteOn(60);
    Object.assign(host, { instrumentIndex: 2 });
    live.noteOff(60);
    expect(sent).toEqual(['on 1 60 60', 'off 1 60']);
  });

  it('does not start a note whose key came up while the sound was starting', async () => {
    const started = live.noteOn(60);
    live.noteOff(60);
    await started;
    expect(sent).toEqual(['off 1 60']);
  });

  it('ends a pause', async () => {
    host.paused = true;
    await live.noteOn(60);
    expect(sent).toEqual(['stop', 'on 1 60 60']);
  });

  it('tells the MIDI keyboard from the one of the computer, and splits it', async () => {
    live.askForMidiSplit(true);
    expect(live.midiNoteOn(50, 1)).toBeNull();
    live.setMidiSplit(true);
    live.setMidiHalf('left', { instrument: 0, octaves: 1 });
    expect(live.midiNoteOn(49, 1)).toMatchObject({ note: 61, instrument: 0 });
    expect(live.midiNoteOn(50, 1)).toMatchObject({ note: 50, instrument: 1 });
    void live.noteOn(49);
    expect(live.held.size).toBe(3);
    // Nobody can let go of a key that is unplugged.
    live.setMidiConnected(true);
    live.setMidiConnected(false);
    expect([...live.held.keys()]).toEqual([49]);
  });

  it('stays with its instruments when they get other numbers', async () => {
    live.setMidiHalf('right', { instrument: 2 });
    await live.noteOn(60);
    await live.noteOn(62, 1, { instrument: 0 });
    const withoutFirst = (i: number) => (i === 0 ? null : i - 1);
    live.renumberMidi(withoutFirst);
    live.renumberHeld(withoutFirst);
    expect(live.midi.right.instrument).toBe(1);
    live.noteOff(60);
    live.noteOff(62);
    expect(sent.slice(2)).toEqual(['off 0 60']);
  });
});
