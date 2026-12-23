// Works out the volume of each sound the song generator uses, so that every pad is as loud as every other pad,
// and so on for each role. Put what it prints into src/songs/generate/sounds.ts.
// Usage: npm run balance-sounds -- lead        for one role, or without a role for all of them
import { writeSong } from '../src/songs/generate';
import { makePlan, newRecipe, type Section } from '../src/songs/generate/plan';
import { ROLES, SOUNDS, type Role } from '../src/songs/generate/sounds';
import { levels } from './levels';

/** Where each role sits in the written songs, in dB, and a part of the song where it does its main job. */
const TARGETS: Record<Role, { db: number; where: (s: Section) => unknown }> = {
  pad: { db: -26.5, where: (s) => s.pad === 2 },
  bass: { db: -19.5, where: (s) => s.bass === 2 },
  arp: { db: -26.5, where: (s) => s.arp === 2 },
  lead: { db: -23.5, where: (s) => s.lead === 'melody' },
  keys: { db: -24, where: (s) => s.keys === 'melody' },
  bells: { db: -26, where: (s) => s.bells },
  kit: { db: -16.5, where: (s) => s.drums === 3 },
  drone: { db: -29.5, where: (s) => s.drone },
  air: { db: -44, where: (s) => s.air },
};
const SEEDS = [11, 12, 13, 14, 15];

const only = process.argv[2];
for (const role of ROLES.filter((r) => !only || r === only)) {
  for (const sound of SOUNDS[role]) {
    const heard = SEEDS.map((seed) => {
      const plan = makePlan(newRecipe(seed));
      plan.band[role] = sound;
      // Some sounds can play two roles. Leave this one to the role being measured.
      if (role === 'bells') plan.band.keys = SOUNDS.keys[0];
      const at = plan.sections.findIndex(TARGETS[role].where);
      const song = writeSong(plan);
      const index = song.instruments.findIndex((i) => i.name === sound.preset);
      return levels(song, index, at, at + 1)[0];
    });
    const db = heard.reduce((a, b) => a + b, 0) / heard.length;
    // The mixer's volume is squared, so 40 dB for ten times the setting.
    const volume = sound.volume * 10 ** ((TARGETS[role].db - db) / 40);
    console.log(role.padEnd(6), sound.preset.padEnd(20), `volume ${sound.volume} gives ${db.toFixed(1)} dB (${heard.map((h) => h.toFixed(1)).join(' ')}), so use ${volume.toFixed(2)}`);
  }
}
