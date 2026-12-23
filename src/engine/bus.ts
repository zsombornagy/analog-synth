/** A stereo pair of buffers that grows to the block size it is asked for. */
export class StereoBus {
  L = new Float32Array(128);
  R = new Float32Array(128);

  /** Makes room for n samples and silences them. */
  clear(n: number) {
    if (this.L.length < n) {
      this.L = new Float32Array(n);
      this.R = new Float32Array(n);
      return;
    }
    this.L.fill(0, 0, n);
    this.R.fill(0, 0, n);
  }

  /** Adds this bus into l and r. */
  addTo(l: Float32Array, r: Float32Array, n: number, gain = 1) {
    for (let i = 0; i < n; i++) {
      l[i] += this.L[i] * gain;
      r[i] += this.R[i] * gain;
    }
  }
}
