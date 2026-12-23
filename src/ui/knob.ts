import { formatValue, fromNorm, toNorm, type ParamSpec } from '../song/params';
import { h } from './dom';

// Knobs: drag up/down (Shift for fine), scroll, arrow keys when focused, double-click
// to reset. Stepped parameters become rows of buttons, like the switches on old panels.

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

export interface Control {
  el: HTMLElement;
  set(value: number): void;
}

let gestureCounter = 0;

export function knob(
  spec: ParamSpec,
  value: number,
  onChange: (v: number, gesture: string) => void,
  opts: { size?: 'sm' | 'md' | 'lg'; label?: string } = {},
): Control {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', '0 0 40 40');
  const track = document.createElementNS(svgNS, 'path');
  track.setAttribute('class', 'k-track');
  track.setAttribute('d', arcPath(17, START, START + SWEEP));
  const arc = document.createElementNS(svgNS, 'path');
  arc.setAttribute('class', 'k-arc');
  const cap = document.createElementNS(svgNS, 'circle');
  cap.setAttribute('class', 'k-cap');
  cap.setAttribute('cx', '20');
  cap.setAttribute('cy', '20');
  cap.setAttribute('r', '12.5');
  const pointer = document.createElementNS(svgNS, 'line');
  pointer.setAttribute('class', 'k-ptr');
  pointer.setAttribute('x1', '20');
  pointer.setAttribute('y1', '10');
  pointer.setAttribute('x2', '20');
  pointer.setAttribute('y2', '15.5');
  svg.append(track, arc, cap, pointer);

  const label = opts.label ?? spec.label;
  const valueEl = h('span', { class: 'k-value' });
  const labelEl = h('span', { class: 'k-label' }, label);
  const el = h(
    'div',
    {
      class: `knob knob-${opts.size ?? 'md'}`,
      tabIndex: 0,
      title: spec.help ? `${label}: ${spec.help}` : label,
      attrs: { role: 'slider', 'aria-label': label },
    },
    svg,
    labelEl,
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
    if (e.button !== 0) return;
    e.preventDefault();
    el.focus();
    el.setPointerCapture(e.pointerId);
    el.classList.add('active');
    const gesture = `knob${++gestureCounter}`;
    let norm = toNorm(spec, current);
    let lastY = e.clientY;
    const move = (ev: PointerEvent) => {
      const dy = lastY - ev.clientY;
      lastY = ev.clientY;
      norm = Math.min(1, Math.max(0, norm + dy * (ev.shiftKey ? 0.0012 : 0.006)));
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

  el.addEventListener('dblclick', () => commit(spec.def, `reset${++gestureCounter}`));

  el.addEventListener('keydown', (e) => {
    const dir = e.key === 'ArrowUp' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowDown' || e.key === 'ArrowLeft' ? -1 : 0;
    if (!dir) return;
    e.preventDefault();
    e.stopPropagation();
    const step = spec.curve === 'int' ? 1 / (spec.max - spec.min) : e.shiftKey ? 0.005 : 0.025;
    commit(fromNorm(spec, toNorm(spec, current) + dir * step), `key-${spec.id}`);
  });

  draw();
  return {
    el,
    set(v: number) {
      current = v;
      draw();
    },
  };
}

/** A row of buttons for a stepped parameter. */
export function switches(spec: ParamSpec, value: number, onChange: (v: number, gesture: string) => void, label = spec.label): Control {
  const options = spec.options ?? Array.from({ length: spec.max - spec.min + 1 }, (_, i) => String(spec.min + i));
  const buttons = options.map((name, i) =>
    h(
      'button',
      {
        class: 'sw-btn',
        type: 'button',
        on: { click: () => set(spec.min + i, true) },
      },
      formatSwitch(spec, spec.min + i, name),
    ),
  );
  const el = h('div', { class: 'switch', title: spec.help ? `${label}: ${spec.help}` : label }, h('span', { class: 'k-label' }, label), h('div', { class: 'sw-row' }, ...buttons));
  let current = value;
  function set(v: number, user: boolean) {
    current = v;
    buttons.forEach((b, i) => b.classList.toggle('on', spec.min + i === current));
    if (user) onChange(v, `switch${++gestureCounter}`);
  }
  set(value, false);
  return { el, set: (v) => set(v, false) };
}

function formatSwitch(spec: ParamSpec, v: number, name: string) {
  if (spec.options) return name;
  if (spec.unit === 'oct' || spec.unit === 'st') return v > 0 ? `+${v}` : String(v);
  return name;
}

/** Builds the right control for a spec: switches for short stepped lists, knobs otherwise. */
export function control(spec: ParamSpec, value: number, onChange: (v: number, gesture: string) => void, size?: 'sm' | 'md' | 'lg'): Control {
  const steps = spec.max - spec.min + 1;
  if (spec.curve === 'int' && (spec.options || steps <= 5)) return switches(spec, value, onChange);
  return knob(spec, value, onChange, { size });
}
