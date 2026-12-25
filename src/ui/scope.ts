import { loudestTone } from '../audio/loudest-tone';
import { noteName } from '../song/notes';
import { store } from '../state/store';
import { h } from './dom';
import { onColours } from './themes';

/** The width of the screen, and how many squares it has. The grid itself is in mixer.css. */
const SECONDS = 0.02;
const SQUARES = 10;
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
  return h('div', { class: 'big-scope' }, ...createScope(2.4, measure), ...scale(), ...corners);
}

/** Only the line, for the screen for listening. */
export function createPlainScope(): HTMLElement {
  const [canvas] = createScope(3);
  return h('div', { class: 'listen-scope', attrs: { 'aria-hidden': 'true' } }, canvas);
}

/** Numbers along the grid: milliseconds from left to right, and the level of the upper line. */
function scale(): HTMLElement[] {
  const mark = (text: string, side: 'left' | 'top', percent: number) => h('span', { class: `mark ${side}`, style: `${side}: ${percent}%` }, text);
  const step = (SECONDS * 1000) / SQUARES;
  const times = Array.from({ length: SQUARES - 1 }, (_, i) => mark(`${(i + 1) * step}${i ? '' : ' ms'}`, 'left', ((i + 1) * 100) / SQUARES));
  // Half of full height. The line below the middle is the same level, so one label is enough.
  return [...times, mark('−6 dB', 'top', 25)];
}

/** The numbers in the corners of the big scope, all measured from the sound that goes to the speakers. */
function createReadouts() {
  const level = h('span', { class: 'readout right', title: 'The highest peak, below the loudest a file can hold' });
  const tone = h('span', { class: 'readout left', title: 'The loudest single tone in the mix, and the note nearest to it' });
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
    tone.textContent = hz ? `loudest ${hz.toFixed(hz < 1000 ? 1 : 0)} Hz · ${noteName(Math.round(69 + 12 * Math.log2(hz / 440)))}` : '';
    peak = 0;
  };
  return { corners: [level, tone], measure };
}

/** An oscilloscope of the master output, and a voice count. Colours come from CSS, so themes can change them. */
function createScope(lineWidth: number, onWave: (wave: Float32Array, analyser: AnalyserNode) => void = () => {}): HTMLElement[] {
  const canvas = h('canvas', { class: 'scope' });
  const voices = h('span', { class: 'voices' });
  store.on('meters', (m) => (voices.textContent = `${m.voices} voices`));

  const g = canvas.getContext('2d')!;
  let data = new Float32Array(0);
  let colours: { fade: string; trace: string; glow: string } | null = null;
  const sharpness = Math.min(MAX_SHARPNESS, devicePixelRatio);
  new ResizeObserver(() => {
    canvas.width = canvas.clientWidth * sharpness;
    canvas.height = canvas.clientHeight * sharpness;
  }).observe(canvas);

  onColours(() => (colours = null));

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
    colours ??= readColours();
    if (!colours) return;
    const { width, height } = canvas;
    g.fillStyle = colours.fade;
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
    stroke(colours.glow, lineWidth * 4, 0.22);
    stroke(colours.trace, lineWidth, 1);
  };
  draw();
  return [canvas, voices];
}

/** Null until the stylesheet is there: Safari can run the app before it arrives. */
function readColours() {
  const css = getComputedStyle(document.documentElement);
  const [fade, trace, glow] = ['--scope-fade', '--scope-trace', '--scope-glow'].map((name) => css.getPropertyValue(name));
  return fade && trace && glow ? { fade, trace, glow } : null;
}

/** Where the wave first crosses zero going up. Starting there makes the trace stand still. */
function risingEdge(data: Float32Array, within: number): number {
  for (let i = 1; i < within; i++) if (data[i - 1] < 0 && data[i] >= 0) return i;
  return 0;
}
