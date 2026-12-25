import { canonInD, gymnopedie, moonlight, mountainKing, preludeInC } from './classics';
import { furElise, rondo, summerStorm, toccata } from './club';
import { firstLight } from './first-light';
import { leaveALightOn, nobodysFrequency, somethingMoves } from './suite';
import type { Song } from '../song/types';

export interface BuiltInSong {
  title: string;
  mood: string;
  make: () => Song;
}

/** The songs made for Afterglow, in the order the picker shows them. */
export const SONGS: BuiltInSong[] = [
  { title: 'First Light', mood: 'A brass lead over steady drums, with an arpeggio that gets brighter.', make: firstLight },
  { title: "Nobody's Frequency", mood: 'Slow and quiet, with a felt piano and a low reed.', make: nobodysFrequency },
  { title: 'Something Moves', mood: 'A tense version of the motif, with a double-time section in the middle.', make: somethingMoves },
  { title: 'Leave a Light On', mood: 'A calmer version of the motif, which ends on a higher note.', make: leaveALightOn },
];

/** Old pieces, played by the synths. */
export const CLASSICS: BuiltInSong[] = [
  { title: 'Prelude in C', mood: 'Johann Sebastian Bach, 1722. An arpeggio that slowly gets brighter, over a deep bass.', make: preludeInC },
  { title: 'Gymnopédie No. 1', mood: 'Erik Satie, 1888. Very calm, with an electric piano, a reed and long echoes.', make: gymnopedie },
  { title: 'Canon in D', mood: 'Johann Pachelbel, around 1690. Three voices play the same tune one after another, and it changes its synth every four bars.', make: canonInD },
  { title: 'In the Hall of the Mountain King', mood: 'Edvard Grieg, 1875. One tune that gets faster and louder until the end, with drums.', make: mountainKing },
  { title: 'Moonlight Sonata', mood: 'Ludwig van Beethoven, 1801, the first movement. Slow and dark, with a choir in the second half.', make: moonlight },
];

/** Old pieces again, with a beat under them. */
export const CLUB: BuiltInSong[] = [
  { title: 'Für Elise (EDM)', mood: 'Ludwig van Beethoven, 1810. The tune almost alone, a long build-up, and wide chords over a kick drum on every beat.', make: furElise },
  { title: 'Rondo alla Turca (Drum and Bass)', mood: 'Wolfgang Amadeus Mozart, around 1783. Very fast, over a broken beat and a deep, moving bass.', make: rondo },
  { title: 'Toccata in D Minor (Dubstep)', mood: 'Johann Sebastian Bach, around 1705. It starts like an organ. Then the beat is slow and heavy, and the bass wobbles.', make: toccata },
  { title: 'Summer Storm (Drum and Bass)', mood: 'Antonio Vivaldi, around 1720. Fast strings over a broken beat in bars of three, with a quiet part in the middle.', make: summerStorm },
];

export interface BuiltInTape {
  id: string;
  name: string;
  /** Shown above the songs. */
  about: string;
  /** Not shown, unless the address of the page asks for it by its id. */
  hidden?: boolean;
  songs: BuiltInSong[];
}

/** The cassettes that come with the app. */
export const TAPES: BuiltInTape[] = [
  { id: 'demos', name: 'Demo tape', about: 'Songs that come with Afterglow.', songs: SONGS },
  { id: 'classics', name: 'Classics', about: 'Classical pieces, arranged for the synths.', songs: CLASSICS },
  { id: 'club', name: 'Club Classics', about: 'Classical pieces as electronic dance music. The tunes are old, and the beats are new.', hidden: true, songs: CLUB },
];

export const ALL_SONGS = TAPES.flatMap((tape) => tape.songs);

/** The cassette that a song came on, if it came with the app. */
export const builtInTape = (title: string) => TAPES.find((tape) => tape.songs.some((song) => song.title === title));
