// Counts what the song generator usually does, for the table in docs/chords-and-melodies.md.
// Usage: npm run song-statistics            for songs 1 to 1000
//    or: npm run song-statistics -- 200     for songs 1 to 200
import { fit, makeTheme } from '../src/songs/generate/melody';
import { GENERATOR, makePlan, newRecipe } from '../src/songs/generate/plan';

/** Around this note a tune is made to lie. */
const CENTRE = 70;
/** Two bars, the length of a phrase. */
const PHRASE = 32;

const songs = Number(process.argv[2]) || 1000;
const counts = new Map<string, [hits: number, all: number]>();
const count = (what: string, hit: boolean) => {
  const [hits, all] = counts.get(what) ?? [0, 0];
  counts.set(what, [hits + Number(hit), all + 1]);
};

for (let seed = 1; seed <= songs; seed++) {
  const plan = makePlan(newRecipe(seed));
  const dice = plan.dice('tune', 'melody');
  const themes = { main: makeTheme(dice), other: makeTheme(dice, 3) };
  for (const chord of plan.harmony.main.chords) count('Chords with a fourth note', chord.tones.length > 3);
  for (const part of ['main', 'other'] as const) {
    const harmony = plan.harmony[part];
    const notes = fit(themes[part], harmony, plan.mood.five, plan.tonic, CENTRE);
    const five = plan.mood.five.map((n) => (n + plan.tonic) % 12);
    count('Tunes that end on the home note', notes[notes.length - 1].note % 12 === plan.tonic);
    notes.forEach(({ note, row }, i) => {
      const chord = harmony.chords[Math.floor(row / harmony.rows) % harmony.chords.length];
      count('Notes that belong to the chord below them', chord.tones.includes(note % 12));
      count('Notes from the five-note scale', five.includes(note % 12));
      const before = notes[i - 1];
      if (!before || Math.floor(before.row / PHRASE) !== Math.floor(row / PHRASE)) return;
      const step = Math.abs(note - before.note);
      count('The same note again', step === 0);
      count('Steps of one or two semitones', step === 1 || step === 2);
      count('Steps of three or four', step === 3 || step === 4);
      count('Jumps of five to seven', step >= 5 && step <= 7);
      count('Bigger jumps', step > 7);
    });
  }
}

console.log(`${songs} songs, version ${GENERATOR} of the generator`);
for (const [what, [hits, all]] of [...counts].sort(([a], [b]) => a.localeCompare(b))) {
  console.log(what.padEnd(44), `${((hits / all) * 100).toFixed(1)}%`.padStart(6), `of ${all}`);
}
