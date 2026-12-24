import { DRUM_SOUNDS } from './drum-sounds';
import { clampTo, param, type ParamSpec } from './param-spec';

// Every sound parameter is described once here. The engine reads patches as plain
// number records, and the panel builds its knobs and switches from these specs.

export type Patch = Record<string, number>;

/** The six voices. The instruments that inspired them are credited in the README, not in the app. */
export const MODELS = [
  { id: 'cinema', name: 'Cinema', goodFor: 'Brass and leads', mood: 'Expressive, reacts to touch', color: '#e0462f' },
  { id: 'heirloom', name: 'Heirloom', goodFor: 'Keys and plucks', mood: 'Warm, slightly out of tune', color: '#c8923a' },
  { id: 'colossus', name: 'Colossus', goodFor: 'Big pads', mood: 'Large and wide', color: '#4f8fd6' },
  { id: 'reverie', name: 'Reverie', goodFor: 'Soft keys', mood: 'Soft, with chorus', color: '#e8743b' },
  { id: 'horizon', name: 'Horizon', goodFor: 'Arps and strings', mood: 'Bright and clear', color: '#e9b949' },
  { id: 'bedrock', name: 'Bedrock', goodFor: 'Deep bass', mood: 'Deep and strong', color: '#7fae6a' },
] as const;

const WAVES = ['Saw', 'Pulse', 'Tri', 'Sine'];
export const FILTERS = ['Ladder 24', 'OTA 24', 'SVF 12', 'Twin 12', 'Round 24', 'SVF 24'];
const LFO_SHAPES = ['Tri', 'Sine', 'Square', 'Saw', 'S&H'];
const VOICE_MODES = ['Poly', 'Unison', 'Mono'];
const CHORUS_MODES = ['Off', 'I', 'II', 'I+II'];

/** What makes a plain sound on each synth, in the order of MODELS. Presets and Init start from it. */
export const MODEL_START: Patch[] = [
  { filterType: 3, layers: 1 },
  { filterType: 4 },
  { filterType: 5, slope: 1 },
  { filterType: 1, osc2Level: 0, chorus: 1 },
  { filterType: 1 },
  { filterType: 0, voiceMode: 2, osc3Level: 0.6 },
];

export const SYNTH_PARAMS: ParamSpec[] = [
  param('model', 'Model', 0, 5, 1, 'int', { options: MODELS.map((m) => m.name) }),

  param('osc1Wave', 'Wave', 0, 3, 0, 'int', { options: WAVES, help: 'The shape of the tone: saw is bright, pulse hollow, tri soft, sine pure' }),
  param('osc1Oct', 'Octave', -2, 2, 0, 'int', { unit: 'oct', help: 'Moves oscillator 1 by whole octaves' }),
  param('osc1PW', 'Width', 0.05, 0.95, 0.5, 'lin', { unit: '%', help: 'Shape of the pulse wave, from hollow in the middle to thin at the ends' }),
  param('osc1Level', 'Level', 0, 1, 0.8, 'lin', { help: 'How much of oscillator 1 is in the sound' }),
  param('osc1Pulse', 'Pulse', 0, 1, 0, 'lin', { help: 'Adds a pulse wave from the same oscillator, so that both stay exactly in tune' }),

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
  param('osc2Sync', 'Sync', 0, 2, 0, 'int', { options: ['Off', '1 → 2', '2 → 1'], help: 'One oscillator makes the other restart with every wave, which sounds harsh and bright. The first one gives the pitch' }),
  param('xmod', 'Cross mod', 0, 1, 0, 'lin', { help: 'Oscillator 2 changes the pitch of oscillator 1 very quickly, for bell-like and metallic sounds' }),
  param('xmodPW', 'Osc 2 → width', 0, 1, 0, 'lin', { help: 'Oscillator 2 changes the width of oscillator 1 very quickly, if that is a pulse. The sound gets rough' }),
  param('xmodCut', 'Osc 2 → filter', 0, 1, 0, 'lin', { help: 'Oscillator 2 changes the filter cutoff very quickly, for rough and metallic sounds' }),
  param('envPitch', 'Env → pitch', -1, 1, 0, 'lin', { unit: 'bi', help: 'The filter envelope bends the pitch of oscillator 1, up to three octaves. With Sync, it changes the character of the sound instead' }),
  param('envPW', 'Env → width', -1, 1, 0, 'lin', { unit: 'bi', help: 'The filter envelope changes the width of oscillator 1 over each note, if that is a pulse' }),

  param('subLevel', 'Sub', 0, 1, 0, 'lin', { help: 'Square wave one octave below oscillator 1' }),
  param('noiseLevel', 'Noise', 0, 1, 0, 'lin', { help: 'Hiss without a pitch, for breath, wind or snare wires' }),

  param('feedback', 'Feedback', 0, 1, 0, 'lin', { help: 'Sends the sound back into the filter, as if its output were connected to its input. Low settings sound thicker, high settings rough' }),

  param('filterType', 'Filter', 0, 5, 0, 'int', { options: FILTERS, help: 'How the filter cuts: 24 is steep, 12 is gentler' }),
  param('slope', 'Slope', 0, 1, 0, 'int', { options: ['Steep', 'Gentle'], help: 'For the filters called 24. Gentle takes the sound out half-way through, so more of the highs stay' }),
  param('cutoff', 'Cutoff', 30, 18000, 2400, 'log', { unit: 'hz', help: 'Where the filter starts taking the highs away. Lower is duller' }),
  param('resonance', 'Reso', 0, 1, 0.2, 'lin', { help: 'Makes the sound ring at the cutoff, up to a whistle' }),
  param('filterEnv', 'Env amt', -1, 1, 0.35, 'lin', { unit: 'bi', help: 'How far the filter envelope opens the filter on each note. Below zero, it closes it' }),
  param('keyTrack', 'Key track', 0, 1, 0.5, 'lin', { help: 'How much brighter higher notes are than lower ones' }),
  param('filterMode', 'LP–HP', 0, 1, 0, 'lin', { help: 'SVF 12 and 24 only: sweep from low-pass through band-pass to high-pass' }),
  param('hpf', 'HPF', 10, 2000, 20, 'log', { unit: 'hz', help: 'High-pass filter: takes the lows away, after the main filter' }),
  param('drive', 'Drive', 0, 1, 0.15, 'lin', { help: 'Overloads the filter, which adds distortion' }),

  param('hpfReso', 'HPF reso', 0, 1, 0.1, 'lin', { help: 'Twin 12 only: makes the sound ring where the high-pass cuts, similar to a vowel' }),
  param('sine1', 'Sine 1', 0, 1, 0, 'lin', { help: 'A pure sine at the pitch of oscillator 1 that goes around the filter, so the note stays audible when the filter is nearly closed' }),
  param('sine2', 'Sine 2', 0, 1, 0, 'lin', { help: 'The same for oscillator 2' }),

  param('fA', 'A', 0.001, 10, 0.005, 'log', { unit: 's', help: 'Attack: how long the brightness takes to arrive' }),
  param('fD', 'D', 0.005, 10, 0.6, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('fS', 'S', 0, 1, 0.3, 'lin', { help: 'Sustain: how bright it stays while the key is held' }),
  param('fR', 'R', 0.005, 12, 0.5, 'log', { unit: 's', help: 'Release: how long it takes to close after the key is released' }),

  param('aA', 'A', 0.001, 10, 0.004, 'log', { unit: 's', help: 'Attack: how long the note takes to arrive' }),
  param('aD', 'D', 0.005, 10, 0.8, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('aS', 'S', 0, 1, 0.8, 'lin', { help: 'Sustain: how loud it stays while the key is held' }),
  param('aR', 'R', 0.005, 12, 0.6, 'log', { unit: 's', help: 'Release: how long the note continues after the key is released' }),

  // The second layer: a filter and envelopes for oscillator 2 alone.
  param('layers', 'Filters', 0, 1, 0, 'int', { options: ['Shared', 'Own'], help: 'Shared: both oscillators go through the same filter and envelopes. Own: oscillator 2 has a set for itself, so one key plays two sounds' }),
  param('cutoff2', 'Cutoff', 30, 18000, 2400, 'log', { unit: 'hz', help: 'Where the filter of the second layer starts taking the highs away' }),
  param('resonance2', 'Reso', 0, 1, 0.1, 'lin', { help: 'Makes the second layer ring at its cutoff' }),
  param('filterEnv2', 'Env amt', -1, 1, 0.2, 'lin', { unit: 'bi', help: 'How far its own envelope opens the filter of the second layer' }),
  param('hpf2', 'HPF', 10, 2000, 20, 'log', { unit: 'hz', help: 'High-pass filter: takes the lows away from the second layer' }),
  param('hpfReso2', 'HPF reso', 0, 1, 0.1, 'lin', { help: 'Twin 12 only: makes the second layer ring where its high-pass cuts' }),
  param('f2A', 'A', 0.001, 10, 0.02, 'log', { unit: 's', help: 'Attack: how long the brightness of the second layer takes to arrive' }),
  param('f2D', 'D', 0.005, 10, 0.8, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('f2S', 'S', 0, 1, 0.5, 'lin', { help: 'Sustain: how bright it stays while the key is held' }),
  param('f2R', 'R', 0.005, 12, 0.8, 'log', { unit: 's', help: 'Release: how long it takes to close after the key is released' }),
  param('a2A', 'A', 0.001, 10, 0.02, 'log', { unit: 's', help: 'Attack: how long the second layer takes to arrive' }),
  param('a2D', 'D', 0.005, 10, 0.8, 'log', { unit: 's', help: 'Decay: how long it takes to settle' }),
  param('a2S', 'S', 0, 1, 0.8, 'lin', { help: 'Sustain: how loud it stays while the key is held' }),
  param('a2R', 'R', 0.005, 12, 0.8, 'log', { unit: 's', help: 'Release: how long the note continues after the key is released' }),

  param('ringMix', 'Amount', 0, 1, 0, 'lin', { help: 'Ring modulator: multiplies the sound with another tone. A slow tone gives a tremolo, a fast one metallic sounds' }),
  param('ringSpeed', 'Speed', 0.5, 2000, 180, 'log', { unit: 'hz', help: 'The pitch of that other tone. It is the same for every key, so each note sounds different' }),
  param('ringEnv', 'Sweep', -1, 1, 0, 'lin', { unit: 'bi', help: 'How far the speed moves at the start of a phrase, up to four octaves' }),
  param('ringA', 'A', 0.001, 10, 0.01, 'log', { unit: 's', help: 'Attack: how long the sweep takes to get there' }),
  param('ringD', 'D', 0.005, 10, 1.2, 'log', { unit: 's', help: 'Decay: how long it takes to come back' }),

  param('arpMode', 'Arpeggio', 0, 4, 0, 'int', { options: ['Off', 'Up', 'Down', 'Up & down', 'Random'], help: 'Plays the held notes one after another, in time with the song' }),
  param('arpRate', 'Speed', 0, 5, 3, 'int', { options: ['1/4', '1/8', '1/8T', '1/16', '1/16T', '1/32'], help: 'The length of a step. 1/16 is four in a beat, and T means triplets, three in the time of two' }),
  param('arpRange', 'Octaves', 1, 4, 1, 'int', { help: 'Repeats the chord this many times, an octave higher each time' }),
  param('arpGate', 'Length', 0.05, 1, 0.5, 'lin', { unit: '%', help: 'How long each note is held, from very short to reaching the next. When they reach it, Mono and Unison can slide' }),

  param('lfoRate', 'Rate', 0.03, 20, 4.5, 'log', { unit: 'hz', help: 'How fast the LFO moves up and down. It changes other settings, such as the pitch' }),
  param('lfoShape', 'Shape', 0, 4, 0, 'int', { options: LFO_SHAPES, help: 'How it moves. S&H jumps to a new random value each time' }),
  param('lfoDelay', 'Delay', 0, 5, 0.4, 'sq', { unit: 's', help: 'Time for the LFO to fade in after each note' }),
  param('lfoPitch', 'Vibrato', 0, 1, 0.04, 'lin', { help: 'LFO to pitch, up to a whole tone' }),
  param('lfoCutoff', 'Wah', 0, 1, 0, 'lin', { help: 'LFO to filter cutoff' }),
  param('lfoPW', 'PWM', 0, 1, 0, 'lin', { help: 'LFO to the width of both pulse waves, similar to a slow chorus' }),
  param('lfoAmp', 'Tremolo', 0, 1, 0, 'lin', { help: 'LFO to loudness' }),

  param('voiceMode', 'Voices', 0, 2, 0, 'int', { options: VOICE_MODES, help: 'Poly plays chords. Mono plays one note at a time. Unison plays one note with several voices, and on Horizon they are divided between the notes of a chord' }),
  param('unison', 'Stack', 1, 4, 1, 'int', { help: 'Voices stacked on every note' }),
  param('spread', 'Spread', 0, 1, 0.3, 'lin', { help: 'Detune and stereo width of stacked voices' }),
  param('glide', 'Glide', 0, 2, 0, 'sq', { unit: 's', help: 'Slides from note to note over this time' }),
  param('vintage', 'Vintage', 0, 1, 0.35, 'lin', { help: 'How much each voice varies in pitch, brightness and timing, as on an old instrument' }),
  param('velCutoff', 'Vel → cut', 0, 1, 0.3, 'lin', { help: 'How much brighter a hard-played note is' }),
  param('velAmp', 'Vel → amp', 0, 1, 0.5, 'lin', { help: 'How much louder a hard-played note is' }),
  param('brilliance', 'Brilliance', -1, 1, 0, 'lin', { unit: 'bi', help: 'Tilts the whole sound darker or brighter' }),

  param('chorus', 'Chorus', 0, 3, 0, 'int', { options: CHORUS_MODES, help: 'Adds copies with a slightly varying pitch, so one instrument sounds like several' }),
  param('chorusMix', 'Mix', 0, 1, 0.5, 'lin', { help: 'How much of the chorus is in the sound' }),
];

export const DRUM_PARAMS: ParamSpec[] = [
  ...DRUM_SOUNDS.map(({ id, label, names }) => param(id, label, 0, names.length - 1, 0, 'int', { options: names })),
  param('kickTune', 'Tune', 30, 90, 48, 'log', { unit: 'hz', help: 'The pitch after the fall at the start' }),
  param('kickDecay', 'Decay', 0.1, 1.5, 0.5, 'log', { unit: 's', help: 'How long it rings. A short decay is like a damped drum' }),
  param('kickPunch', 'Punch', 0, 1, 0.5, 'lin', { help: 'How far the pitch falls at the start' }),
  param('kickLevel', 'Level', 0, 1, 0.9, 'lin', { help: 'How loud the kick is' }),
  param('snareTune', 'Tune', 120, 320, 180, 'log', { unit: 'hz', help: 'The pitch of the drum' }),
  param('snareSnappy', 'Snappy', 0, 1, 0.6, 'lin', { help: 'How loud the snare wires are' }),
  param('snareDecay', 'Decay', 0.05, 0.8, 0.22, 'log', { unit: 's', help: 'How long it rings' }),
  param('snareLevel', 'Level', 0, 1, 0.7, 'lin', { help: 'How loud the snare is' }),
  param('hatTone', 'Tone', 0, 1, 0.6, 'lin', { help: 'Darker or brighter' }),
  param('hatDecay', 'Decay', 0.02, 0.6, 0.06, 'log', { unit: 's', help: 'How long the closed hat rings' }),
  param('openDecay', 'Open', 0.1, 2, 0.45, 'log', { unit: 's', help: 'How long the open hat rings' }),
  param('hatLevel', 'Level', 0, 1, 0.5, 'lin', { help: 'How loud the hats are' }),
  param('tomTune', 'Tune', 60, 260, 110, 'log', { unit: 'hz', help: 'The pitch of the lowest tom. The others follow' }),
  param('tomDecay', 'Decay', 0.1, 1.2, 0.4, 'log', { unit: 's', help: 'How long they ring' }),
  param('percLevel', 'Perc', 0, 1, 0.6, 'lin', { help: 'Level of toms, clap, rim, cowbell, shaker and cymbal' }),
  param('drumDrive', 'Drive', 0, 1, 0.25, 'lin', { help: 'Overloads the whole kit, which adds distortion' }),
  param('drumTone', 'Tone', 0, 1, 0.6, 'lin', { help: 'Darker or brighter, for the whole kit' }),
  param('drumRoom', 'Room', 0, 1, 0.2, 'lin', { help: 'A short, small room around the kit' }),
];

export type InstrumentKind = 'synth' | 'drums';

const specsFor = (kind: InstrumentKind) => (kind === 'drums' ? DRUM_PARAMS : SYNTH_PARAMS);

export function defaultPatch(kind: InstrumentKind): Patch {
  return Object.fromEntries(specsFor(kind).map((s) => [s.id, s.def]));
}

/** Fills in missing values and clamps the rest, so old or hand-written patches load safely. */
export function normalisePatch(kind: InstrumentKind, patch: Partial<Patch> | undefined): Patch {
  const out = defaultPatch(kind);
  if (!patch) return out;
  // Before it had a knob of its own, the high-pass rang half as much as the low-pass.
  if (kind === 'synth' && patch.hpfReso === undefined && patch.resonance !== undefined) patch = { ...patch, hpfReso: patch.resonance * 0.5 };
  for (const s of specsFor(kind)) {
    const v = patch[s.id];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    out[s.id] = clampTo(s, v);
  }
  // Exactly the same filter, under the name that the switch for the slope works with.
  if (kind === 'synth' && out.filterType === FILTERS.indexOf('SVF 12')) {
    out.filterType = FILTERS.indexOf('SVF 24');
    out.slope = 1;
  }
  return out;
}
