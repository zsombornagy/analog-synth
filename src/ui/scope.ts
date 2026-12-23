import { store } from '../state/store';
import { h } from './dom';

const SAMPLES = 1024;
const MAX_SHARPNESS = 2;

/** The small oscilloscope in the header. Clicking it opens the mixer, which has the big one. */
export function createScopeButton(): HTMLElement {
  return h('button', {
    class: 'scope-wrap',
    type: 'button',
    title: 'Open the mixer, with a bigger scope',
    attrs: { 'aria-label': 'Open the mixer' },
    on: { click: () => store.setView('mixer') },
  }, ...createScope(1.6));
}

export function createBigScope(): HTMLElement {
  return h('div', { class: 'big-scope' }, ...createScope(2.4));
}

/** An oscilloscope of the master output, and a voice count. Colours come from CSS, so themes can change them. */
function createScope(lineWidth: number): HTMLElement[] {
  const canvas = h('canvas', { class: 'scope' });
  const voices = h('span', { class: 'voices' });
  store.on('meters', (m) => (voices.textContent = `${m.voices} voices`));

  const g = canvas.getContext('2d')!;
  const data = new Float32Array(SAMPLES * 2);
  const css = getComputedStyle(document.documentElement);
  const fade = css.getPropertyValue('--scope-fade');
  const trace = css.getPropertyValue('--scope-trace');
  const glow = css.getPropertyValue('--scope-glow');
  const sharpness = Math.min(MAX_SHARPNESS, devicePixelRatio);
  new ResizeObserver(() => {
    canvas.width = canvas.clientWidth * sharpness;
    canvas.height = canvas.clientHeight * sharpness;
  }).observe(canvas);

  const stroke = (colour: string, width: number, alpha: number) => {
    g.globalAlpha = alpha;
    g.strokeStyle = colour;
    g.lineWidth = width * sharpness;
    g.stroke();
    g.globalAlpha = 1;
  };
  const draw = () => {
    requestAnimationFrame(draw);
    if (!canvas.clientWidth) return; // On another page, or hidden in a small window.
    const { width, height } = canvas;
    g.fillStyle = fade;
    g.fillRect(0, 0, width, height);
    const { analyser } = store.audio;
    if (!analyser) return;
    analyser.getFloatTimeDomainData(data);
    const start = risingEdge(data);
    g.beginPath();
    for (let x = 0; x < width; x++) {
      const v = data[start + Math.floor((x / width) * SAMPLES)];
      g.lineTo(x, height / 2 - v * height * 0.45);
    }
    g.lineJoin = 'round';
    stroke(glow, lineWidth * 4, 0.22);
    stroke(trace, lineWidth, 1);
  };
  draw();
  return [canvas, voices];
}

/** Where the wave first crosses zero going up. Starting there makes the trace stand still. */
function risingEdge(data: Float32Array): number {
  for (let i = 1; i < SAMPLES; i++) if (data[i - 1] < 0 && data[i] >= 0) return i;
  return 0;
}
