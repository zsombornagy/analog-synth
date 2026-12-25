// Prints which colours of the themes are hard to tell apart, also with the three kinds of colour blindness.
// Usage: npm run check-colours
import { readdirSync, readFileSync } from 'node:fs';

type Triple = [number, number, number];
type Matrix = [Triple, Triple, Triple];
type Palette = Record<string, string>;

/** How linear light looks to each kind of eye (Machado, Oliveira and Fernandes, 2009, at full strength). */
const EYES: Record<string, Matrix> = {
  'all colours': [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'no red': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'no green': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'no blue': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

/** Colours that mean something and lie next to each other. */
const STATES = [['chosen', 'solid'], ['chosen', 'paper'], ['marker', 'list'], ['marker', 'bar'], ['fresh', 'on-solid'], ['yellow', 'key'], ['yellow', 'key-black'], ['yellow', 'solid'], ['red', 'green'], ['cell-sel', 'list']];

/** Below this, on a scale to 100, two colours are easily confused. */
const CLOSE = 8;

const times = (m: Matrix, [a, b, c]: Triple) => m.map((r) => r[0] * a + r[1] * b + r[2] * c) as Triple;

function linear(hex: string): Triple {
  const part = (i: number) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return [part(1), part(3), part(5)];
}

/** Oklab, where equal distances look about equally different. */
function lab(rgb: Triple): Triple {
  const cones = times([[0.4122, 0.5363, 0.0514], [0.2119, 0.6807, 0.1074], [0.0883, 0.2817, 0.63]], rgb).map(Math.cbrt) as Triple;
  return times([[0.2105, 0.7936, -0.0041], [1.978, -2.4286, 0.4506], [0.0259, 0.7828, -0.8087]], cones);
}

function difference(a: string, b: string, eye: Matrix) {
  const seen = (hex: string) => lab(times(eye, linear(hex)).map((v) => Math.min(1, Math.max(0, v))) as Triple);
  const [p, q] = [seen(a), seen(b)];
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** The light colours of a theme, and the dark ones if it has them. */
function palettes(id: string): Palette[] {
  const css = readFileSync(id === 'magazine' ? 'src/styles/tokens.css' : `src/styles/themes/${id}.css`, 'utf8');
  const selector = id === 'magazine' ? /:root[^{]*\{([^}]*)\}/g : new RegExp(`\\[data-theme='${id}'\\] \\{([^}]*)\\}`, 'g');
  const blocks = [...css.matchAll(selector)].map(([, block]) => Object.fromEntries([...block.matchAll(/--([\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value])));
  return blocks.filter((b) => b.paper).map((b, i, all) => (i ? { ...all[0], ...b } : b));
}

function colour(palette: Palette, name: string): string | null {
  const value = palette[name] ?? '';
  const other = value.match(/^var\(--([\w-]+)\)$/);
  if (other) return colour(palette, other[1]);
  const hex = value.replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');
  return /^#[0-9a-f]{6}$/i.test(hex) ? hex : null;
}

const others = readdirSync('src/styles/themes').map((file) => file.replace('.css', '')).filter((id) => id !== 'without-paper');
for (const id of ['magazine', ...others]) {
  palettes(id).forEach((palette, i) => {
    console.log(`\n${id}${i ? ', dark' : ''}`);
    const instruments = Array.from({ length: 8 }, (_, a) => Array.from({ length: a }, (_, b) => [`ic${b}`, `ic${a}`])).flat();
    for (const [eye, matrix] of Object.entries(EYES)) {
      const close = [...STATES, ...instruments].flatMap(([a, b]) => {
        const [x, y] = [colour(palette, a), colour(palette, b)];
        const far = x && y ? difference(x, y, matrix) : Infinity;
        return far < CLOSE ? [`${a} and ${b} (${far.toFixed(1)})`] : [];
      });
      console.log(`  ${eye.padEnd(12)}`, close.join(', ') || 'nothing close');
    }
  });
}
