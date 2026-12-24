import { machineOf } from '../song/machines';
import type { Instrument } from '../song/types';

/** What an instrument is called and coloured throughout the interface. */
export function instrumentLook(inst: Instrument): { label: string; color: string } {
  const { name, color } = machineOf(inst);
  return { label: name, color };
}

/** Class that tints an instrument's number and notes; the eight colours repeat. */
export const tintClass = (index: number) => `ic${index % 8}`;
