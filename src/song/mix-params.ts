// The mixer's controls: what each instrument strip has, and the song's shared effects.

import { param, type ParamSpec } from './param-spec';
import type { GlobalFx, Instrument } from './types';

export type StripParam = 'volume' | 'pan' | 'delaySend' | 'reverbSend';

export const STRIP_PARAMS: Record<StripParam, ParamSpec> = {
  volume: param('volume', 'Volume', 0, 1, 0.7),
  pan: param('pan', 'Pan', -1, 1, 0, 'lin', { unit: 'bi', help: 'The place between left and right' }),
  delaySend: param('delaySend', 'Echo', 0, 1, 0, 'lin', { help: 'How much of it goes into the tape echo' }),
  reverbSend: param('reverbSend', 'Reverb', 0, 1, 0.2, 'lin', { help: 'How much of it goes into the hall' }),
} satisfies Record<keyof Pick<Instrument, StripParam>, ParamSpec>;

/** Echo times offered in the mixer, in beats. The delayTime control below picks one by position. */
export const DELAY_BEATS = [0.25, 0.5, 0.75, 1, 1.5, 2];

export const FX_PARAMS: Record<keyof GlobalFx, ParamSpec> = {
  delayTime: param('delayTime', 'Time', 0, 5, 2, 'int', { options: ['1/16', '1/8', '1/8.', '1/4', '1/4.', '1/2'], help: 'Time between repeats, as a part of a bar. A dot makes it half as long again' }),
  delayFeedback: param('delayFeedback', 'Repeats', 0, 0.95, 0.38, 'lin', { help: 'How long the echo keeps repeating' }),
  delayTone: param('delayTone', 'Tone', 0, 1, 0.45, 'lin', { help: 'Darker or brighter repeats' }),
  delayWow: param('delayWow', 'Wow', 0, 1, 0.35, 'lin', { help: 'How unevenly the tape runs, which makes the pitch of the repeats waver' }),
  delayPingPong: param('delayPingPong', 'Ping-pong', 0, 1, 1, 'int', { options: ['Off', 'On'], help: 'Repeats jump from side to side' }),
  reverbSize: param('reverbSize', 'Size', 0, 1, 0.75, 'lin', { help: 'The size of the hall' }),
  reverbDecay: param('reverbDecay', 'Decay', 0.3, 20, 4.5, 'log', { unit: 's', help: 'How long the hall rings' }),
  reverbDamp: param('reverbDamp', 'Damping', 0, 1, 0.45, 'lin', { help: 'How quickly the high frequencies fade, as in a room with curtains' }),
  reverbMod: param('reverbMod', 'Shimmer', 0, 1, 0.5, 'lin', { help: 'How much the ringing of the hall moves' }),
  tape: param('tape', 'Tape', 0, 1, 0.35, 'lin', { help: 'Imitates a tape that was recorded slightly too loud, which sounds denser' }),
  age: param('age', 'Age', 0, 1, 0.25, 'lin', { help: 'Imitates an old tape: wavering pitch, softer high frequencies and a little hiss' }),
  master: param('master', 'Master', 0, 1, 0.8, 'lin', { help: 'The volume of the whole song' }),
};

export const FX_SECTIONS: { title: string; ids: (keyof GlobalFx)[] }[] = [
  { title: 'Tape echo', ids: ['delayTime', 'delayFeedback', 'delayTone', 'delayWow', 'delayPingPong'] },
  { title: 'Hall', ids: ['reverbSize', 'reverbDecay', 'reverbDamp', 'reverbMod'] },
  { title: 'Master', ids: ['tape', 'age', 'master'] },
];
