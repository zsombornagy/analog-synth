// What a control is: its range, how a knob travels through it, and how its value is written.

export type Curve = 'lin' | 'log' | 'int' | 'sq';

export interface ParamSpec {
  id: string;
  label: string;
  min: number;
  max: number;
  def: number;
  curve: Curve;
  /** Names for a stepped switch, index = value - min. */
  options?: string[];
  unit?: 'hz' | 's' | 'ct' | 'st' | '%' | 'oct' | 'bi';
  /** Short help shown as a tooltip. */
  help?: string;
}

/** Describes one control. */
export const param = (
  id: string,
  label: string,
  min: number,
  max: number,
  def: number,
  curve: Curve = 'lin',
  extra: Partial<ParamSpec> = {},
): ParamSpec => ({ id, label, min, max, def, curve, ...extra });

/** The nearest value the control can have. */
export function clampTo(s: ParamSpec, v: number): number {
  const c = Math.min(s.max, Math.max(s.min, v));
  return s.curve === 'int' ? Math.round(c) : c;
}

// Knob position (0..1) <-> value, following the spec's curve.
export function toNorm(s: ParamSpec, v: number): number {
  if (s.curve === 'log') return Math.log(v / s.min) / Math.log(s.max / s.min);
  if (s.curve === 'sq') return Math.sqrt((v - s.min) / (s.max - s.min));
  return (v - s.min) / (s.max - s.min);
}

export function fromNorm(s: ParamSpec, n: number): number {
  const t = Math.min(1, Math.max(0, n));
  if (s.curve === 'log') return s.min * Math.pow(s.max / s.min, t);
  if (s.curve === 'sq') return s.min + t * t * (s.max - s.min);
  const v = s.min + t * (s.max - s.min);
  return s.curve === 'int' ? Math.round(v) : v;
}

/** The knobs of the envelopes have only a letter. Their help starts with the whole word. */
export const labelOf = ({ label, help }: ParamSpec) => (label.length === 1 && help?.includes(':') ? help.slice(0, help.indexOf(':')) : label);

export function formatValue(s: ParamSpec, v: number): string {
  if (s.options) return s.options[Math.round(v) - s.min] ?? String(v);
  switch (s.unit) {
    case 'hz':
      return v >= 1000 ? `${(v / 1000).toFixed(v >= 10000 ? 1 : 2)} kHz` : `${v.toFixed(v < 10 ? 2 : 0)} Hz`;
    case 's':
      return v >= 1 ? `${v.toFixed(2)} s` : `${Math.round(v * 1000)} ms`;
    case 'ct':
      return `${v > 0 ? '+' : ''}${v.toFixed(1)} ct`;
    case 'st':
      return `${v > 0 ? '+' : ''}${v} st`;
    case 'oct':
      return `${v > 0 ? '+' : ''}${v} oct`;
    case '%':
      return `${Math.round(v * 100)}%`;
    case 'bi':
      return `${v > 0 ? '+' : ''}${Math.round(v * 100)}`;
    default:
      return s.curve === 'int' ? String(v) : `${Math.round(v * 100)}`;
  }
}
