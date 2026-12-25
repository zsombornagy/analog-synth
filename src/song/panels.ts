import type { ParamSpec } from './param-spec';
import { DRUM_PARAMS, FILTERS, MODEL_START, SYNTH_PARAMS, type Patch } from './params';

// The front panel of each machine: which controls it has, in order, and how they look. All six synths can do the same
// things. A panel shows what its machine is known for, and the rest is under "More knobs".

export interface Section {
  title: string;
  ids: string[];
  wide?: boolean;
  /** What a control is called here, if its usual name is not clear. */
  labels?: Record<string, string>;
  /** What its steps are called here. */
  options?: Record<string, string[]>;
  /** Sliders in place of knobs. */
  sliders?: boolean;
  /** Draws an ADSR curve under the controls. */
  envelope?: boolean;
}

/** The four controls of an envelope, by the start of their ids. */
const envelope = (title: string, prefix: 'f' | 'a' | 'f2' | 'a2', style: Partial<Section> = {}): Section =>
  ({ title, ids: ['A', 'D', 'S', 'R'].map((stage) => prefix + stage), envelope: true, ...style });

const ENVELOPES = [envelope('Filter envelope', 'f'), envelope('Amp envelope', 'a')];
const SLIDING_ENVELOPES = ENVELOPES.map((e) => ({ ...e, sliders: true }));

export const PANELS: Record<string, Section[]> = {
  // Two rows of the same sliders for two complete layers, and a lot that answers to your touch.
  cinema: [
    { title: 'Tone I', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level', 'sine1', 'noiseLevel'], labels: { sine1: 'Sine' }, sliders: true },
    { title: 'Filters I', ids: ['hpf', 'hpfReso', 'cutoff', 'resonance', 'filterEnv'], sliders: true },
    envelope('Filter envelope I', 'f', { sliders: true }),
    envelope('Amp envelope I', 'a', { sliders: true }),
    { title: 'Tone II', ids: ['osc2Wave', 'osc2Oct', 'osc2Detune', 'osc2PW', 'osc2Level', 'sine2'], labels: { sine2: 'Sine' }, sliders: true },
    { title: 'Filters II', ids: ['layers', 'hpf2', 'hpfReso2', 'cutoff2', 'resonance2', 'filterEnv2'], labels: { layers: 'Filters and envelopes' }, sliders: true },
    envelope('Filter envelope II', 'f2', { sliders: true }),
    envelope('Amp envelope II', 'a2', { sliders: true }),
    { title: 'Touch', ids: ['velCutoff', 'velAmp', 'keyTrack', 'brilliance', 'glide'], labels: { velCutoff: 'Brighter', velAmp: 'Louder' }, sliders: true },
    { title: 'Ring modulator', ids: ['ringMix', 'ringSpeed', 'ringEnv', 'ringA', 'ringD'], sliders: true },
    { title: 'Vibrato and tremolo', ids: ['lfoShape', 'lfoRate', 'lfoDelay', 'lfoPitch', 'lfoCutoff', 'lfoAmp'], sliders: true, wide: true },
    { title: 'Chorus', ids: ['chorus', 'chorusMix'], sliders: true },
  ],
  // Two oscillators and an envelope that can all bend each other, and a dial for its age.
  heirloom: [
    { title: 'Oscillator A', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level'], wide: true },
    { title: 'Oscillator B', ids: ['osc2Wave', 'osc2Oct', 'osc2Semi', 'osc2Detune', 'osc2PW', 'osc2Level', 'noiseLevel'], wide: true },
    { title: 'Filter', ids: ['cutoff', 'resonance', 'filterEnv', 'keyTrack', 'drive'], wide: true },
    {
      title: 'Bending A',
      ids: ['osc2Sync', 'xmod', 'xmodPW', 'xmodCut', 'envPitch', 'envPW'],
      options: { osc2Sync: ['Off', 'A → B', 'B → A'] },
      labels: { xmod: 'B → pitch', xmodPW: 'B → width', xmodCut: 'B → filter' },
      wide: true,
    },
    ...ENVELOPES,
    { title: 'Wobble', ids: ['lfoShape', 'lfoRate', 'lfoPitch', 'lfoCutoff', 'lfoPW'], wide: true },
    { title: 'Voices', ids: ['voiceMode', 'glide', 'vintage'] },
  ],
  // A crowd of voices, two sounds on a key, and a filter that turns from low to high.
  colossus: [
    { title: 'Oscillator 1', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level'], wide: true },
    { title: 'Oscillator 2', ids: ['osc2Wave', 'osc2Oct', 'osc2Semi', 'osc2Detune', 'osc2PW', 'osc2Level'], wide: true },
    { title: 'Filter', ids: ['slope', 'cutoff', 'resonance', 'filterEnv', 'keyTrack', 'filterMode'], wide: true },
    { title: 'Crowd', ids: ['voiceMode', 'unison', 'spread', 'vintage', 'glide'], wide: true },
    ...ENVELOPES,
    { title: 'Second sound', ids: ['layers', 'cutoff2', 'resonance2', 'filterEnv2'], labels: { layers: 'Oscillator 2 has filter and envelopes' }, wide: true },
    envelope('Its filter envelope', 'f2'),
    envelope('Its amp envelope', 'a2'),
    { title: 'Modulation', ids: ['lfoShape', 'lfoRate', 'lfoDelay', 'lfoPitch', 'lfoCutoff', 'lfoPW', 'lfoAmp'], wide: true },
  ],
  // One oscillator that plays two waves at once, a sub under it, and the chorus.
  reverie: [
    { title: 'LFO', ids: ['lfoRate', 'lfoDelay', 'lfoPitch', 'lfoPW', 'lfoCutoff'], sliders: true },
    { title: 'Oscillator', ids: ['osc1Wave', 'osc1Oct', 'osc1Level', 'osc1Pulse', 'osc1PW', 'subLevel', 'noiseLevel'], labels: { osc1Level: 'Wave' }, sliders: true, wide: true },
    { title: 'Filter', ids: ['hpf', 'cutoff', 'resonance', 'filterEnv', 'keyTrack'], sliders: true },
    ...SLIDING_ENVELOPES,
    { title: 'Chorus', ids: ['chorus', 'chorusMix'], sliders: true },
  ],
  // Sliders for what you shape, knobs for what you set.
  horizon: [
    { title: 'Oscillator 1', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level', 'xmod'], wide: true },
    { title: 'Oscillator 2', ids: ['osc2Wave', 'osc2Oct', 'osc2Semi', 'osc2Detune', 'osc2PW', 'osc2Level', 'osc2Sync'], wide: true },
    { title: 'Filter', ids: ['slope', 'hpf', 'cutoff', 'resonance', 'filterEnv', 'keyTrack'], sliders: true, wide: true },
    ...SLIDING_ENVELOPES,
    { title: 'LFO', ids: ['lfoShape', 'lfoRate', 'lfoDelay', 'lfoPitch', 'lfoCutoff', 'lfoPW'], sliders: true, wide: true },
    { title: 'Voices', ids: ['voiceMode', 'unison', 'spread', 'glide'], wide: true },
    { title: 'Arpeggio', ids: ['arpMode', 'arpRate', 'arpRange', 'arpGate'], labels: { arpMode: 'Order' }, wide: true },
    { title: 'Chorus', ids: ['chorus', 'chorusMix'] },
  ],
  // Few knobs, all of them big.
  bedrock: [
    {
      title: 'Oscillators',
      ids: ['osc1Wave', 'osc1Oct', 'osc2Wave', 'osc2Oct', 'osc3Wave', 'osc3Oct', 'osc2Detune', 'osc3Detune'],
      labels: { osc1Wave: 'Wave 1', osc1Oct: 'Octave 1', osc2Wave: 'Wave 2', osc2Oct: 'Octave 2', osc3Wave: 'Wave 3', osc3Oct: 'Octave 3', osc2Detune: 'Detune 2', osc3Detune: 'Detune 3' },
    },
    { title: 'Mixer', ids: ['osc1Level', 'osc2Level', 'osc3Level', 'noiseLevel', 'feedback'], labels: { osc1Level: 'Osc 1', osc2Level: 'Osc 2', osc3Level: 'Osc 3' } },
    { title: 'Filter', ids: ['cutoff', 'resonance', 'filterEnv', 'drive'] },
    ...ENVELOPES,
    { title: 'Playing', ids: ['voiceMode', 'glide'] },
  ],
  heartbeat: [
    { title: 'Kick', ids: ['kickTune', 'kickDecay', 'kickPunch', 'kickLevel'] },
    { title: 'Snare', ids: ['snareTune', 'snareSnappy', 'snareDecay', 'snareLevel'] },
    { title: 'Hats', ids: ['hatTone', 'hatDecay', 'openDecay', 'hatLevel'] },
    { title: 'Toms & percussion', ids: ['tomTune', 'tomDecay', 'percLevel'] },
    { title: 'Kit', ids: ['drumDrive', 'drumTone', 'drumRoom'] },
  ],
};

export const SPECS: Record<string, ParamSpec> = Object.fromEntries([...SYNTH_PARAMS, ...DRUM_PARAMS].map((s) => [s.id, s]));

/** Everything the synths can do, by section, to pick from for "More knobs". */
const ALL: Section[] = [
  { title: 'Oscillator 1', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level', 'osc1Pulse'] },
  { title: 'Oscillator 2', ids: ['osc2Wave', 'osc2Oct', 'osc2Semi', 'osc2Detune', 'osc2PW', 'osc2Level'], wide: true },
  { title: 'Oscillator 3', ids: ['osc3Wave', 'osc3Oct', 'osc3Semi', 'osc3Detune', 'osc3Level'] },
  { title: 'Bending', ids: ['osc2Sync', 'xmod', 'xmodPW', 'xmodCut', 'envPitch', 'envPW'], wide: true },
  { title: 'Source', ids: ['subLevel', 'noiseLevel', 'feedback'] },
  { title: 'Filter', ids: ['filterType', 'slope', 'cutoff', 'resonance', 'filterEnv', 'keyTrack', 'filterMode', 'hpf', 'hpfReso', 'drive', 'sine1', 'sine2'], wide: true },
  { title: 'Second layer', ids: ['layers', 'cutoff2', 'resonance2', 'filterEnv2', 'hpf2', 'hpfReso2'], wide: true },
  { title: 'Second filter envelope', ids: ['f2A', 'f2D', 'f2S', 'f2R'] },
  { title: 'Second amp envelope', ids: ['a2A', 'a2D', 'a2S', 'a2R'] },
  { title: 'Ring modulator', ids: ['ringMix', 'ringSpeed', 'ringEnv', 'ringA', 'ringD'] },
  { title: 'LFO', ids: ['lfoShape', 'lfoRate', 'lfoDelay', 'lfoPitch', 'lfoCutoff', 'lfoPW', 'lfoAmp'], wide: true },
  { title: 'Voice', ids: ['voiceMode', 'unison', 'spread', 'glide', 'vintage', 'velCutoff', 'velAmp', 'brilliance'], wide: true },
  { title: 'Arpeggio', ids: ['arpMode', 'arpRate', 'arpRange', 'arpGate'], wide: true },
  { title: 'Chorus', ids: ['chorus', 'chorusMix'] },
];

/** A control as a section shows it, where some have another name or other words for their steps. */
export const specIn = ({ labels, options }: Section, id: string): ParamSpec => ({ ...SPECS[id], label: labels?.[id] ?? SPECS[id].label, options: options?.[id] ?? SPECS[id].options });

/** The section of a machine's panel, or of its "More knobs", that has a control. The sounds of the drums are in none. */
export const sectionWith = (machine: string, id: string): Section | undefined => [...PANELS[machine], ...ALL].find((s) => s.ids.includes(id));

/** The controls that are not on a synth's own panel. */
export function moreSections(machine: string): Section[] {
  const own = new Set(PANELS[machine].flatMap((s) => s.ids));
  return ALL.map((s) => ({ ...s, ids: s.ids.filter((id) => !own.has(id)) })).filter((s) => s.ids.length > 0);
}

/** Controls that add something to the sound when they are up from here, and what to call it. */
const ADDS: Record<string, [string, number]> = {
  osc1Pulse: ['a pulse', 0],
  osc2Level: ['oscillator 2', 0],
  osc3Level: ['oscillator 3', 0],
  feedback: ['feedback', 0],
  osc2Sync: ['sync', 0],
  xmod: ['cross mod', 0],
  xmodPW: ['osc 2 → width', 0],
  xmodCut: ['osc 2 → filter', 0],
  envPitch: ['env → pitch', 0],
  envPW: ['env → width', 0],
  subLevel: ['sub', 0],
  noiseLevel: ['noise', 0],
  hpf: ['HPF', 25],
  drive: ['drive', 0],
  sine1: ['sine 1', 0],
  sine2: ['sine 2', 0],
  layers: ['a second layer', 0],
  ringMix: ['ring modulator', 0],
  lfoPitch: ['vibrato', 0],
  lfoCutoff: ['wah', 0],
  lfoPW: ['PWM', 0],
  lfoAmp: ['tremolo', 0],
  unison: ['stack', 1],
  glide: ['glide', 0],
  arpMode: ['arpeggio', 0],
  chorus: ['chorus', 0],
};

/** What the controls under "More knobs" add to a sound, so nobody has to wonder where it comes from. */
export const addedBy = (sections: Section[], patch: Patch): string[] => {
  const ids = sections.flatMap((s) => s.ids);
  // Another filter than the machine's own may not answer to everything on the panel.
  const other = ids.includes('filterType') && patch.filterType !== MODEL_START[patch.model].filterType;
  return [
    ...(other ? [`the ${FILTERS[patch.filterType]} filter`] : []),
    ...ids.filter((id) => ADDS[id] && Math.abs(patch[id]) > ADDS[id][1]).map((id) => ADDS[id][0]),
  ];
};
