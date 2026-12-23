import { store } from '../state/store';
import { h } from './dom';

const SAMPLES = 1024;

/** An oscilloscope of the master output. Colours come from CSS, so themes can change them. */
export function createScope(): HTMLElement {
  const canvas = h('canvas', { class: 'scope', width: 360, height: 64 });
  const voices = h('span', { class: 'voices' });
  store.on('meters', (m) => (voices.textContent = `${m.voices} voices`));

  const g = canvas.getContext('2d')!;
  const data = new Float32Array(SAMPLES * 2);
  const { width, height } = canvas;
  const css = getComputedStyle(document.documentElement);
  const fade = css.getPropertyValue('--scope-fade');
  const trace = css.getPropertyValue('--scope-trace');
  const glow = css.getPropertyValue('--scope-glow');

  const draw = () => {
    requestAnimationFrame(draw);
    if (!canvas.clientWidth) return; // Hidden in a small window.
    g.shadowBlur = 0;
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
    g.strokeStyle = trace;
    g.lineWidth = 1.6;
    g.shadowColor = glow;
    g.shadowBlur = 8;
    g.stroke();
  };
  draw();
  return h('div', { class: 'scope-wrap' }, canvas, voices);
}

/** Where the wave first crosses zero going up. Starting there makes the trace stand still. */
function risingEdge(data: Float32Array): number {
  for (let i = 1; i < SAMPLES; i++) if (data[i - 1] < 0 && data[i] >= 0) return i;
  return 0;
}
