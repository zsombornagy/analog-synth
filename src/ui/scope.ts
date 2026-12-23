import { loudestTone } from '../audio/loudest-tone';
import { noteName } from '../song/notes';
import { store } from '../state/store';
import { h } from './dom';

/** The width of the screen: ten squares of 2 ms. */
const SECONDS = 0.02;
const READOUT_MS = 200;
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
  const { corners, measure } = createReadouts();
  return h('div', { class: 'big-scope' }, ...createScope(2.4, measure), ...corners);
}

/** The numbers in the corners of the big scope, all measured from the sound that goes to the speakers. */
function createReadouts() {
  const time = h('span', { class: 'readout top left' }, `${(SECONDS * 1000) / 10} ms per square`);
  const level = h('span', { class: 'readout top right', title: 'The highest peak, below the loudest a file can hold' });
  const tone = h('span', { class: 'readout bottom left', title: 'The loudest single tone in the mix, and the note nearest to it' });
  let peak = 0;
  let shownAt = -Infinity;
  let spectrum = new Float32Array(0);

  const measure = (wave: Float32Array, analyser: AnalyserNode) => {
    for (const v of wave) peak = Math.max(peak, Math.abs(v));
    const now = performance.now();
    if (now - shownAt < READOUT_MS) return;
    shownAt = now;
    if (spectrum.length !== analyser.frequencyBinCount) spectrum = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(spectrum);
    const hz = loudestTone(spectrum, analyser.context.sampleRate / analyser.fftSize);
    level.textContent = peak > 0.0001 ? `peak ${(20 * Math.log10(peak)).toFixed(1).replace('-', '−')} dB` : 'silence';
    tone.textContent = hz ? `loudest tone ${hz.toFixed(hz < 1000 ? 1 : 0)} Hz · ${noteName(Math.round(69 + 12 * Math.log2(hz / 440)))}` : '';
    peak = 0;
  };
  return { corners: [time, level, tone], measure };
}

/** An oscilloscope of the master output, and a voice count. Colours come from CSS, so themes can change them. */
function createScope(lineWidth: number, onWave: (wave: Float32Array, analyser: AnalyserNode) => void = () => {}): HTMLElement[] {
  const canvas = h('canvas', { class: 'scope' });
  const voices = h('span', { class: 'voices' });
  store.on('meters', (m) => (voices.textContent = `${m.voices} voices`));

  const g = canvas.getContext('2d')!;
  let data = new Float32Array(0);
  const css = getComputedStyle(document.documentElement);
  const fade = css.getPropertyValue('--scope-fade');
  const trace = css.getPropertyValue('--scope-trace');
  const glow = css.getPropertyValue('--scope-glow');
  const sharpness = Math.min(MAX_SHARPNESS, devicePixelRatio);
  const resize = () => {
    canvas.width = canvas.clientWidth * sharpness;
    canvas.height = canvas.clientHeight * sharpness;
  };
  new ResizeObserver(resize).observe(canvas);
  // A phone short of memory drops the canvas of a page in the background. Setting its size makes a new one.
  canvas.addEventListener('contextrestored', resize);
  document.addEventListener('visibilitychange', () => !document.hidden && resize());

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
    if (data.length !== analyser.fftSize) data = new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(data);
    // Two screens of the newest sound: the trace starts somewhere in the first.
    const samples = Math.round(analyser.context.sampleRate * SECONDS);
    const wave = data.subarray(-samples * 2);
    onWave(wave, analyser);
    const start = risingEdge(wave, samples);
    g.beginPath();
    for (let x = 0; x < width; x++) {
      const v = wave[start + Math.floor((x / width) * samples)];
      g.lineTo(x, (height / 2) * (1 - v));
    }
    g.lineJoin = 'round';
    stroke(glow, lineWidth * 4, 0.22);
    stroke(trace, lineWidth, 1);
  };
  draw();
  return [canvas, voices];
}

/** Where the wave first crosses zero going up. Starting there makes the trace stand still. */
function risingEdge(data: Float32Array, within: number): number {
  for (let i = 1; i < within; i++) if (data[i - 1] < 0 && data[i] >= 0) return i;
  return 0;
}
