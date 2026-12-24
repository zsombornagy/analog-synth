import type { ParamSpec } from '../../song/param-spec';
import { h } from '../dom';
import { newGesture, type OnChange } from './control';

/** A row of buttons for a stepped parameter, like the switches on old panels. */
export function switches(spec: ParamSpec, value: number, onChange: OnChange): HTMLElement {
  const steps = Array.from({ length: spec.max - spec.min + 1 }, (_, i) => spec.min + i);
  const buttons = steps.map((step) => h('button', { class: 'sw-btn', type: 'button', on: { click: () => choose(step) } }, stepLabel(spec, step)));
  const light = (v: number) => buttons.forEach((b, i) => {
    b.classList.toggle('on', steps[i] === v);
    b.setAttribute('aria-pressed', String(steps[i] === v));
  });
  function choose(v: number) {
    light(v);
    onChange(v, newGesture());
  }
  light(value);
  return h('div', { class: 'switch', title: spec.help ? `${spec.label}: ${spec.help}` : spec.label },
    h('span', { class: 'k-label' }, spec.label),
    h('div', { class: 'sw-row', attrs: { role: 'group', 'aria-label': spec.label } }, ...buttons),
  );
}

function stepLabel(spec: ParamSpec, v: number) {
  if (spec.options) return spec.options[v - spec.min];
  const signed = spec.unit === 'oct' || spec.unit === 'st';
  return signed && v > 0 ? `+${v}` : String(v);
}
