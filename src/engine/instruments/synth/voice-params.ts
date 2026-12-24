import type { Patch } from '../../../song/params';

interface Character {
  drift: number;
  detune: number;
  sat: number;
  bright: number;
  spread: number;
  /** With Sync on, oscillator 1 restarts with 2. On the others it is the other way round. */
  firstFollows?: boolean;
  /** In unison, the voices share out the notes of a chord. On the others, unison plays one note at a time. */
  sharesUnison?: boolean;
}

/**
 * Hidden character of each model, on top of the patch: how much the voices drift
 * in brightness and timing, how much of that reaches the pitch, how hard the oscillators push the filter, and a small brightness bias.
 */
export const CHARACTER: Character[] = [
  { drift: 1.0, detune: 1, sat: 0.1, bright: 1.0, spread: 1.0 }, // Cinema
  { drift: 1.5, detune: 1, sat: 0.18, bright: 0.92, spread: 1.0, firstFollows: true }, // Heirloom
  { drift: 1.15, detune: 1, sat: 0.12, bright: 1.05, spread: 1.4 }, // Colossus
  { drift: 0.45, detune: 0.15, sat: 0.05, bright: 0.95, spread: 0.8 }, // Reverie (a clock keeps its oscillator in tune)
  { drift: 0.8, detune: 1, sat: 0.08, bright: 1.1, spread: 1.2, sharesUnison: true }, // Horizon
  { drift: 1.25, detune: 1, sat: 0.3, bright: 0.9, spread: 0.6 }, // Bedrock
];

// The voiceMode parameter. Anything else is mono.
export const POLY = 0;
export const UNISON = 1;

/** Patch values copied into fields, so the audio loop never looks up strings. */
export class VoiceParams {
  model = 1;
  w1 = 0;
  oct1 = 0;
  pw1 = 0.5;
  l1 = 0.8;
  lp = 0;
  w2 = 0;
  oct2 = 0;
  semi2 = 0;
  det2 = 7;
  pw2 = 0.5;
  l2 = 0.6;
  w3 = 0;
  oct3 = 0;
  semi3 = 0;
  det3 = -6;
  l3 = 0;
  sync = false;
  xmod = 0;
  xmodPW = 0;
  xmodCut = 0;
  envPitch = 0;
  envPW = 0;
  sub = 0;
  noise = 0;
  feedback = 0;
  ftype = 0;
  gentle = false;
  cutoff = 2400;
  reso = 0.2;
  fenv = 0.35;
  ktrack = 0.5;
  fmode = 0;
  hpf = 20;
  drive = 0.15;
  fA = 0.005;
  fD = 0.6;
  fS = 0.3;
  fR = 0.5;
  aA = 0.005;
  aD = 0.8;
  aS = 0.8;
  aR = 0.6;
  /** Oscillator 2 has a filter and envelopes of its own. */
  layered = false;
  cutoff2 = 0;
  resonance2 = 0;
  filterEnv2 = 0;
  hpf2 = 0;
  hpfReso = 0;
  hpfReso2 = 0;
  sine1 = 0;
  sine2 = 0;
  f2A = 0;
  f2D = 0;
  f2S = 0;
  f2R = 0;
  a2A = 0;
  a2D = 0;
  a2S = 0;
  a2R = 0;
  ringMix = 0;
  ringSpeed = 0;
  ringEnv = 0;
  ringA = 0;
  ringD = 0;
  lfoRate = 4.5;
  lfoShape = 0;
  lfoDelay = 0.4;
  lfoPitch = 0.04;
  lfoCutoff = 0;
  lfoPW = 0;
  lfoAmp = 0;
  mode = 0;
  stack = 1;
  spread = 0.3;
  glide = 0;
  vintage = 0.35;
  velCut = 0.3;
  velAmp = 0.5;
  brill = 0;
  chorus = 0;
  chorusMix = 0.5;

  load(p: Patch) {
    this.model = p.model | 0;
    this.w1 = p.osc1Wave | 0;
    this.oct1 = p.osc1Oct | 0;
    this.pw1 = p.osc1PW;
    this.l1 = p.osc1Level;
    this.lp = p.osc1Pulse;
    this.w2 = p.osc2Wave | 0;
    this.oct2 = p.osc2Oct | 0;
    this.semi2 = p.osc2Semi | 0;
    this.det2 = p.osc2Detune;
    this.pw2 = p.osc2PW;
    this.l2 = p.osc2Level;
    this.w3 = p.osc3Wave | 0;
    this.oct3 = p.osc3Oct | 0;
    this.semi3 = p.osc3Semi | 0;
    this.det3 = p.osc3Detune;
    this.l3 = p.osc3Level;
    this.sync = p.osc2Sync >= 0.5;
    this.xmod = p.xmod;
    this.xmodPW = p.xmodPW;
    this.xmodCut = p.xmodCut;
    // Gentle around the middle, where vibrato and drifts are, and three octaves at the ends.
    this.envPitch = p.envPitch * Math.abs(p.envPitch) * 36;
    this.envPW = p.envPW;
    this.sub = p.subLevel;
    this.noise = p.noiseLevel;
    this.feedback = p.feedback;
    this.ftype = p.filterType | 0;
    this.gentle = p.slope >= 0.5;
    this.cutoff = p.cutoff;
    this.reso = p.resonance;
    this.fenv = p.filterEnv;
    this.ktrack = p.keyTrack;
    this.fmode = p.filterMode;
    this.hpf = p.hpf;
    this.drive = p.drive;
    this.fA = p.fA;
    this.fD = p.fD;
    this.fS = p.fS;
    this.fR = p.fR;
    this.aA = p.aA;
    this.aD = p.aD;
    this.aS = p.aS;
    this.aR = p.aR;
    this.layered = p.layers >= 0.5;
    this.cutoff2 = p.cutoff2;
    this.resonance2 = p.resonance2;
    this.filterEnv2 = p.filterEnv2;
    this.hpf2 = p.hpf2;
    this.hpfReso = p.hpfReso;
    this.hpfReso2 = p.hpfReso2;
    this.sine1 = p.sine1;
    this.sine2 = p.sine2;
    this.f2A = p.f2A;
    this.f2D = p.f2D;
    this.f2S = p.f2S;
    this.f2R = p.f2R;
    this.a2A = p.a2A;
    this.a2D = p.a2D;
    this.a2S = p.a2S;
    this.a2R = p.a2R;
    this.ringMix = p.ringMix;
    this.ringSpeed = p.ringSpeed;
    this.ringEnv = p.ringEnv;
    this.ringA = p.ringA;
    this.ringD = p.ringD;
    this.lfoRate = p.lfoRate;
    this.lfoShape = p.lfoShape | 0;
    this.lfoDelay = p.lfoDelay;
    this.lfoPitch = p.lfoPitch;
    this.lfoCutoff = p.lfoCutoff;
    this.lfoPW = p.lfoPW;
    this.lfoAmp = p.lfoAmp;
    this.mode = p.voiceMode | 0;
    this.stack = p.unison | 0;
    this.spread = p.spread;
    this.glide = p.glide;
    this.vintage = p.vintage;
    this.velCut = p.velCutoff;
    this.velAmp = p.velAmp;
    this.brill = p.brilliance;
    this.chorus = p.chorus | 0;
    this.chorusMix = p.chorusMix;
  }
}
