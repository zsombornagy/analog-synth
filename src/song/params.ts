// Every sound parameter is described once here. The engine reads patches as plain
// number records, and the panel builds its knobs and switches from these specs.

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

export type Patch = Record<string, number>;

export const MODELS = [
  { id: 'cinema', name: 'Cinema', after: 'Yamaha CS-80', mood: 'Organic, expressive, cinematic', color: '#e0462f' },
  { id: 'heirloom', name: 'Heirloom', after: 'Sequential Prophet-5', mood: 'Warm, nostalgic, slightly unstable', color: '#c8923a' },
  { id: 'colossus', name: 'Colossus', after: 'Oberheim OB-Xa', mood: 'Massive, lush, atmospheric', color: '#4f8fd6' },
  { id: 'reverie', name: 'Reverie', after: 'Roland Juno-60', mood: 'Dreamy, melancholic, soft', color: '#e8743b' },
  { id: 'horizon', name: 'Horizon', after: 'Roland Jupiter-8', mood: 'Rich, expansive, retro-futuristic', color: '#e9b949' },
  { id: 'bedrock', name: 'Bedrock', after: 'Moog Minimoog', mood: 'Deep, earthy, powerful', color: '#7fae6a' },
] as const;

export const WAVES = ['Saw', 'Pulse', 'Tri', 'Sine'];
export const FILTERS = ['Ladder 24', 'OTA 24', 'SVF 12', 'Twin 12'];
export const LFO_SHAPES = ['Tri', 'Sine', 'Square', 'Saw', 'S&H'];
export const VOICE_MODES = ['Poly', 'Unison', 'Mono'];
export const CHORUS_MODES = ['Off', 'I', 'II', 'I+II'];

/** Per-model filter type: what a model starts with when you switch to it. */
export const MODEL_FILTER = [3, 0, 2, 1, 1, 0];

const p = (
  id: string,
  label: string,
  min: number,
  max: number,
  def: number,
  curve: Curve = 'lin',
  extra: Partial<ParamSpec> = {},
): ParamSpec => ({ id, label, min, max, def, curve, ...extra });

export const SYNTH_PARAMS: ParamSpec[] = [
  p('model', 'Model', 0, 5, 1, 'int', { options: MODELS.map((m) => m.name) }),

  p('osc1Wave', 'Wave', 0, 3, 0, 'int', { options: WAVES }),
  p('osc1Oct', 'Octave', -2, 2, 0, 'int', { unit: 'oct' }),
  p('osc1PW', 'Width', 0.05, 0.95, 0.5, 'lin', { unit: '%' }),
  p('osc1Level', 'Level', 0, 1, 0.8),

  p('osc2Wave', 'Wave', 0, 3, 0, 'int', { options: WAVES }),
  p('osc2Oct', 'Octave', -2, 2, 0, 'int', { unit: 'oct' }),
  p('osc2Semi', 'Semi', -12, 12, 0, 'int', { unit: 'st' }),
  p('osc2Detune', 'Detune', -50, 50, 7, 'lin', { unit: 'ct' }),
  p('osc2PW', 'Width', 0.05, 0.95, 0.5, 'lin', { unit: '%' }),
  p('osc2Level', 'Level', 0, 1, 0.6),
  p('osc2Sync', 'Sync', 0, 1, 0, 'int', { options: ['Off', 'On'], help: 'Hard-sync oscillator 2 to oscillator 1' }),
  p('xmod', 'Cross mod', 0, 1, 0, 'lin', { help: 'Oscillator 2 frequency-modulates oscillator 1, for bells and clangs' }),

  p('subLevel', 'Sub', 0, 1, 0, 'lin', { help: 'Square wave one octave below oscillator 1' }),
  p('noiseLevel', 'Noise', 0, 1, 0),

  p('filterType', 'Filter', 0, 3, 0, 'int', { options: FILTERS }),
  p('cutoff', 'Cutoff', 30, 18000, 2400, 'log', { unit: 'hz' }),
  p('resonance', 'Reso', 0, 1, 0.2),
  p('filterEnv', 'Env amt', -1, 1, 0.35, 'lin', { unit: 'bi' }),
  p('keyTrack', 'Key track', 0, 1, 0.5),
  p('filterMode', 'LP–HP', 0, 1, 0, 'lin', { help: 'SVF 12 only: sweep from low-pass through band-pass to high-pass' }),
  p('hpf', 'HPF', 10, 2000, 20, 'log', { unit: 'hz', help: 'High-pass filter after the main filter' }),
  p('drive', 'Drive', 0, 1, 0.15),

  p('fA', 'A', 0.001, 10, 0.005, 'log', { unit: 's' }),
  p('fD', 'D', 0.005, 10, 0.6, 'log', { unit: 's' }),
  p('fS', 'S', 0, 1, 0.3),
  p('fR', 'R', 0.005, 12, 0.5, 'log', { unit: 's' }),

  p('aA', 'A', 0.001, 10, 0.004, 'log', { unit: 's' }),
  p('aD', 'D', 0.005, 10, 0.8, 'log', { unit: 's' }),
  p('aS', 'S', 0, 1, 0.8),
  p('aR', 'R', 0.005, 12, 0.6, 'log', { unit: 's' }),

  p('lfoRate', 'Rate', 0.03, 20, 4.5, 'log', { unit: 'hz' }),
  p('lfoShape', 'Shape', 0, 4, 0, 'int', { options: LFO_SHAPES }),
  p('lfoDelay', 'Delay', 0, 5, 0.4, 'sq', { unit: 's', help: 'Time for the LFO to fade in after each note' }),
  p('lfoPitch', 'Vibrato', 0, 1, 0.04, 'lin', { help: 'LFO to pitch (up to a whole tone)' }),
  p('lfoCutoff', 'Wah', 0, 1, 0, 'lin', { help: 'LFO to filter cutoff' }),
  p('lfoPW', 'PWM', 0, 1, 0, 'lin', { help: 'LFO to pulse width of both oscillators' }),
  p('lfoAmp', 'Tremolo', 0, 1, 0),

  p('voiceMode', 'Voices', 0, 2, 0, 'int', { options: VOICE_MODES }),
  p('unison', 'Stack', 1, 4, 1, 'int', { help: 'Voices stacked on every note' }),
  p('spread', 'Spread', 0, 1, 0.3, 'lin', { help: 'Detune and stereo width of stacked voices' }),
  p('glide', 'Glide', 0, 2, 0, 'sq', { unit: 's' }),
  p('vintage', 'Vintage', 0, 1, 0.35, 'lin', { help: 'How far each voice drifts in pitch, brightness and timing, like an old, warm instrument' }),
  p('velCutoff', 'Vel → cut', 0, 1, 0.3),
  p('velAmp', 'Vel → amp', 0, 1, 0.5),
  p('brilliance', 'Brilliance', -1, 1, 0, 'lin', { unit: 'bi', help: 'Tilts the whole sound darker or brighter' }),

  p('chorus', 'Chorus', 0, 3, 0, 'int', { options: CHORUS_MODES, help: 'Bucket-brigade stereo chorus' }),
  p('chorusMix', 'Mix', 0, 1, 0.5),
];

export const DRUM_NAMES = ['Kick', 'Rim', 'Snare', 'Clap', 'Hat', 'Tom L', 'Open hat', 'Tom M', 'Shaker', 'Tom H', 'Cowbell', 'Cymbal'];

export const DRUM_PARAMS: ParamSpec[] = [
  p('kickTune', 'Tune', 30, 90, 48, 'log', { unit: 'hz' }),
  p('kickDecay', 'Decay', 0.1, 1.5, 0.5, 'log', { unit: 's' }),
  p('kickPunch', 'Punch', 0, 1, 0.5),
  p('kickLevel', 'Level', 0, 1, 0.9),
  p('snareTune', 'Tune', 120, 320, 180, 'log', { unit: 'hz' }),
  p('snareSnappy', 'Snappy', 0, 1, 0.6),
  p('snareDecay', 'Decay', 0.05, 0.8, 0.22, 'log', { unit: 's' }),
  p('snareLevel', 'Level', 0, 1, 0.7),
  p('hatTone', 'Tone', 0, 1, 0.6),
  p('hatDecay', 'Decay', 0.02, 0.6, 0.06, 'log', { unit: 's' }),
  p('openDecay', 'Open', 0.1, 2, 0.45, 'log', { unit: 's' }),
  p('hatLevel', 'Level', 0, 1, 0.5),
  p('tomTune', 'Tune', 60, 260, 110, 'log', { unit: 'hz' }),
  p('tomDecay', 'Decay', 0.1, 1.2, 0.4, 'log', { unit: 's' }),
  p('percLevel', 'Perc', 0, 1, 0.6, 'lin', { help: 'Level of toms, clap, rim, cowbell, shaker and cymbal' }),
  p('drumDrive', 'Drive', 0, 1, 0.25),
  p('drumTone', 'Tone', 0, 1, 0.6, 'lin', { help: 'Darker or brighter, like an old tape of a drum machine' }),
  p('drumRoom', 'Room', 0, 1, 0.2, 'lin', { help: 'A short, small room around the kit' }),
];

export function specsFor(kind: InstrumentKind): ParamSpec[] {
  return kind === 'drums' ? DRUM_PARAMS : SYNTH_PARAMS;
}

export type InstrumentKind = 'synth' | 'drums';

export function defaultPatch(kind: InstrumentKind): Patch {
  const out: Patch = {};
  for (const s of specsFor(kind)) out[s.id] = s.def;
  return out;
}

/** Fills in missing values and clamps the rest, so old or hand-written patches load safely. */
export function normalisePatch(kind: InstrumentKind, patch: Partial<Patch> | undefined): Patch {
  const out = defaultPatch(kind);
  if (!patch) return out;
  for (const s of specsFor(kind)) {
    const v = patch[s.id];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    let c = Math.min(s.max, Math.max(s.min, v));
    if (s.curve === 'int') c = Math.round(c);
    out[s.id] = c;
  }
  return out;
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
