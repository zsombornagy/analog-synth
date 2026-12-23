// The mixer's controls: what each instrument strip has, and the song's shared effects.

import { param, type ParamSpec } from './params';
import type { GlobalFx, Instrument } from './types';

export type StripParam = 'volume' | 'pan' | 'delaySend' | 'reverbSend';

export const STRIP_PARAMS: Record<StripParam, ParamSpec> = {
  volume: param('volume', 'Volume', 0, 1, 0.7),
  pan: param('pan', 'Pan', -1, 1, 0, 'lin', { unit: 'bi' }),
  delaySend: param('delaySend', 'Echo', 0, 1, 0),
  reverbSend: param('reverbSend', 'Reverb', 0, 1, 0.2),
} satisfies Record<keyof Pick<Instrument, StripParam>, ParamSpec>;

/** Echo times offered in the mixer, in beats. The delayTime control below picks one by position. */
export const DELAY_BEATS = [0.25, 0.5, 0.75, 1, 1.5, 2];

export const FX_PARAMS: Record<keyof GlobalFx, ParamSpec> = {
  delayTime: param('delayTime', 'Time', 0, 5, 2, 'int', { options: ['1/16', '1/8', '1/8.', '1/4', '1/4.', '1/2'] }),
  delayFeedback: param('delayFeedback', 'Repeats', 0, 0.95, 0.38),
  delayTone: param('delayTone', 'Tone', 0, 1, 0.45),
  delayWow: param('delayWow', 'Wow', 0, 1, 0.35, 'lin', { help: 'Wow and flutter of the tape' }),
  delayPingPong: param('delayPingPong', 'Ping-pong', 0, 1, 1, 'int', { options: ['Off', 'On'] }),
  reverbSize: param('reverbSize', 'Size', 0, 1, 0.75),
  reverbDecay: param('reverbDecay', 'Decay', 0.3, 20, 4.5, 'log', { unit: 's' }),
  reverbDamp: param('reverbDamp', 'Damping', 0, 1, 0.45),
  reverbMod: param('reverbMod', 'Shimmer', 0, 1, 0.5, 'lin', { help: 'How much the reverb tail drifts and chorus-smears' }),
  tape: param('tape', 'Tape', 0, 1, 0.35, 'lin', { help: 'Master tape saturation' }),
  age: param('age', 'Age', 0, 1, 0.25, 'lin', { help: 'Plays the mix off an old tape: wow, flutter, softer highs and a little hiss' }),
  master: param('master', 'Master', 0, 1, 0.8),
};

export const FX_SECTIONS: { title: string; ids: (keyof GlobalFx)[] }[] = [
  { title: 'Tape echo', ids: ['delayTime', 'delayFeedback', 'delayTone', 'delayWow', 'delayPingPong'] },
  { title: 'Hall', ids: ['reverbSize', 'reverbDecay', 'reverbDamp', 'reverbMod'] },
  { title: 'Master', ids: ['tape', 'age', 'master'] },
];
