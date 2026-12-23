// Four pieces in D minor at 80 BPM that share one motif. It leaps up a fifth, steps down, and
// drops to a last note. Each piece changes what the motif does:
//
//   First Light          A E  D A   it lands where it began
//   Nobody's Frequency   A E  D G   it falls a step below that
//   Something Moves      A Eb D G   the leap sours into a tritone
//   Leave a Light On     A E  D B   the last note climbs instead of falling (Dorian)
//
// Patterns are eight bars (128 rows, 24 seconds) with a chord every two bars, except the
// double-time middle of "Something Moves", where they are four bars.

export { firstLight } from './first-light';
export { nobodysFrequency } from './nobodys-frequency';
export { somethingMoves } from './something-moves';
export { leaveALightOn } from './leave-a-light-on';
