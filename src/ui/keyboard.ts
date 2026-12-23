import { KEY_TO_SEMI } from '../song/notes';
import { h } from './dom';
import { store } from './store';

// The on-screen piano along the bottom: click or drag across it, and it lights up
// with whatever the computer keyboard or a MIDI controller plays.

const FIRST = 36; // C-2
const OCTAVES = 5;
const BLACK = new Set([1, 3, 6, 8, 10]);

export class Piano {
  readonly el = h('div', { class: 'piano' });
  private keys = new Map<number, HTMLElement>();
  private down: number | null = null;

  constructor() {
    const whites = h('div', { class: 'piano-keys' });
    let whiteIndex = 0;
    for (let n = FIRST; n < FIRST + OCTAVES * 12 + 1; n++) {
      const pc = n % 12;
      const black = BLACK.has(pc);
      const key = h('div', { class: black ? 'pk black' : 'pk white', dataset: { note: String(n) } });
      if (black) key.style.left = `calc(${whiteIndex} * var(--wk) - var(--bk) / 2)`;
      else {
        whiteIndex++;
        if (pc === 0) key.append(h('span', { class: 'pk-label' }, `C${Math.floor(n / 12) - 1}`));
      }
      this.keys.set(n, key);
      whites.append(key);
    }
    whites.style.setProperty('--whites', String(whiteIndex));
    this.el.append(whites);

    whites.addEventListener('pointerdown', (e) => {
      const n = this.noteAt(e);
      if (n === null) return;
      whites.setPointerCapture(e.pointerId);
      this.press(n, e);
    });
    whites.addEventListener('pointermove', (e) => {
      if (this.down === null) return;
      const n = this.noteAt(e);
      if (n !== null && n !== this.down) {
        store.noteOff(this.down);
        this.press(n, e);
      }
    });
    const up = () => {
      if (this.down !== null) store.noteOff(this.down);
      this.down = null;
    };
    whites.addEventListener('pointerup', up);
    whites.addEventListener('pointercancel', up);
    store.on('notes', () => this.light());
  }

  private noteAt(e: PointerEvent): number | null {
    const el = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
    const n = el?.closest('.pk') as HTMLElement | null;
    return n ? Number(n.dataset.note) : null;
  }

  private press(n: number, e: PointerEvent) {
    // Lower on the key plays louder, like hitting it harder.
    const key = this.keys.get(n)!;
    const r = key.getBoundingClientRect();
    const vel = 0.45 + 0.55 * Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    this.down = n;
    void store.noteOn(n, vel);
  }

  private light() {
    for (const [n, el] of this.keys) el.classList.toggle('held', store.held.has(n));
  }
}

/** Playing notes from the computer keyboard outside the tracker (synth and mixer views). */
export class Jam {
  private down = new Map<string, number>();

  keydown(e: KeyboardEvent): boolean {
    if (e.metaKey || e.ctrlKey || e.altKey) return false;
    const semi = KEY_TO_SEMI[e.code];
    if (semi === undefined) return false;
    if (e.repeat) return true;
    const note = store.octave * 12 + 12 + semi;
    this.down.set(e.code, note);
    void store.noteOn(note, 0.8);
    return true;
  }

  keyup(e: KeyboardEvent) {
    const note = this.down.get(e.code);
    if (note === undefined) return;
    this.down.delete(e.code);
    store.noteOff(note);
  }

  releaseAll() {
    for (const n of this.down.values()) store.noteOff(n);
    this.down.clear();
  }
}

/** Web MIDI input: any connected keyboard plays the selected instrument. */
export async function connectMidi(onNote: (note: number, vel: number) => void) {
  if (!('requestMIDIAccess' in navigator)) return;
  try {
    const access = await navigator.requestMIDIAccess();
    const bind = () => {
      for (const input of access.inputs.values()) {
        input.onmidimessage = (m) => {
          const d = m.data;
          if (!d || d.length < 3) return;
          const cmd = d[0] & 0xf0;
          if (cmd === 0x90 && d[2] > 0) onNote(d[1], d[2] / 127);
          else if (cmd === 0x80 || (cmd === 0x90 && d[2] === 0)) onNote(d[1], 0);
        };
      }
    };
    bind();
    access.onstatechange = bind;
  } catch {
    // No permission or no MIDI: the computer keyboard still works.
  }
}
