const RATE = 8000;
/** Longer than nearly every song, so that it can be at the same place. It is one second, many times. */
const SECONDS = 600;
/** It is only moved when it is further off than this. */
const CLOSE = 1.5;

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
  const second = new Uint8Array(RATE).fill(128);
  return new Blob([head, ...Array<Uint8Array<ArrayBuffer>>(SECONDS).fill(second)], { type: 'audio/wav' });
}

/**
 * Plays silence next to the song, for the buttons of the lock screen, a car or headphones. Safari passes these on to the
 * page only if an audio element plays. With nothing but an AudioContext, it shows the buttons for the next and the last
 * song but ignores them, and its pause button cuts off the sound without telling the page.
 */
export class SilentTrack {
  private el: HTMLAudioElement | null = null;
  private place = 0;
  private isWanted = false;
  /** The phone has paused it, and not the app. */
  onStopped: () => void = () => {};

  get playing() {
    return !!this.el && !this.el.paused;
  }

  /** The first time, this has to be during a click or key press. */
  async play() {
    if (!this.el) {
      this.el = new Audio(URL.createObjectURL(silence()));
      this.el.loop = true;
      this.el.currentTime = this.place;
      // When it was only started afresh, it plays again by the time this comes.
      this.el.addEventListener('pause', () => this.isWanted && this.el?.paused && this.onStopped());
    }
    this.isWanted = true;
    // Without it, only the buttons are missing.
    if (this.el.paused) await this.el.play().catch(() => {});
  }

  pause() {
    this.isWanted = false;
    this.el?.pause();
  }

  /** Goes to where the song is, as some versions of Safari show the time of this one on the lock screen. */
  moveTo(seconds: number) {
    this.place = seconds % SECONDS;
    if (this.el && Math.abs(this.el.currentTime - this.place) > CLOSE) this.el.currentTime = this.place;
  }

  /** Starts afresh, as Safari gives the buttons to what began to play last. */
  comeFirst() {
    this.pause();
    return this.play();
  }
}
