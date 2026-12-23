import { formatValue, fromNorm, toNorm, type ParamSpec } from '../../song/params';
import { h, svg } from '../dom';
import { newGesture, type OnChange } from './control';

// Knobs: drag up/down (Shift for fine), scroll, arrow keys when focused, double-click
// to reset. A finger can also drag sideways, and has to start on the dial: the label
// is left for scrolling the page.

const START = -135;
const SWEEP = 270;

function arcPath(r: number, a0: number, a1: number) {
  const rad = (a: number) => ((a - 90) * Math.PI) / 180;
  const x0 = 20 + r * Math.cos(rad(a0));
  const y0 = 20 + r * Math.sin(rad(a0));
  const x1 = 20 + r * Math.cos(rad(a1));
  const y1 = 20 + r * Math.sin(rad(a1));
  const large = a1 - a0 > 180 ? 1 : 0;
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${large} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

export function knob(spec: ParamSpec, value: number, onChange: OnChange, size: 'sm' | 'md' = 'md'): HTMLElement {
  const { label } = spec;
  const arc = svg('path', { class: 'k-arc' });
  const pointer = svg('line', { class: 'k-ptr', x1: 20, y1: 10, x2: 20, y2: 15.5 });
  const dial = svg('svg', { viewBox: '0 0 40 40' },
    svg('path', { class: 'k-track', d: arcPath(17, START, START + SWEEP) }),
    arc,
    svg('circle', { class: 'k-cap', cx: 20, cy: 20, r: 12.5 }),
    pointer,
  );
  const valueEl = h('span', { class: 'k-value' });
  const el = h(
    'div',
    {
      class: `knob knob-${size}`,
      tabIndex: 0,
      title: spec.help ? `${label}: ${spec.help}` : label,
      attrs: { role: 'slider', 'aria-label': label },
    },
    dial,
    h('span', { class: 'k-label' }, label),
    valueEl,
  );

  let current = value;
  const bipolar = spec.min < 0 && spec.max > 0;

  function draw() {
    const n = Math.min(1, Math.max(0, toNorm(spec, current)));
    const angle = START + n * SWEEP;
    pointer.setAttribute('transform', `rotate(${angle} 20 20)`);
    const zero = bipolar ? START + toNorm(spec, 0) * SWEEP : START;
    const a0 = Math.min(zero, angle);
    const a1 = Math.max(zero, angle);
    arc.setAttribute('d', a1 - a0 < 0.5 ? '' : arcPath(17, a0, a1));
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
    if (e.button !== 0 || (touch && !dial.contains(e.target as Node))) return;
    e.preventDefault();
    el.focus();
    el.setPointerCapture(e.pointerId);
    el.classList.add('active');
    const gesture = newGesture();
    let norm = toNorm(spec, current);
    const position = (at: PointerEvent) => (touch ? at.clientX : 0) - at.clientY;
    let last = position(e);
    const move = (ev: PointerEvent) => {
      const moved = position(ev) - last;
      last += moved;
      norm = Math.min(1, Math.max(0, norm + moved * (ev.shiftKey ? 0.0012 : 0.006)));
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
  return el;
}
