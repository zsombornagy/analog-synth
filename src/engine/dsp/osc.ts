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
  /** If the width changes on every sample: how far it has come since the last one, and how far it goes until the next. */
  widthMoved = 0;
  widthMoves = 0;
  private tail = 0;

  constructor(phase = 0) {
    this.phase = phase;
  }

  /** The wave at the current phase, with its edges rounded off. */
  private shape(wave: number, dt: number, pw: number): number {
    const t = this.phase;
    const v = flat(wave, t, pw);
    if (wave === SAW) return v - blep(t, dt);
    if (wave === PULSE) return v + blep(t, dt) + this.widthEdge(t, dt, pw);
    return v;
  }

  /**
   * Rounds off the edge in the middle of a pulse. When the width moves as well, the edge comes sooner or later for it,
   * and if the width overtakes the wave, the pulse goes back up.
   */
  private widthEdge(t: number, dt: number, pw: number): number {
    const from = dt - this.widthMoved;
    const to = dt - this.widthMoves;
    const u = t - pw;
    const since = u < 0 ? u + 1 : u;
    let v = 0;
    if (from > 0) {
      if (since < from) v += (1 - since / from) ** 2;
    } else if (u < 0 && u > from && t >= dt) v -= (1 - u / from) ** 2;
    if (to > 0) {
      if (since > 1 - to) v -= (1 - (1 - since) / to) ** 2;
    } else if (u >= 0 && u < -to && t + dt < 1) v += (1 + u / to) ** 2;
    return v;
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
   * Hard sync: restarts this oscillator where the leading one did. Ask after process(), when the leading one wrapped on
   * its way to the next sample. The jump is rounded off on both sides: this returns what to add to this sample, and
   * keeps what to add to the next one for takeTail(). `level` is how loud the wave is heard, and `pulse` how loud pulse()
   * is with it.
   */
  sync(wave: number, dt: number, pw: number, leadFrac: number, level = 1, pulse = 0): number {
    const next = this.phase;
    const before = this.wrapped ? next + 1 - dt : next - dt;
    const d = Math.min(1, leadFrac);
    this.phase = d * dt;
    if (dt <= 0) return 0;
    // Where it stood at the restart, and whether it had started over by itself just before that.
    const reached = before + (1 - d) * dt;
    const own = reached >= 1;
    const stood = own ? reached - 1 : reached;
    let now = 0;
    let tail = 0;
    const add = (w: number, gain: number) => {
      const jump = flat(w, 0, pw) - flat(w, stood, pw);
      now += gain * (jump / 2) * d * d;
      // process() will take the restart for the end of a full wave, so take that rounding off again.
      tail -= gain * ((jump / 2) * (1 - d) * (1 - d) + startEdge(w, this.phase, dt));
      // Edges of its own on the way to the next sample: they are finished if they came first, and undone if not.
      if (own) tail += gain * startEdge(w, next, dt);
      else if (before > 1 - dt) now += gain * startEdge(w, 1 - before, dt);
      if (w === PULSE && before < pw && before + dt > pw) {
        if (reached >= pw) tail += gain * (1 - (before + dt - pw) / dt) ** 2;
        else now += gain * (1 - (pw - before) / dt) ** 2;
      }
    };
    add(wave, level);
    if (pulse) add(PULSE, pulse);
    this.tail = tail;
    return now;
  }

  /** What the last restart left for this sample. */
  takeTail(): number {
    const t = this.tail;
    this.tail = 0;
    return t;
  }
}

/** A wave without any rounding, at phase t. */
function flat(wave: number, t: number, pw: number): number {
  switch (wave) {
    case SAW:
      return 2 * t - 1;
    case PULSE:
      // AC-coupled like the real thing: no DC shift when the width changes.
      return (t < pw ? 1 : -1) - (2 * pw - 1);
    case TRI:
      return 4 * Math.abs(t - 0.5) - 1;
    default:
      return Math.sin(t * TAU);
  }
}

/** What is left, at phase t, of rounding off the edge at the start of a wave. */
function startEdge(wave: number, t: number, dt: number): number {
  if (t >= dt || wave > PULSE) return 0;
  const q = (1 - t / dt) ** 2;
  return wave === SAW ? q : -q;
}
