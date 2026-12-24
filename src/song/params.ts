import { DRUM_SOUNDS } from './drum-sounds';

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

/** The six voices. The instruments that inspired them are credited in the README, not in the app. */
export const MODELS = [
  { id: 'cinema', name: 'Cinema', goodFor: 'Brass and leads', mood: 'Organic, expressive, cinematic', color: '#e0462f' },
  { id: 'heirloom', name: 'Heirloom', goodFor: 'Keys and plucks', mood: 'Warm, nostalgic, slightly unstable', color: '#c8923a' },
  { id: 'colossus', name: 'Colossus', goodFor: 'Big pads', mood: 'Massive, lush, atmospheric', color: '#4f8fd6' },
  { id: 'reverie', name: 'Reverie', goodFor: 'Soft keys', mood: 'Dreamy, melancholic, soft', color: '#e8743b' },
  { id: 'horizon', name: 'Horizon', goodFor: 'Arps and strings', mood: 'Rich, expansive, retro-futuristic', color: '#e9b949' },
  { id: 'bedrock', name: 'Bedrock', goodFor: 'Deep bass', mood: 'Deep, earthy, powerful', color: '#7fae6a' },
] as const;

export const WAVES = ['Saw', 'Pulse', 'Tri', 'Sine'];
export const FILTERS = ['Ladder 24', 'OTA 24', 'SVF 12', 'Twin 12', 'Round 24', 'SVF 24'];
export const LFO_SHAPES = ['Tri', 'Sine', 'Square', 'Saw', 'S&H'];
export const VOICE_MODES = ['Poly', 'Unison', 'Mono'];
export const CHORUS_MODES = ['Off', 'I', 'II', 'I+II'];

/** What makes a plain sound on each synth, in the order of MODELS. Presets and Init start from it. */
export const MODEL_START: Patch[] = [
  { filterType: 3, layers: 1 },
  { filterType: 4 },
  { filterType: 5, slope: 1 },
  { filterType: 1, osc2Level: 0, chorus: 1 },
  { filterType: 1 },
  { filterType: 0, voiceMode: 2, osc3Level: 0.6 },
];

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

export const SYNTH_PARAMS: ParamSpec[] = [
  param('model', 'Model', 0, 5, 1, 'int', { options: MODELS.map((m) => m.name) }),

  param('osc1Wave', 'Wave', 0, 3, 0, 'int', { options: WAVES, help: 'The shape of the tone: saw is bright, pulse hollow, tri soft, sine pure' }),
  param('osc1Oct', 'Octave', -2, 2, 0, 'int', { unit: 'oct', help: 'Moves oscillator 1 by whole octaves' }),
  param('osc1PW', 'Width', 0.05, 0.95, 0.5, 'lin', { unit: '%', help: 'Shape of the pulse wave, from hollow in the middle to thin at the ends' }),
  param('osc1Level', 'Level', 0, 1, 0.8, 'lin', { help: 'How much of oscillator 1 is in the sound' }),
  param('osc1Pulse', 'Pulse', 0, 1, 0, 'lin', { help: 'Adds a pulse wave from the same oscillator, so that both always move as one' }),

  param('osc2Wave', 'Wave', 0, 3, 0, 'int', { options: WAVES, help: 'The shape of the tone: saw is bright, pulse hollow, tri soft, sine pure' }),
  param('osc2Oct', 'Octave', -2, 2, 0, 'int', { unit: 'oct', help: 'Moves oscillator 2 by whole octaves' }),
  param('osc2Semi', 'Semi', -12, 12, 0, 'int', { unit: 'st', help: 'Moves oscillator 2 up or down in semitones, for a fixed interval' }),
  param('osc2Detune', 'Detune', -50, 50, 7, 'lin', { unit: 'ct', help: 'Slightly out of tune with oscillator 1, which makes the sound wider and moving' }),
  param('osc2PW', 'Width', 0.05, 0.95, 0.5, 'lin', { unit: '%', help: 'Shape of the pulse wave, from hollow in the middle to thin at the ends' }),
  param('osc2Level', 'Level', 0, 1, 0.6, 'lin', { help: 'How much of oscillator 2 is in the sound' }),
  param('osc3Wave', 'Wave', 0, 3, 0, 'int', { options: WAVES, help: 'The shape of the tone: saw is bright, pulse hollow, tri soft, sine pure' }),
  param('osc3Oct', 'Octave', -2, 2, 0, 'int', { unit: 'oct', help: 'Moves oscillator 3 by whole octaves' }),
  param('osc3Semi', 'Semi', -12, 12, 0, 'int', { unit: 'st', help: 'Moves oscillator 3 up or down in semitones, for a chord on one key' }),
  param('osc3Detune', 'Detune', -50, 50, -6, 'lin', { unit: 'ct', help: 'Slightly out of tune with the others, which makes the sound thicker' }),
  param('osc3Level', 'Level', 0, 1, 0, 'lin', { help: 'How much of oscillator 3 is in the sound' }),
  param('osc2Sync', 'Sync', 0, 1, 0, 'int', { options: ['Off', 'On'], help: 'One oscillator restarts with every wave of the other, for a tearing sound. On Heirloom A follows B, elsewhere 2 follows 1' }),
  param('xmod', 'Cross mod', 0, 1, 0, 'lin', { help: 'Oscillator 2 shakes the pitch of oscillator 1, for bells and clangs' }),
  param('xmodPW', 'Osc 2 → width', 0, 1, 0, 'lin', { help: 'Oscillator 2 shakes the width of oscillator 1, if that is a pulse: rough and reedy' }),
  param('xmodCut', 'Osc 2 → filter', 0, 1, 0, 'lin', { help: 'Oscillator 2 shakes the filter, faster than you can hear it move: growls and metal' }),
  param('envPitch', 'Env → pitch', -1, 1, 0, 'lin', { unit: 'bi', help: 'The filter envelope bends the pitch of oscillator 1, up to three octaves. With Sync, it sweeps the colour instead' }),
  param('envPW', 'Env → width', -1, 1, 0, 'lin', { unit: 'bi', help: 'The filter envelope changes the width of oscillator 1 over each note, if that is a pulse' }),

  param('subLevel', 'Sub', 0, 1, 0, 'lin', { help: 'Square wave one octave below oscillator 1' }),
  param('noiseLevel', 'Noise', 0, 1, 0, 'lin', { help: 'Hiss without a pitch, for breath, wind and wires' }),

  param('feedback', 'Feedback', 0, 1, 0, 'lin', { help: 'Sends the sound back into the filter, as if you plugged its output into its input. A little makes it thicker, a lot makes it rough' }),

  param('filterType', 'Filter', 0, 5, 0, 'int', { options: FILTERS, help: 'How the filter cuts: 24 is steep, 12 is gentler' }),
  param('slope', 'Slope', 0, 1, 0, 'int', { options: ['Steep', 'Gentle'], help: 'For the filters called 24. Gentle takes the sound out half-way through, so more of the highs stay' }),
  param('cutoff', 'Cutoff', 30, 18000, 2400, 'log', { unit: 'hz', help: 'Where the filter starts taking the highs away. Lower is duller' }),
  param('resonance', 'Reso', 0, 1, 0.2, 'lin', { help: 'Makes the sound ring at the cutoff, up to a whistle' }),
  param('filterEnv', 'Env amt', -1, 1, 0.35, 'lin', { unit: 'bi', help: 'How far the filter envelope opens the filter on each note. Below zero, it closes it' }),
  param('keyTrack', 'Key track', 0, 1, 0.5, 'lin', { help: 'How much brighter higher notes are than lower ones' }),
  param('filterMode', 'LP–HP', 0, 1, 0, 'lin', { help: 'SVF 12 and 24 only: sweep from low-pass through band-pass to high-pass' }),
  param('hpf', 'HPF', 10, 2000, 20, 'log', { unit: 'hz', help: 'High-pass filter: takes the lows away, after the main filter' }),
  param('drive', 'Drive', 0, 1, 0.15, 'lin', { help: 'Overloads the filter: warmer, then grittier' }),

  param('hpfReso', 'HPF reso', 0, 1, 0.1, 'lin', { help: 'Twin 12 only: makes the sound ring where the high-pass cuts, which gives it a vowel' }),
  param('sine1', 'Sine 1', 0, 1, 0, 'lin', { help: 'A pure sine at the pitch of oscillator 1 that goes around the filter, so the note keeps its body however far the filter closes' }),
  param('sine2', 'Sine 2', 0, 1, 0, 'lin', { help: 'The same for oscillator 2' }),

  param('fA', 'A', 0.001, 10, 0.005, 'log', { unit: 's', help: 'Attack: how long the brightness takes to arrive' }),
  param('fD', 'D', 0.005, 10, 0.6, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('fS', 'S', 0, 1, 0.3, 'lin', { help: 'Sustain: how bright it stays while the key is held' }),
  param('fR', 'R', 0.005, 12, 0.5, 'log', { unit: 's', help: 'Release: how long it takes to close when you let go' }),

  param('aA', 'A', 0.001, 10, 0.004, 'log', { unit: 's', help: 'Attack: how long the note takes to arrive' }),
  param('aD', 'D', 0.005, 10, 0.8, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('aS', 'S', 0, 1, 0.8, 'lin', { help: 'Sustain: how loud it stays while the key is held' }),
  param('aR', 'R', 0.005, 12, 0.6, 'log', { unit: 's', help: 'Release: how long it rings on when you let go' }),

  // The second layer: a filter and envelopes for oscillator 2 alone.
  param('layers', 'Filters', 0, 1, 0, 'int', { options: ['Shared', 'Own'], help: 'Shared: both oscillators go through the same filter and envelopes. Own: oscillator 2 has a set for itself, like two instruments on one key' }),
  param('cutoff2', 'Cutoff', 30, 18000, 2400, 'log', { unit: 'hz', help: 'Where the filter of the second layer starts taking the highs away' }),
  param('resonance2', 'Reso', 0, 1, 0.1, 'lin', { help: 'Makes the second layer ring at its cutoff' }),
  param('filterEnv2', 'Env amt', -1, 1, 0.2, 'lin', { unit: 'bi', help: 'How far its own envelope opens the filter of the second layer' }),
  param('hpf2', 'HPF', 10, 2000, 20, 'log', { unit: 'hz', help: 'High-pass filter: takes the lows away from the second layer' }),
  param('hpfReso2', 'HPF reso', 0, 1, 0.1, 'lin', { help: 'Twin 12 only: makes the second layer ring where its high-pass cuts' }),
  param('f2A', 'A', 0.001, 10, 0.02, 'log', { unit: 's', help: 'Attack: how long the brightness of the second layer takes to arrive' }),
  param('f2D', 'D', 0.005, 10, 0.8, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('f2S', 'S', 0, 1, 0.5, 'lin', { help: 'Sustain: how bright it stays while the key is held' }),
  param('f2R', 'R', 0.005, 12, 0.8, 'log', { unit: 's', help: 'Release: how long it takes to close when you let go' }),
  param('a2A', 'A', 0.001, 10, 0.02, 'log', { unit: 's', help: 'Attack: how long the second layer takes to arrive' }),
  param('a2D', 'D', 0.005, 10, 0.8, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('a2S', 'S', 0, 1, 0.8, 'lin', { help: 'Sustain: how loud it stays while the key is held' }),
  param('a2R', 'R', 0.005, 12, 0.8, 'log', { unit: 's', help: 'Release: how long it rings on when you let go' }),

  param('ringMix', 'Amount', 0, 1, 0, 'lin', { help: 'Ring modulator: multiplies the sound with another tone. Slow it trembles, fast it turns into bells and broken radios' }),
  param('ringSpeed', 'Speed', 0.5, 2000, 180, 'log', { unit: 'hz', help: 'The pitch of that other tone. It stays the same whatever you play, so every note clangs differently' }),
  param('ringEnv', 'Sweep', -1, 1, 0, 'lin', { unit: 'bi', help: 'How far the speed moves at the start of a phrase, up to four octaves' }),
  param('ringA', 'A', 0.001, 10, 0.01, 'log', { unit: 's', help: 'Attack: how long the sweep takes to get there' }),
  param('ringD', 'D', 0.005, 10, 1.2, 'log', { unit: 's', help: 'Decay: how long it takes to come back' }),

  param('arpMode', 'Arpeggio', 0, 4, 0, 'int', { options: ['Off', 'Up', 'Down', 'Up & down', 'Random'], help: 'Plays the notes you hold one after another, in time with the song' }),
  param('arpRate', 'Speed', 0, 5, 3, 'int', { options: ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'], help: 'The length of a step. 1/16 is four in a beat, and a T squeezes three into the time of two' }),
  param('arpRange', 'Octaves', 1, 4, 1, 'int', { help: 'Repeats the chord this many times, an octave higher each time' }),
  param('arpGate', 'Length', 0.05, 1, 0.5, 'lin', { unit: '%', help: 'How long each note is held, from a tap to touching the next. When they touch, Mono and Unison can slide' }),

  param('lfoRate', 'Rate', 0.03, 20, 4.5, 'log', { unit: 'hz', help: 'How fast the LFO, a slow hand on a knob, moves back and forth' }),
  param('lfoShape', 'Shape', 0, 4, 0, 'int', { options: LFO_SHAPES, help: 'How it moves. S&H jumps to a new random place each time' }),
  param('lfoDelay', 'Delay', 0, 5, 0.4, 'sq', { unit: 's', help: 'Time for the LFO to fade in after each note' }),
  param('lfoPitch', 'Vibrato', 0, 1, 0.04, 'lin', { help: 'LFO to pitch, up to a whole tone' }),
  param('lfoCutoff', 'Wah', 0, 1, 0, 'lin', { help: 'LFO to filter cutoff' }),
  param('lfoPW', 'PWM', 0, 1, 0, 'lin', { help: 'LFO to the width of both pulse waves, for a silky shimmer' }),
  param('lfoAmp', 'Tremolo', 0, 1, 0, 'lin', { help: 'LFO to loudness' }),

  param('voiceMode', 'Voices', 0, 2, 0, 'int', { options: VOICE_MODES, help: 'Poly plays chords. Mono plays one note at a time. Unison puts a crowd of voices on that one note, and on Horizon they share out a chord' }),
  param('unison', 'Stack', 1, 4, 1, 'int', { help: 'Voices stacked on every note' }),
  param('spread', 'Spread', 0, 1, 0.3, 'lin', { help: 'Detune and stereo width of stacked voices' }),
  param('glide', 'Glide', 0, 2, 0, 'sq', { unit: 's', help: 'Slides from note to note over this time' }),
  param('vintage', 'Vintage', 0, 1, 0.35, 'lin', { help: 'How far each voice drifts in pitch, brightness and timing, like an old, warm instrument' }),
  param('velCutoff', 'Vel → cut', 0, 1, 0.3, 'lin', { help: 'How much brighter a hard-played note is' }),
  param('velAmp', 'Vel → amp', 0, 1, 0.5, 'lin', { help: 'How much louder a hard-played note is' }),
  param('brilliance', 'Brilliance', -1, 1, 0, 'lin', { unit: 'bi', help: 'Tilts the whole sound darker or brighter' }),

  param('chorus', 'Chorus', 0, 3, 0, 'int', { options: CHORUS_MODES, help: 'Adds wavering copies, so one instrument sounds like a small section' }),
  param('chorusMix', 'Mix', 0, 1, 0.5, 'lin', { help: 'How much of the chorus is in the sound' }),
];

export const DRUM_PARAMS: ParamSpec[] = [
  ...DRUM_SOUNDS.map(({ id, label, names }) => param(id, label, 0, names.length - 1, 0, 'int', { options: names })),
  param('kickTune', 'Tune', 30, 90, 48, 'log', { unit: 'hz', help: 'The pitch it settles on' }),
  param('kickDecay', 'Decay', 0.1, 1.5, 0.5, 'log', { unit: 's', help: 'How long it rings. Short is a pillow in the drum' }),
  param('kickPunch', 'Punch', 0, 1, 0.5, 'lin', { help: 'How far the pitch falls at the start: the thump' }),
  param('kickLevel', 'Level', 0, 1, 0.9, 'lin', { help: 'How loud the kick is' }),
  param('snareTune', 'Tune', 120, 320, 180, 'log', { unit: 'hz', help: 'The pitch of the drum' }),
  param('snareSnappy', 'Snappy', 0, 1, 0.6, 'lin', { help: 'How much of the wires you hear' }),
  param('snareDecay', 'Decay', 0.05, 0.8, 0.22, 'log', { unit: 's', help: 'How long it rings' }),
  param('snareLevel', 'Level', 0, 1, 0.7, 'lin', { help: 'How loud the snare is' }),
  param('hatTone', 'Tone', 0, 1, 0.6, 'lin', { help: 'Darker or brighter' }),
  param('hatDecay', 'Decay', 0.02, 0.6, 0.06, 'log', { unit: 's', help: 'How long the closed hat rings' }),
  param('openDecay', 'Open', 0.1, 2, 0.45, 'log', { unit: 's', help: 'How long the open hat rings' }),
  param('hatLevel', 'Level', 0, 1, 0.5, 'lin', { help: 'How loud the hats are' }),
  param('tomTune', 'Tune', 60, 260, 110, 'log', { unit: 'hz', help: 'The pitch of the lowest tom. The others follow' }),
  param('tomDecay', 'Decay', 0.1, 1.2, 0.4, 'log', { unit: 's', help: 'How long they ring' }),
  param('percLevel', 'Perc', 0, 1, 0.6, 'lin', { help: 'Level of toms, clap, rim, cowbell, shaker and cymbal' }),
  param('drumDrive', 'Drive', 0, 1, 0.25, 'lin', { help: 'Overloads the whole kit: warmer, then grittier' }),
  param('drumTone', 'Tone', 0, 1, 0.6, 'lin', { help: 'Darker or brighter, like an old tape of a drum machine' }),
  param('drumRoom', 'Room', 0, 1, 0.2, 'lin', { help: 'A short, small room around the kit' }),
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
  // Exactly the same filter, under the name that the switch for the slope works with.
  if (kind === 'synth' && out.filterType === FILTERS.indexOf('SVF 12')) {
    out.filterType = FILTERS.indexOf('SVF 24');
    out.slope = 1;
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
