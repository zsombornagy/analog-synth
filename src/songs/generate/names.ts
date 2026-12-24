// Titles for songs nobody wrote.

import type { Dice } from './dice';

/** Where one can be, meet or wait. */
const PLACES = [
  'Harbour', 'Overpass', 'Ferry', 'Corridor', 'Orchard', 'Reservoir', 'Station', 'Lighthouse', 'Greenhouse', 'Stairwell', 'Airfield', 'Observatory', 'Garden', 'Bridge', 'Quarry',
  'Balcony', 'Allotment', 'Waiting Room', 'Boathouse', 'Courtyard', 'Laundrette', 'Library', 'Car Park', 'Pier', 'Night Market', 'Bus Depot', 'Water Tower', 'Swimming Pool', 'Canteen', 'Border',
  'Crossroads', 'Bakery', 'Planetarium', 'Ice Rink', 'Cable Car', 'Picture House', 'Rooftop', 'Riverbank', 'Campsite', 'Weather Station', 'Tram Stop', 'Hotel Bar', 'Bandstand', 'Viaduct', 'Workshop',
];
/** What one can only see or hear. */
const THINGS = [
  'Window', 'Satellite', 'Lamp', 'Radio', 'Tide', 'Snowfield', 'Beacon', 'Postcard', 'Horizon Line', 'Telegram', 'Moth', 'Kite', 'Compass', 'Curtain', 'Engine', 'Umbrella', 'Photograph', 'Suitcase',
  'Echo', 'Lantern', 'River', 'Comet', 'Staircase', 'Weathervane', 'Moonrise', 'Shoreline', 'Fog', 'Heron', 'Constellation', 'Doorway',
];
/** What goes with speed. */
const RUSHING = ['Motorway', 'Arcade', 'Signal', 'Tunnel', 'Turbine', 'Carousel', 'Night Train', 'Skyline', 'Runway', 'Antenna', 'Current', 'Headlights', 'Neon', 'Relay', 'Slipstream', 'Meridian'];

const CALM_KINDS = ['Quiet', 'Slow', 'Late', 'Patient', 'Last', 'Hollow', 'Sleeping', 'Faded', 'Winter', 'Gentle', 'Lonely', 'Sunken'];
const KINDS = ['Empty', 'Borrowed', 'Distant', 'Warm', 'Unlit', 'Northern', 'Second', 'Paper', 'Copper', 'Forgotten', 'Yellow', 'Amber', 'Velvet', 'Southern', 'Hidden', 'Glass', 'Silver', 'Crooked', 'Blue', 'Familiar', 'Painted', 'Coastal'];
const BRISK_KINDS = ['Electric', 'Restless', 'Bright', 'Wild', 'Running', 'Midnight', 'Flickering', 'Magnetic', 'First', 'Golden', 'Open', 'Rolling'];

const AFTER = ['Rain', 'Midnight', 'Hours', 'Summer', 'the Storm', 'Us', 'Closing Time', 'the Snow', 'Dark', 'the Party'];
const BY = ['Past', 'Behind', 'Back to', 'Nobody at', 'Letters to', 'Asleep at', 'Meet Me at', 'Wait at', 'Postcards from', 'Two Stops from', 'A Light at', 'Tuesday at', 'Halfway to', 'Dancing at', 'The Way to', 'Rain on', 'Lost Property at', 'Someone at'];

const PHRASES = [
  'Still Here', 'Almost Home', 'Someone Was Here', 'Not Yet Morning', 'Before the Others Wake', 'We Took the Long Way', 'It Was Always Raining', 'Call When You Land', 'Everything Hums', 'Leave the Door Open',
  'The Kettle and the Rain', 'One More Winter', 'Nothing on the Answerphone', 'You Can See the Sea from Here', 'What the Neighbours Heard', 'Half Past Yesterday', 'Same Time Next Year', 'A Coat for Somebody Else', 'Tell Me in the Morning', 'Where the Road Gives Up',
];
const BRISK_PHRASES = [
  'Keep the Engine On', 'All the Lights Were Green', 'Faster Than the Weather', 'Windows Down', 'Nobody Goes Home Yet', 'Running for the Last Bus', 'Sparks on the Line', 'Out Past the City', 'Until the Tape Runs Out', 'Turn It Up a Little',
];

/** Below the first of these a song is calm, and from the second on it is brisk, in beats per minute. */
const [CALM, BRISK] = [80, 92];

/** A title that fits the tempo. */
export function title(dice: Dice, bpm: number): string {
  const brisk = bpm >= BRISK;
  const kinds = [...KINDS, ...(bpm < CALM ? CALM_KINDS : brisk ? BRISK_KINDS : [])];
  const things = [...PLACES, ...THINGS, ...(brisk ? RUSHING : [])];
  const shapes = [
    () => `${dice.pick(kinds)} ${dice.pick(things)}`,
    () => `${dice.pick(kinds)} ${dice.pick(things)}`,
    () => `The ${dice.pick(PLACES)} After ${dice.pick(AFTER)}`,
    () => `${dice.pick(BY)} the ${dice.pick(PLACES)}`,
    () => dice.pick(brisk ? [...PHRASES, ...BRISK_PHRASES] : PHRASES),
  ];
  return dice.pick(shapes)();
}

const LITTLE = new Set(['the', 'at', 'to', 'on', 'of', 'by', 'a', 'and', 'for', 'from', 'in', 'it', 'me', 'after']);
const words = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w && !LITTLE.has(w));

/** Whether two titles have a word in common, apart from the little ones. */
export function alike(a: string, b: string): boolean {
  const known = new Set(words(a));
  return words(b).some((w) => known.has(w));
}
