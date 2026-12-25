const RATE = 8000;
/** Browsers show no buttons for a sound shorter than five seconds. */
const SECONDS = 10;

/** A WAV file with nothing to hear. */
function silence(): Blob {
  const size = RATE * SECONDS;
  const head = new DataView(new ArrayBuffer(44));
  const word = (at: number, text: string) => [...text].forEach((c, i) => head.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF');
  head.setUint32(4, 36 + size, true);
  word(8, 'WAVEfmt ');
  head.setUint32(16, 16, true);
  head.setUint16(20, 1, true); // Plain samples,
  head.setUint16(22, 1, true); // one channel,
  head.setUint32(24, RATE, true);
  head.setUint32(28, RATE, true);
  head.setUint16(32, 1, true);
  head.setUint16(34, 8, true); // and 8 bits, where the middle is 128.
  word(36, 'data');
  head.setUint32(40, size, true);
  return new Blob([head, new Uint8Array(size).fill(128)], { type: 'audio/wav' });
}

/**
 * Plays silence next to the song, for the buttons of the lock screen, a car or headphones. Safari passes these on to the
 * page only if an audio element plays. With nothing but an AudioContext, it shows the buttons for the next and the last
 * song but ignores them, and its pause button cuts off the sound without telling the page.
 */
export class SilentTrack {
  private el: HTMLAudioElement | null = null;

  get playing() {
    return !!this.el && !this.el.paused;
  }

  /** The first time, this has to be during a click or key press. */
  play() {
    if (!this.el) {
      this.el = new Audio(URL.createObjectURL(silence()));
      this.el.loop = true;
    }
    // Without it, only the buttons are missing.
    if (this.el.paused) void this.el.play().catch(() => {});
  }

  pause() {
    this.el?.pause();
  }

  /** Safari gives the buttons to what began to play last. */
  comeFirst() {
    if (!this.playing) return;
    this.pause();
    this.play();
  }
}
