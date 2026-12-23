import { MODELS } from '../song/params';
import type { Instrument } from '../song/types';

/** What an instrument is called and coloured throughout the interface. */
export function instrumentLook(inst: Instrument): { label: string; color: string } {
  if (inst.kind === 'drums') return { label: 'Drums', color: '#d9534f' };
  const { name, color } = MODELS[inst.patch.model];
  return { label: name, color };
}

/** Class that tints an instrument's number and notes; the eight colours repeat. */
export const tintClass = (index: number) => `ic${index % 8}`;
