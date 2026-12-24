import { formatValue, fromNorm, toNorm, type ParamSpec } from '../../song/params';
import { newGesture, type OnChange } from './control';

interface Handle {
  el: HTMLElement;
  /** The part a finger has to start on. The rest is left for scrolling the page. */
  grip: Element;
  valueEl: HTMLElement;
  /** Pixels to drag from one end to the other. */
  travel: number;
  /** Whether a finger can also drag sideways. */
  sideways: boolean;
  /** Shows a position, 0..1. */
  show: (norm: number) => void;
}

/**
 * Makes a knob or slider work: drag up/down (Shift for fine), scroll, arrow keys when focused, double-click to reset.
 */
export function adjustable(spec: ParamSpec, value: number, onChange: OnChange, { el, grip, valueEl, travel, sideways, show }: Handle) {
  let current = value;
  const fine = 0.2;

  function draw() {
    show(Math.min(1, Math.max(0, toNorm(spec, current))));
    valueEl.textContent = formatValue(spec, current);
    el.setAttribute('aria-valuetext', valueEl.textContent);
  }

  function commit(v: number, gesture: string) {
    let c = Math.min(spec.max, Math.max(spec.min, v));
    if (spec.curve === 'int') c = Math.round(c);
    if (c === current) return;
    current = c;
    draw();
    onChange(c, gesture);
  }

  el.addEventListener('pointerdown', (e) => {
    const touch = e.pointerType === 'touch';
    if (e.button !== 0 || (touch && !grip.contains(e.target as Node))) return;
    e.preventDefault();
    el.focus();
    el.setPointerCapture(e.pointerId);
    el.classList.add('active');
    const gesture = newGesture();
    let norm = toNorm(spec, current);
    const position = (at: PointerEvent) => (touch && sideways ? at.clientX : 0) - at.clientY;
    let last = position(e);
    const move = (ev: PointerEvent) => {
      const moved = position(ev) - last;
      last += moved;
      norm = Math.min(1, Math.max(0, norm + (moved / travel) * (ev.shiftKey ? fine : 1)));
      commit(fromNorm(spec, norm), gesture);
    };
    const up = () => {
      el.classList.remove('active');
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
  });

  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const step = spec.curve === 'int' ? Math.sign(-e.deltaY) / (spec.max - spec.min) : -e.deltaY * (e.shiftKey ? 0.0002 : 0.001);
      commit(fromNorm(spec, toNorm(spec, current) + step), `wheel-${spec.id}`);
    },
    { passive: false },
  );

  el.addEventListener('dblclick', () => commit(spec.def, newGesture()));

  el.addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    const step = spec.curve === 'int' ? 1 / (spec.max - spec.min) : e.shiftKey ? 0.005 : 0.025;
    commit(fromNorm(spec, toNorm(spec, current) + dir * step), `key-${spec.id}`);
  });

  draw();
}
