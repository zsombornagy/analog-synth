// Three pieces in D minor at 80 BPM that share one motif: A E D G. It leaps up a fifth,
// steps down, and falls a fifth. Each piece changes what the motif does:
//
//   Nobody's Frequency   A E  D G   it falls back to where it began
//   Something Moves      A Eb D G   the leap sours into a tritone
//   Leave a Light On     A E  D B   the last note climbs instead of falling (Dorian)
//
// Patterns are eight bars (128 rows, 24 seconds) with a chord every two bars, except the
// double-time middle of "Something Moves", where they are four bars.

export { nobodysFrequency } from './nobodys-frequency';
export { somethingMoves } from './something-moves';
export { leaveALightOn } from './leave-a-light-on';
