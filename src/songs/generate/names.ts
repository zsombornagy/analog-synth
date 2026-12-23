// Titles for songs nobody wrote.

import type { Dice } from './dice';

const THINGS = ['Harbour', 'Overpass', 'Window', 'Ferry', 'Corridor', 'Satellite', 'Motorway', 'Antenna', 'Orchard', 'Reservoir', 'Station', 'Lighthouse', 'Greenhouse', 'Stairwell', 'Airfield', 'Observatory', 'Platform', 'Weather', 'Signal', 'Arcade', 'Lamp', 'Garden', 'Radio', 'Bridge', 'Pool', 'Tide', 'Roof', 'Tunnel', 'Switchboard', 'Carousel', 'Snowfield', 'Elevator', 'Causeway', 'Projector', 'Quarry', 'Tramline', 'Balcony', 'Beacon', 'Allotment', 'Turbine', 'Waiting Room'];
const KINDS = ['Quiet', 'Empty', 'Slow', 'Late', 'Borrowed', 'Distant', 'Warm', 'Unlit', 'Northern', 'Second', 'Paper', 'Winter', 'Copper', 'Forgotten', 'Yellow', 'Hollow', 'Patient', 'Last'];
const SHAPES: ((d: Dice) => string)[] = [
  (d) => `${d.pick(KINDS)} ${d.pick(THINGS)}`,
  (d) => `${d.pick(KINDS)} ${d.pick(THINGS)}`,
  (d) => `The ${d.pick(THINGS)} After ${d.pick(['Rain', 'Midnight', 'Hours', 'Summer', 'the Storm', 'Us'])}`,
  (d) => `${d.pick(['Past', 'Under', 'Behind', 'Back to', 'Nobody at', 'Letters to', 'Asleep by', 'Meet Me at', 'Wait by'])} the ${d.pick(THINGS)}`,
  (d) => `${d.pick(['Still Here', 'Almost Home', 'Keep the Engine On', 'Someone Was Here', 'Not Yet Morning', 'Before the Others Wake', 'We Took the Long Way', 'It Was Always Raining', 'Call When You Land', 'Everything Hums'])}`,
];

export const title = (dice: Dice) => dice.pick(SHAPES)(dice);
