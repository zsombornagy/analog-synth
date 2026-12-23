import type { Patch } from '../../song/params';
import { svg } from '../dom';

const WIDTH = 160;
const HEIGHT = 44;

/** A drawing of an ADSR envelope, with a draw() to call when its patch changes. */
export function envelopeGraph(ids: string[]) {
  const fill = svg('path', { class: 'env-fill' });
  const line = svg('path', { class: 'env-line' });
  const el = svg('svg', { class: 'env-graph', viewBox: `0 0 ${WIDTH} ${HEIGHT}`, preserveAspectRatio: 'none' }, fill, line);
  const draw = (patch: Patch) => {
    const [a, d, s, r] = ids.map((id) => patch[id]);
    const path = envelopePath(a, d, s, r);
    line.setAttribute('d', path);
    fill.setAttribute('d', `${path} Z`);
  };
  return { el, draw };
}

/** The curve as an SVG path. Times are on a soft log scale, so short and long stages both read. */
function envelopePath(attack: number, decay: number, sustain: number, release: number): string {
  const width = (seconds: number) => 8 + 30 * Math.log10(1 + seconds * 9);
  const attackEnd = width(attack);
  const decayEnd = attackEnd + width(decay);
  const releaseStart = decayEnd + 24;
  const end = releaseStart + width(release);
  const at = (x: number, level: number) => `${((x / end) * (WIDTH - 4) + 2).toFixed(2)} ${(HEIGHT - 3 - level * (HEIGHT - 7)).toFixed(2)}`;
  const between = (from: number, to: number, t: number) => from + (to - from) * t;
  return [
    `M ${at(0, 0)}`,
    `C ${at(attackEnd * 0.3, 0.6)}, ${at(attackEnd * 0.7, 0.95)}, ${at(attackEnd, 1)}`,
    `C ${at(between(attackEnd, decayEnd, 0.2), between(sustain, 1, 0.2))}, ${at(between(attackEnd, decayEnd, 0.5), sustain)}, ${at(decayEnd, sustain)}`,
    `L ${at(releaseStart, sustain)}`,
    `C ${at(between(releaseStart, end, 0.2), sustain * 0.2)}, ${at(between(releaseStart, end, 0.5), 0)}, ${at(end, 0)}`,
  ].join(' ');
}
