import type { ParamSpec } from '../../song/param-spec';
import { h } from '../dom';
import { adjustable } from './adjustable';
import type { OnChange } from './control';

/** Height of the slot in CSS, less the cap. */
const TRAVEL = 66;

/** A slider that goes up and down, with its scale beside it. */
export function slider(spec: ParamSpec, value: number, onChange: OnChange): HTMLElement {
  const cap = h('span', { class: 'sl-cap' });
  const slot = h('span', { class: 'sl-slot' }, cap);
  const valueEl = h('span', { class: 'k-value' });
  const el = h('div', {
    class: 'knob slider',
    tabIndex: 0,
    title: spec.help ? `${spec.label}: ${spec.help}` : spec.label,
    attrs: { role: 'slider', 'aria-label': spec.label, 'aria-orientation': 'vertical' },
  }, slot, h('span', { class: 'k-label' }, spec.label), valueEl);
  const show = (norm: number) => {
    cap.style.bottom = `${norm * TRAVEL}px`;
  };
  adjustable(spec, value, onChange, { el, grip: slot, valueEl, travel: TRAVEL, sideways: false, show });
  return el;
}
