import { DRUM_PARAMS, SYNTH_PARAMS, type InstrumentKind, type ParamSpec } from '../../song/params';

// Which controls go in which section of an instrument's panel, in order.

interface Section {
  title: string;
  ids: string[];
  wide?: boolean;
  /** Draws an ADSR curve under the knobs. */
  envelope?: boolean;
}

export const SECTIONS: Record<InstrumentKind, Section[]> = {
  synth: [
    { title: 'Oscillator 1', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level'] },
    { title: 'Oscillator 2', ids: ['osc2Wave', 'osc2Oct', 'osc2Semi', 'osc2Detune', 'osc2PW', 'osc2Level', 'osc2Sync', 'xmod'], wide: true },
    { title: 'Source', ids: ['subLevel', 'noiseLevel'] },
    { title: 'Filter', ids: ['filterType', 'cutoff', 'resonance', 'filterEnv', 'keyTrack', 'filterMode', 'hpf', 'drive'], wide: true },
    { title: 'Filter envelope', ids: ['fA', 'fD', 'fS', 'fR'], envelope: true },
    { title: 'Amp envelope', ids: ['aA', 'aD', 'aS', 'aR'], envelope: true },
    { title: 'LFO', ids: ['lfoShape', 'lfoRate', 'lfoDelay', 'lfoPitch', 'lfoCutoff', 'lfoPW', 'lfoAmp'], wide: true },
    { title: 'Voice', ids: ['voiceMode', 'unison', 'spread', 'glide', 'vintage', 'velCutoff', 'velAmp', 'brilliance'], wide: true },
    { title: 'Chorus', ids: ['chorus', 'chorusMix'] },
  ],
  drums: [
    { title: 'Kick', ids: ['kickTune', 'kickDecay', 'kickPunch', 'kickLevel'] },
    { title: 'Snare', ids: ['snareTune', 'snareSnappy', 'snareDecay', 'snareLevel'] },
    { title: 'Hats', ids: ['hatTone', 'hatDecay', 'openDecay', 'hatLevel'] },
    { title: 'Toms & percussion', ids: ['tomTune', 'tomDecay', 'percLevel'] },
    { title: 'Kit', ids: ['drumDrive', 'drumTone', 'drumRoom'] },
  ],
};

export const SPECS: Record<string, ParamSpec> = Object.fromEntries([...SYNTH_PARAMS, ...DRUM_PARAMS].map((s) => [s.id, s]));
