// Band-limited oscillators using PolyBLEP: a naive waveform with its sharp edges
// rounded off over one sample, which removes most of the aliasing for very little work.

export const SAW = 0;
export const PULSE = 1;
export const TRI = 2;
export const SINE = 3;

/** PolyBLEP residual for a discontinuity at phase 0, for phase t and increment dt. */
export function blep(t: number, dt: number): number {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

const TAU = Math.PI * 2;

export class Osc {
  phase = 0;
  /** Set after process(): did the phase wrap this sample, and how far past the wrap (in samples). */
  wrapped = false;
  wrapFrac = 0;

  constructor(phase = 0) {
    this.phase = phase;
  }

  /** Raw waveform value at the current phase, before advancing. */
  private shape(wave: number, dt: number, pw: number): number {
    const t = this.phase;
    switch (wave) {
      case SAW:
        return 2 * t - 1 - blep(t, dt);
      case PULSE: {
        let v = t < pw ? 1 : -1;
        v += blep(t, dt);
        let t2 = t - pw;
        if (t2 < 0) t2 += 1;
        v -= blep(t2, dt);
        // AC-coupled like the real thing: no DC shift when the width changes.
        return v - (2 * pw - 1);
      }
      case TRI:
        return 4 * Math.abs(t - 0.5) - 1;
      default:
        return Math.sin(t * TAU);
    }
  }

  /** A pulse wave from this same oscillator, in step with whatever it plays. Ask before process(), which moves on. */
  pulse(dt: number, pw: number): number {
    return this.shape(PULSE, dt, pw);
  }

  process(wave: number, dt: number, pw: number): number {
    const v = this.shape(wave, dt, pw);
    this.phase += dt;
    this.wrapped = false;
    if (this.phase >= 1) {
      this.phase -= 1;
      this.wrapped = true;
      this.wrapFrac = dt > 0 ? this.phase / dt : 0;
    }
    return v;
  }

  /**
   * Hard sync: restart this oscillator at the point where the master wrapped,
   * and smooth the jump with a one-sided BLEP. Returns a correction for this sample.
   * `pulse` is how much of pulse() is heard with the wave, as that jumps too.
   */
  sync(wave: number, dt: number, pw: number, masterFrac: number, level = 1, pulse = 0): number {
    const heard = () => level * this.shape(wave, dt, pw) + (pulse ? pulse * this.shape(PULSE, dt, pw) : 0);
    const before = heard();
    this.phase = masterFrac * dt;
    const h = heard() - before;
    const d = Math.min(1, masterFrac);
    return -(h / 2) * (1 - d) * (1 - d);
  }
}
