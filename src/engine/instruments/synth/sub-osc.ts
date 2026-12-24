import type { Osc } from '../../dsp/osc';

/** A square wave an octave below another oscillator: it flips whenever that one starts over, with both sides of the edge rounded off. */
export class SubOsc {
  private side = 1;
  /** What is left of rounding off the last edge. */
  private edge = 0;

  /** Ask after the leading oscillator has moved on. */
  next(lead: Osc): number {
    let v = this.side + this.edge;
    this.edge = 0;
    if (lead.wrapped) {
      const past = Math.min(1, lead.wrapFrac);
      v -= this.side * past * past;
      this.edge = this.side * (1 - past) * (1 - past);
      this.side = -this.side;
    }
    return v;
  }
}
