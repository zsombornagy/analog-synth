import type { ParamSpec } from '../../song/param-spec';
import type { OnChange } from './control';
import { knob } from './knob';
import { slider } from './slider';
import { switches } from './switches';

export { knob } from './knob';

const MAX_SWITCH_STEPS = 5;

/** The right control for a parameter: switches for named or short stepped ones, and otherwise a knob, or a slider if asked. */
export function control(spec: ParamSpec, value: number, onChange: OnChange, sliders = false): HTMLElement {
  const stepped = spec.curve === 'int' && (spec.options || spec.max - spec.min < MAX_SWITCH_STEPS);
  return stepped ? switches(spec, value, onChange) : (sliders ? slider : knob)(spec, value, onChange);
}
