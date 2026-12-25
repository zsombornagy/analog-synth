import type { Patch } from '../../../song/params';

interface Character {
  drift: number;
  detune: number;
  sat: number;
  bright: number;
  spread: number;
  /** In unison, the voices share out the notes of a chord. On the others, unison plays one note at a time. */
  sharesUnison?: boolean;
}

/**
 * Hidden character of each model, on top of the patch: how much the voices drift
 * in brightness and timing, how much of that reaches the pitch, how hard the oscillators push the filter, and a small brightness bias.
 */
export const CHARACTER: Character[] = [
  { drift: 1.0, detune: 1, sat: 0.1, bright: 1.0, spread: 1.0 }, // Cinema
  { drift: 1.5, detune: 1, sat: 0.18, bright: 0.92, spread: 1.0 }, // Heirloom
  { drift: 1.15, detune: 1, sat: 0.12, bright: 1.05, spread: 1.4 }, // Colossus
  { drift: 0.45, detune: 0.15, sat: 0.05, bright: 0.95, spread: 0.8 }, // Reverie (a clock keeps its oscillator in tune)
  { drift: 0.8, detune: 1, sat: 0.08, bright: 1.1, spread: 1.2, sharesUnison: true }, // Horizon
  { drift: 1.25, detune: 1, sat: 0.3, bright: 0.9, spread: 0.6 }, // Bedrock
];

// The voiceMode parameter. Anything else is mono.
export const POLY = 0;
export const UNISON = 1;

/** In unison, some machines divide a crowd of voices over all the notes held. */
export const sharesVoices = ({ mode, model }: { mode: number; model: number }) => mode === UNISON && !!CHARACTER[model].sharesUnison;

/** Mono, or a unison that plays one note at a time. */
export const playsOneNote = (voices: { mode: number; model: number }) => voices.mode !== POLY && !sharesVoices(voices);

/** How long the parts of an envelope take, in seconds, and the level it holds in between. */
const adsr = (p: Patch, prefix: 'f' | 'a' | 'f2' | 'a2') => ({
  attack: p[`${prefix}A`],
  decay: p[`${prefix}D`],
  sustain: p[`${prefix}S`],
  release: p[`${prefix}R`],
});

/** A patch as the voices use it: sorted by what it is for, with switches read, so the audio loop never looks up strings. */
export const readPatch = (p: Patch) => ({
  model: p.model | 0,

  osc1: { wave: p.osc1Wave | 0, octave: p.osc1Oct | 0, width: p.osc1PW, level: p.osc1Level, pulse: p.osc1Pulse },
  osc2: { wave: p.osc2Wave | 0, octave: p.osc2Oct | 0, semi: p.osc2Semi | 0, detune: p.osc2Detune, width: p.osc2PW, level: p.osc2Level },
  osc3: { wave: p.osc3Wave | 0, octave: p.osc3Oct | 0, semi: p.osc3Semi | 0, detune: p.osc3Detune, level: p.osc3Level },
  sub: p.subLevel,
  noise: p.noiseLevel,
  feedback: p.feedback,
  // Around the filter.
  sine1: p.sine1,
  sine2: p.sine2,

  // What bends oscillator 1 and the filter.
  /** 1 makes oscillator 2 restart with 1, and 2 makes 1 restart with 2. */
  sync: p.osc2Sync | 0,
  xmod: p.xmod,
  xmodWidth: p.xmodPW,
  xmodCutoff: p.xmodCut,
  // Gentle around the middle, where vibrato and drifts are, and three octaves at the ends.
  envPitch: p.envPitch * Math.abs(p.envPitch) * 36,
  envWidth: p.envPW,

  filterType: p.filterType | 0,
  gentle: p.slope >= 0.5,
  filterMode: p.filterMode,
  drive: p.drive,
  keyTrack: p.keyTrack,
  brilliance: p.brilliance,
  /** Oscillator 2 has the second layer to itself. Otherwise everything goes through the first. */
  layered: p.layers >= 0.5,
  first: { cutoff: p.cutoff, resonance: p.resonance, envelope: p.filterEnv, highPass: p.hpf, highPassResonance: p.hpfReso, filter: adsr(p, 'f'), amp: adsr(p, 'a') },
  second: { cutoff: p.cutoff2, resonance: p.resonance2, envelope: p.filterEnv2, highPass: p.hpf2, highPassResonance: p.hpfReso2, filter: adsr(p, 'f2'), amp: adsr(p, 'a2') },

  lfo: { rate: p.lfoRate, shape: p.lfoShape | 0, delay: p.lfoDelay, pitch: p.lfoPitch, cutoff: p.lfoCutoff, width: p.lfoPW, amp: p.lfoAmp },
  velocity: { cutoff: p.velCutoff, amp: p.velAmp },

  mode: p.voiceMode | 0,
  stack: p.unison | 0,
  spread: p.spread,
  glide: p.glide,
  vintage: p.vintage,

  ring: { mix: p.ringMix, speed: p.ringSpeed, sweep: p.ringEnv, attack: p.ringA, decay: p.ringD },
  chorus: { mode: p.chorus | 0, mix: p.chorusMix },
});

export type VoiceParams = ReturnType<typeof readPatch>;
export type LayerParams = VoiceParams['first'];
