// Titles for songs nobody wrote. They come in several kinds, as on real records: one plain word, a word that does not
// exist, Latin, other languages, stars and places, something from the studio, and a few whole sentences.

import type { Dice } from './dice';
import type { Mood } from './harmony';

/** Some fit any song, others only a slow or a fast one. */
interface Titles {
  any: string[];
  calm?: string[];
  brisk?: string[];
}

const WORDS: Titles = {
  any: [
    'Undertow', 'Afterimage', 'Parallax', 'Ember', 'Fathom', 'Isobar', 'Solstice', 'Equinox', 'Penumbra', 'Meridian', 'Estuary', 'Murmuration', 'Filament', 'Lodestar', 'Tidal', 'Halflight', 'Continuum',
    'Perihelion', 'Threshold', 'Overcast', 'Refraction', 'Driftwood', 'Longshore', 'Cascade',
  ],
  calm: ['Slack Water', 'Eventide', 'Gloaming', 'Moraine', 'Albedo', 'Stillness', 'Low Cloud', 'First Frost', 'Hush', 'Lull', 'Snowblind', 'Aphelion'],
  brisk: ['Halogen', 'Slipstream', 'Velocity', 'Afterburn', 'Contrail', 'Headwind', 'Turbine', 'Voltage', 'Ignition', 'Overdrive', 'Escape Velocity', 'Zero Crossing'],
};

/** Most of them are places on the moon, which have Latin names. */
const LATIN: Titles = {
  any: [
    'Sub Rosa', // in secret, literally under the rose
    'Lux Tarda', // late light
    'Luna Plena', // full moon
    'Stella Maris', // star of the sea
    'In Limine', // on the threshold
    'Ante Lucem', // before daybreak
    'Sinus Iridum', // bay of rainbows
    'Mare Nubium', // sea of clouds
    'Mare Imbrium', // sea of showers
    'Mare Vaporum', // sea of vapours
    'Mare Cognitum', // the sea that has become known
    'Umbra', // shadow
  ],
  calm: [
    'Nox', // night
    'Vesper', // evening
    'Silva Obscura', // dark forest
    'Mare Frigoris', // sea of cold
    'Lacus Somniorum', // lake of dreams
    'Palus Somni', // marsh of sleep
    'Sinus Roris', // bay of dew
    'Lacus Temporis', // lake of time
  ],
  brisk: [
    'Velox', // fast
    'Procella', // storm
    'Oceanus Procellarum', // ocean of storms
    'Per Noctem', // through the night
    'Ad Astra', // to the stars
  ],
};

const ROMANCE: Titles = {
  any: [
    'Marea', // Spanish and Italian: tide
    'Resplandor', // Spanish: glow
    'Luciérnaga', // Spanish: firefly
    'La Orilla', // Spanish: the shore
    'Estela', // Spanish: the trail behind a boat
    'Faro', // Spanish and Italian: lighthouse
    'Alba', // Spanish and Italian: dawn
    'Madrugada', // Spanish and Portuguese: the hours after midnight
    'Maresia', // Portuguese: the smell of the sea
    'Neblina', // Spanish and Portuguese: mist
    'Luar', // Portuguese: moonlight
    'Notturno', // Italian: at night
    'Controluce', // Italian: against the light
    'Crepuscolo', // Italian: twilight
    'Scirocco', // Italian: a hot wind from the south
    'Risacca', // Italian: the water that runs back after a wave
    'Sillage', // French: the trail behind a boat, or of perfume
    'Crépuscule', // French: twilight
    'Minuit', // French: midnight
  ],
  calm: [
    'Marea Baja', // Spanish: low tide
    'Lejanía', // Spanish: distance
    'Atardecer', // Spanish: nightfall
    'Saudade', // Portuguese: longing for what is gone
    'Lontano', // Italian: far away
    'Dormiveglia', // Italian: half asleep
    'Veilleuse', // French: night light
    'Clair-Obscur', // French: light and shadow in a painting
    'Dérive', // French: drift
  ],
  brisk: [
    'Carretera', // Spanish: road
    'Relámpago', // Spanish: lightning
    'Ventisca', // Spanish: blizzard
    'Autostrada', // Italian: motorway
    'Velocità', // Italian: speed
    'Tramontana', // Italian: a cold wind from the north
  ],
};

const OTHERS: Titles = {
  any: [
    'Yakamoz', // Turkish: moonlight on water, or the glow of the sea
    'Hajnal', // Hungarian: dawn
    'Délibáb', // Hungarian: mirage
    'Éjfél', // Hungarian: midnight
    'Hullám', // Hungarian: wave
    'Csillagfény', // Hungarian: starlight
    'Komorebi', // Japanese: sunlight through leaves
    'Yoake', // Japanese: daybreak
    'Tasogare', // Japanese: dusk
    'Dämmerung', // German: twilight
    'Fernweh', // German: longing for far-off places
    'Morgenrot', // German: red sky in the morning
    'Zwischenzeit', // German: meantime
    'Nordlys', // Norwegian: northern lights
    'Norðurljós', // Icelandic: northern lights
    'Revontulet', // Finnish: northern lights
    'Gryning', // Swedish: dawn
    'Mångata', // Swedish: the road of moonlight on water
    'Meltemi', // Greek: a dry summer wind
    'Thalassa', // Greek: sea
    'Soumrak', // Czech: dusk
    'Itsaso', // Basque: sea
    'Ilargi', // Basque: moon
    'Hiraeth', // Welsh: homesickness, also for what never was
  ],
  calm: [
    'Kaamos', // Finnish: the polar night
    'Hiljaisuus', // Finnish: silence
    'Skymning', // Swedish: dusk
    'Kvöld', // Icelandic: evening
    'Alkony', // Hungarian: dusk
    'Zúzmara', // Hungarian: hoarfrost
    'Asagiri', // Japanese: morning mist
    'Windstille', // German: no wind
    'Lichtung', // German: clearing in a forest
    'Migla', // Latvian: mist
    'Gealach', // Irish: moon
    'Zmierzch', // Polish: dusk
  ],
  brisk: [
    'Villám', // Hungarian: lightning
    'Kogarashi', // Japanese: the first cold wind of winter
    'Wetterleuchten', // German: lightning too far away to hear
  ],
};

/** Stars and moons, places, and minerals. */
const PROPER: Titles = {
  any: [
    'Vega', 'Altair', 'Deneb', 'Antares', 'Rigel', 'Mira', 'Algol', 'Lyra', 'Carina', 'Callisto', 'Titania', 'Europa',
    'Atacama', 'Svalbard', 'Kamchatka', 'Baikal', 'Namib', 'Lofoten', 'Trieste', 'Valparaíso', 'Stromboli', 'Balaton', 'Patagonia', 'Bering',
    'Obsidian', 'Selenite', 'Malachite', 'Cobalt', 'Basalt', 'Indigo', 'Cinnabar', 'Feldspar',
  ],
};

const STUDIO: Titles = {
  any: ['Carrier Wave', 'Sideband', 'Slow Scan', 'Long Wave', 'Short Wave', 'Half Speed', 'Signal Path', 'Low Orbit', 'Side B', 'Dropout', 'M31', 'M42', 'M87', 'NGC 891', 'NGC 7293'],
  calm: ['Standby', 'Tape Hiss', 'Room Tone', 'Dead Reckoning', 'White Noise'],
  brisk: ['Free Run', 'Open Circuit', 'Line Level', 'Red Shift', 'Peak Hour', 'Test Pattern'],
};
const COUNTED: ((dice: Dice) => string)[] = [
  (dice) => `Channel ${dice.whole(2, 13)}`,
  (dice) => `Tape ${dice.whole(2, 9)}${dice.pick(['A', 'B'])}`,
  (dice) => `Sequence ${dice.whole(3, 48)}`,
  (dice) => `Sector ${dice.whole(4, 31)}`,
  (dice) => `Route ${dice.whole(3, 98)}`,
  (dice) => `${dice.pick([55, 110, 220, 440, 880])} Hz`,
  (dice) => `${dice.whole(48, 79)}° North`,
];

const PHRASES: Titles = {
  any: ['Still Here', 'Almost Home', 'Before the Others Wake', 'Everything Hums', 'Same Time Next Year', 'The Long Way Round', 'Far from Shore', 'Out of Range', 'Where the Road Ends', 'As It Was'],
  calm: ['Not Yet Morning', 'One More Winter', 'Half Asleep', 'After the Rain', 'Late Enough', 'Nobody Awake'],
  brisk: ['Windows Down', 'Past the City', 'Keep Moving', 'No Brakes', 'All Lights Green', 'Faster Than the Weather'],
};

/** Every beginning goes with every end, and has been looked up in a dictionary of many languages: none of the words means anything unfortunate. */
const STARTS = ['Vel', 'Osm', 'Tav', 'Ner', 'Il', 'Sol', 'Cael', 'Lum', 'Ael', 'Thal', 'Ves', 'Amar', 'Sarn', 'El', 'Kel', 'Nov', 'Zel', 'Hal', 'Cir', 'Lor', 'Ond', 'Ten', 'Var', 'Sil'];
const ENDS = ['ora', 'arin', 'uin', 'andra', 'emi', 'une', 'eth', 'ova', 'ira', 'ona', 'ilis', 'aven', 'enna', 'iel', 'isk', 'ambra'];
const SECONDS = ['Nor', 'Sen', 'Mir', 'Vale', 'Ando', 'Ra', 'Sul', 'Tey'];

const invented = (dice: Dice) => dice.pick(STARTS) + dice.pick(ENDS) + (dice.chance(0.2) ? ` ${dice.pick(SECONDS)}` : '');

/** Below the first of these a song is calm, and from the second on it is brisk, in beats per minute. */
const [CALM, BRISK] = [80, 92];

type Kind = 'word' | 'invented' | 'latin' | 'romance' | 'other' | 'proper' | 'studio' | 'phrase';

/** How often each kind comes up, and how much more often in some moods. */
const USUAL: Record<Kind, number> = { word: 3, invented: 3, latin: 1.5, romance: 3, other: 3, proper: 2, studio: 2, phrase: 1.5 };
const MORE: Record<string, Partial<Record<Kind, number>>> = {
  night: { latin: 4 },
  dusk: { other: 1, romance: 1 },
  home: { phrase: 2, romance: 1 },
  road: { phrase: 1, studio: 1 },
  sky: { proper: 2, invented: 1 },
  chase: { studio: 4 },
};

function pickKind(dice: Dice, mood: string): Kind {
  const chances = (Object.keys(USUAL) as Kind[]).map((kind) => [kind, USUAL[kind] + (MORE[mood]?.[kind] ?? 0)] as const);
  let left = dice.between(0, chances.reduce((sum, [, chance]) => sum + chance, 0));
  return (chances.find(([, chance]) => (left -= chance) < 0) ?? chances[0])[0];
}

/** A title that fits the mood and the tempo. */
export function title(dice: Dice, bpm: number, mood: Mood['name']): string {
  const from = ({ any, calm = [], brisk = [] }: Titles) => dice.pick([...any, ...(bpm < CALM ? calm : bpm >= BRISK ? brisk : [])]);
  const kinds: Record<Kind, () => string> = {
    word: () => from(WORDS),
    invented: () => invented(dice),
    latin: () => from(LATIN),
    romance: () => from(ROMANCE),
    other: () => from(OTHERS),
    proper: () => from(PROPER),
    studio: () => (dice.chance(0.5) ? dice.pick(COUNTED)(dice) : from(STUDIO)),
    phrase: () => from(PHRASES),
  };
  return kinds[pickKind(dice, mood)]();
}

const LITTLE = new Set(['the', 'to', 'of', 'a', 'and', 'from', 'in', 'it', 'as', 'la', 'ad', 'per', 'after', 'before', 'than', 'out']);
const words = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w && !LITTLE.has(w));

/** Whether two titles have a word in common, apart from the little ones. */
export function alike(a: string, b: string): boolean {
  const known = new Set(words(a));
  return words(b).some((w) => known.has(w));
}
