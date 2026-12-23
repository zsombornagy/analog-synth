const LOWEST_HZ = 25;
const SILENCE_DB = -90;

/** The frequency of the highest peak in a spectrum in decibels, or null if it is silent. */
export function loudestTone(spectrum: Float32Array, hzPerBin: number): number | null {
  let top = Math.max(1, Math.ceil(LOWEST_HZ / hzPerBin));
  for (let i = top; i < spectrum.length - 1; i++) if (spectrum[i] > spectrum[top]) top = i;
  if (!(spectrum[top] > SILENCE_DB)) return null;
  // The peak lies between bins. A parabola through the three around it finds where.
  const [left, middle, right] = spectrum.subarray(top - 1, top + 2);
  const bend = left - 2 * middle + right;
  const shift = bend < 0 ? (left - right) / (2 * bend) : 0;
  return (top + shift) * hzPerBin;
}
