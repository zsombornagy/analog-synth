/** A tiny stereo room: a few short combs and an all-pass per side. */
export class Room {
  private combs: { buf: Float32Array; i: number; lp: number }[] = [];
  private ap: { buf: Float32Array; i: number }[] = [];
  constructor(sr: number) {
    const ms = [23.1, 27.7, 31.3, 36.9, 25.3, 29.9, 33.7, 38.3];
    for (const m of ms) this.combs.push({ buf: new Float32Array(Math.round((m * sr) / 1000)), i: 0, lp: 0 });
    for (const m of [5.1, 6.7]) this.ap.push({ buf: new Float32Array(Math.round((m * sr) / 1000)), i: 0 });
  }
  /** Forgets what it has heard. */
  clear() {
    for (const c of this.combs) {
      c.buf.fill(0);
      c.lp = 0;
    }
    for (const a of this.ap) a.buf.fill(0);
  }
  process(L: Float32Array, R: Float32Array, off: number, n: number, amount: number) {
    if (amount <= 0.001) return;
    const fb = 0.72;
    for (let s = off; s < off + n; s++) {
      const x = (L[s] + R[s]) * 0.15;
      let outL = 0;
      let outR = 0;
      for (let c = 0; c < 8; c++) {
        const cb = this.combs[c];
        const y = cb.buf[cb.i];
        cb.lp = y * 0.55 + cb.lp * 0.45;
        cb.buf[cb.i] = x + cb.lp * fb;
        cb.i = cb.i + 1 === cb.buf.length ? 0 : cb.i + 1;
        if (c < 4) outL += y;
        else outR += y;
      }
      for (let a = 0; a < 2; a++) {
        const ap = this.ap[a];
        const inp = a === 0 ? outL : outR;
        const d = ap.buf[ap.i];
        const y = d - inp * 0.5;
        ap.buf[ap.i] = inp + y * 0.5;
        ap.i = ap.i + 1 === ap.buf.length ? 0 : ap.i + 1;
        if (a === 0) outL = y;
        else outR = y;
      }
      L[s] += outL * amount * 0.5;
      R[s] += outR * amount * 0.5;
    }
  }
}
