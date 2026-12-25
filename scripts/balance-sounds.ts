// Works out the volume of each sound the song generator uses, so that every pad is as loud as every other pad,
// and so on for each role. Put what it prints into src/songs/generate/sounds.ts.
// Usage: npm run balance-sounds -- lead        for one role, or without a role for all of them
import { writeSong } from '../src/songs/generate';
import { makePlan, newRecipe, styleFor, type Section } from '../src/songs/generate/plan';
import { ROLES, SOUNDS, nameOf, type Role } from '../src/songs/generate/sounds';
import { STYLES, type Style } from '../src/songs/generate/styles';
import { levels } from './levels';

/** Where each role sits in the written songs, in dB, and a part of the song where it does its main job. */
const TARGETS: Record<Role, { db: number; where: (s: Section) => unknown }> = {
  pad: { db: -26.5, where: (s) => s.pad === 2 },
  bass: { db: -19.5, where: (s) => s.bass === 2 },
  arp: { db: -26.5, where: (s) => s.arp === 2 },
  lead: { db: -23.5, where: (s) => s.lead === 'melody' },
  keys: { db: -24, where: (s) => s.keys === 'melody' },
  bells: { db: -26, where: (s) => s.bells },
  kit: { db: -18, where: (s) => s.drums === 3 },
  drone: { db: -29.5, where: (s) => s.drone },
  air: { db: -44, where: (s) => s.air },
};
/** Drums without a kick stay further back. */
const LIGHT_DRUMS: Partial<Record<Style['id'], number>> = { brass: -21, sequences: -28 };
const seedsOf = (style: Style) => Array.from({ length: 200 }, (_, i) => i + 11).filter((seed) => styleFor(seed) === style).slice(0, 5);

const only = process.argv[2];
for (const role of ROLES.filter((r) => !only || r === only)) {
  for (const sound of SOUNDS[role]) {
    // In the first style that has it. Without a list of players, that is one which takes all but the guests.
    const style = STYLES.find(({ players }) => players?.[role]?.includes(nameOf(sound)) ?? !sound.guest)!;
    const db = (role === 'kit' && LIGHT_DRUMS[style.id]) || TARGETS[role].db;
    const heard = seedsOf(style).map((seed) => {
      const plan = makePlan(newRecipe(seed));
      plan.band[role] = sound;
      const at = plan.sections.findIndex(TARGETS[role].where);
      const song = writeSong(plan);
      const index = song.instruments.findIndex((i) => i.role === role);
      return levels(song, index, at, at + 1)[0];
    });
    const now = heard.reduce((a, b) => a + b, 0) / heard.length;
    // The mixer's volume is squared, so 40 dB for ten times the setting.
    const volume = sound.volume * 10 ** ((db - now) / 40);
    console.log(role.padEnd(6), nameOf(sound).padEnd(20), style.id.padEnd(10), `volume ${sound.volume} gives ${now.toFixed(1)} dB (${heard.map((h) => h.toFixed(1)).join(' ')}), so use ${volume.toFixed(2)}`);
  }
}
