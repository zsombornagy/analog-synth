// Repeatable chance: the same seed always gives the same rolls, so a song can be made again from its number.

export class Dice {
  private state: number;

  /** Each part of a song gets dice of its own, so rolling one part again leaves the others as they were. */
  constructor(seed: number, part: string) {
    let h = 2166136261 ^ seed;
    for (const c of part) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    this.state = h >>> 0;
    // Neighbouring seeds start out alike; a few rolls pull them apart.
    for (let i = 0; i < 4; i++) this.roll();
  }

  /** From 0 up to, but not including, 1. */
  roll(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  chance = (probability: number) => this.roll() < probability;
  between = (low: number, high: number) => low + this.roll() * (high - low);
  whole = (low: number, high: number) => Math.floor(this.between(low, high + 1));
  pick = <T>(from: readonly T[]): T => from[Math.floor(this.roll() * from.length)];
}
