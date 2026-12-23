import type { ParamSpec } from '../../song/params';
import type { OnChange } from './control';
import { knob } from './knob';
import { switches } from './switches';

export { knob } from './knob';

const MAX_SWITCH_STEPS = 5;

/** The right control for a parameter: switches for named or short stepped ones, a knob otherwise. */
export function control(spec: ParamSpec, value: number, onChange: OnChange): HTMLElement {
  const stepped = spec.curve === 'int' && (spec.options || spec.max - spec.min < MAX_SWITCH_STEPS);
  return stepped ? switches(spec, value, onChange) : knob(spec, value, onChange);
}
