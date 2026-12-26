# How the chords and melodies are made

This is the detailed part of [How the generated songs are made](generated-songs.md), for the two things that matter most for whether a song sounds like music. It has the lists, the exact rules, and one song calculated step by step. Terms are explained where they first appear, but it helps to have a piano at hand, or the keyboard at the bottom of the app.

- [The idea behind it](#the-idea-behind-it)
- [Chords](#chords)
  - [From a scale to seven chords](#from-a-scale-to-seven-chords)
  - [The progressions](#the-progressions)
  - [Chords in the other scales](#chords-in-the-other-scales)
  - [A chord from outside](#a-chord-from-outside)
  - [A fourth note for colour](#a-fourth-note-for-colour)
  - [Where the hand goes](#where-the-hand-goes)
  - [Notes a tune can rest on](#notes-a-tune-can-rest-on)
- [Melodies](#melodies)
  - [Five notes, or the whole scale](#five-notes-or-the-whole-scale)
  - [The rhythm](#the-rhythm)
  - [The shape](#the-shape)
  - [Four phrases](#four-phrases)
  - [Finding the notes](#finding-the-notes)
  - [An example, with the numbers](#an-example-with-the-numbers)
- [What goes along with the tune](#what-goes-along-with-the-tune)
- [What comes out](#what-comes-out)
- [What is missing](#what-is-missing)

## The idea behind it

The generator makes two different kinds of decisions.

**Some things are chosen from a list.** The order of the chords, the rhythm of a tune and its outline are written down in the code, and chance picks one. These are the things where a random result rarely makes sense.

**Other things are calculated.** In which position to play a chord, or which exact note a tune should have over it, depends on everything around it. Here the generator tries all possibilities, gives each one penalty points for whatever is awkward about it, and takes the one with the fewest. There is no chance in this step. The same chords and the same idea always end in the same notes.

So chance proposes, and the calculation makes it fit.

## Chords

### From a scale to seven chords

A scale has seven notes. On each of them a chord can be built by taking every second note of the scale until there are three. In A minor, the scale is A B C D E F G. Starting on A gives A, C and E, which is the chord A minor. Starting on F gives F, A and C, which is F major.

Nobody chooses here whether a chord is major or minor. It follows from the scale. These are the seven chords of the six [familiar moods](generated-songs.md#key-scale-and-mood), all written in A or C so that they can be compared. In a song, everything is moved to the key of that song.

| Mood | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| **dusk**, **chase** | Am | Bdim | C | Dm | Em | F | G |
| **road** | Am | Bm | C | **D** | Em | F♯dim | G |
| **night** | Am | **B♭** | C | Dm | Edim | F | Gm |
| **home** | C | Dm | Em | F | G | Am | Bdim |
| **sky** | C | **D** | Em | F♯dim | G | Am | Bm |

The letter alone is a major chord, `m` is minor, and `dim` is a diminished chord, which sounds unstable and tense. The generator never uses the diminished ones.

The bold chords are what gives a mood its character. In *road* the fourth chord is D major, where the usual minor has D minor. In *night* there is a major chord only a semitone above home. In *sky* the second chord is major, and it seems to float above the first.

### The progressions

A progression is four chords that go round. Each mood has a list for the main sections and one for the others. A song takes one from each, all with the same chance, and never the same one twice. These are the ones of the familiar moods:

| Mood | Main sections | Other sections |
|---|---|---|
| **dusk** | Am F C G<br>Am F Dm G<br>Am C G Dm<br>Am G F Dm<br>Am F Dm Am<br>Am Em F Dm<br>Am Dm F G | F G Am Am<br>Dm Am F G<br>F C G Dm<br>C G Dm F<br>Dm F C G |
| **road** | Am C G D<br>Am G D Am<br>Am D C G<br>Am Em G D<br>Am D Am D | C G Am D<br>G D Am Am<br>G C D Am<br>C D Am G |
| **home** | C G Am F<br>C Am F G<br>Am F C G<br>C Em Am F<br>C F Am G | F C G Am<br>Am G F C<br>Dm F C G<br>F Am C G |
| **night** | Am B♭ Am Gm<br>Am F B♭ Am<br>Am Dm B♭ Am<br>Am Gm F B♭<br>Am B♭ C B♭ | F Gm Am Am<br>Dm F B♭ Am<br>C B♭ Am Gm<br>F C Dm B♭ |
| **sky** | C D C D<br>C D Am G<br>C G D Am<br>Am D C G<br>C Em D G | Am D Em G<br>D C G Am<br>Em Am D C<br>G D Am C |
| **chase** | Am Am F G<br>Am G F G<br>Am Am Dm F<br>Am C G F<br>Am Am G G | F F G Am<br>Dm Dm Am G<br>C G F Dm<br>F G Em Am |

There are three thoughts behind these lists:

- **The main ones start at home.** All but two begin with the first chord, so it is clear from the start where home is.
- **The other ones start somewhere else.** None begins with the first chord. When a song changes from the main sections to the others, the floor seems to move, although the key is the same.
- **The last chord leads to the first.** The four chords are played again and again. If the last one were already home, the round would stop each time. Most end on a chord that wants to go on, such as G before Am. The few that end at home sound calmer.

How long a chord lasts is decided once for the song, for both progressions. Below 84 BPM it is two bars in 35% of the songs and one bar in the rest. Above that it is two bars in 60%. With one bar, the four chords are played twice in a section of eight bars.

### Chords in the other scales

Progressions such as Am F C G come from music in which the chords tell the story. In a mode, the scale does. If the chords move a lot, the ear hears them and not the scale. So the lists for the other 21 moods stay close to home: most progressions have the first chord twice, and most of the other chords contain one of the notes that the scale is known by.

The numbers are steps of the scale. In a scale of five notes, 5 is therefore the last one.

| Scale | Main sections | Other sections |
|---|---|---|
| **Mixolydian** | 1 7 4 1<br>1 1 7 4<br>1 5 4 1<br>1 7 1 4 | 4 1 7 1<br>7 4 1 1<br>5 4 7 1 |
| **Harmonic minor** | 1 4 5 1<br>1 6 4 5<br>1 5 1 6<br>1 4 6 5 | 4 1 5 1<br>6 4 5 1<br>4 6 5 5 |
| **Melodic minor** | 1 4 5 1<br>1 2 1 4<br>1 4 1 5 | 4 5 1 1<br>2 5 1 4<br>4 2 5 1 |
| **Hungarian minor** | 1 6 5 1<br>1 5 6 1<br>1 1 6 5<br>1 7 1 5 | 6 5 1 1<br>5 6 7 1<br>6 1 5 1 |
| **Ukrainian Dorian** | 1 2 1 5<br>1 1 2 1<br>1 3 2 1<br>1 5 2 1 | 3 2 1 1<br>5 1 2 1<br>2 3 5 1 |
| **Phrygian dominant** | 1 2 1 7<br>1 1 2 1<br>1 4 2 1<br>1 7 2 1 | 4 2 1 1<br>2 7 1 1<br>7 4 2 1 |
| **Double harmonic** | 1 2 1 1<br>1 4 2 1<br>1 3 4 1<br>1 1 4 2 | 4 2 1 1<br>2 4 3 1<br>3 2 1 2 |
| **Lydian dominant** | 1 2 1 5<br>1 5 2 1<br>1 1 2 2<br>6 2 1 1 | 5 2 6 1<br>2 6 5 1<br>6 5 2 1 |
| **Whole tone** | 1 2 1 6<br>1 1 2 2<br>1 3 2 1<br>1 6 5 6 | 2 3 2 1<br>5 6 1 1<br>4 3 2 1 |
| **Hirajoshi** | 1 5 1 4<br>1 1 5 1<br>1 5 4 1<br>1 3 5 1 | 5 1 4 1<br>5 5 1 4<br>4 5 3 1 |
| **Insen** | 1 5 1 1<br>1 3 1 5<br>1 1 2 1<br>1 5 3 1 | 5 1 3 1<br>2 5 1 1<br>3 5 1 1 |
| **Suspended pentatonic** | 1 5 1 4<br>1 3 5 1<br>1 1 5 5<br>1 4 5 1 | 5 3 1 1<br>4 5 1 1<br>3 5 4 1 |
| **Anchihoye** | 1 1 4 1<br>1 3 4 1<br>1 3 1 4 | 3 4 1 1<br>4 3 1 1<br>3 1 4 1 |
| **Rast** | 1 4 5 1<br>1 1 4 1<br>1 5 4 1<br>1 2 4 1 | 4 5 1 1<br>5 4 1 1<br>2 4 5 1 |
| **Bayati** | 1 4 7 1<br>1 1 7 1<br>1 6 7 1<br>1 4 1 7 | 4 3 7 1<br>3 7 1 1<br>6 7 4 1 |
| **Slendro** | 1 5 1 4<br>1 3 5 1<br>1 1 5 5<br>1 4 5 1 | 5 3 1 1<br>4 5 1 1<br>3 5 4 1 |
| **Pelog** | 1 5 1 1<br>1 3 5 1<br>1 5 3 1 | 5 3 1 1<br>3 5 1 1<br>5 1 3 1 |
| **Overtone scale** | 1 5 1 5<br>1 1 5 1<br>1 1 1 5 | 5 1 5 1<br>5 5 1 1 |
| **Blue Dorian** | 1 4 1 1<br>1 3 4 1<br>1 1 4 3<br>1 5 4 1 | 3 4 1 1<br>4 5 1 1<br>5 3 4 1 |
| **Seven equal steps** | 1 4 5 1<br>1 6 4 5<br>1 3 6 2<br>1 7 4 1 | 4 5 1 1<br>6 3 4 1<br>2 5 6 1 |
| **Todi** | 1 1 1 6<br>1 6 1 1 | 6 1 6 1<br>6 6 1 1 |

When a scale has no usual third above a note, something else takes its place: the fourth, or the second. Such *suspended* chords sound open, neither major nor minor. In place of a missing fifth there may be a sixth. A fifth that is more than 40 cents off in the tuning of the song counts as missing.

In some songs the pad plays **bare fifths**, only the root and the fifth, with one of them doubled or with a fourth note for colour. The chance is different for each scale. In *Rast* and *Bayati* it is always so, because a chord with a third that lies between minor and major sounds out of tune, while the same note in a tune sounds beautiful.

### A chord from outside

This is one of the [less usual turns](generated-songs.md#the-less-usual-turns). It is only used in the familiar moods. The third or fourth chord of the other sections is replaced by one that does not belong to the scale. The place is late in the round, because such a chord is most useful when it leads on to something.

| Mood | Possible chords | What they do |
|---|---|---|
| **dusk**, **chase** | E, D, B♭ | E major pulls back to A minor very strongly. D is a brighter fourth. B♭ is dark, right above home |
| **road** | F, E | F is the chord that this scale leaves out |
| **home** | Fm, B♭, A♭, E | F minor instead of F major is the sad turn that many ballads have |
| **night** | E, D | Both have a bright note that this dark scale lacks |
| **sky** | B♭, A♭, Fm | They bring the floating scale down for a moment |

### A fourth note for colour

A plain chord has three notes. A fourth can make it softer. Two kinds are used:

- **The ninth** is the note right above the root, usually played higher up. On C this is D. It makes a chord shimmer. It is only offered if it is a whole tone above the root. On E minor in the key of C it would be F, a semitone above E, and that only sounds wrong.
- **The seventh** is the note one step below the root. Minor chords get a soft minor seventh, and major chords only a major seventh, which sounds dreamy. A major chord with a minor seventh belongs to the blues. It would change the style, so it is left out.

In the other scales, any note of the scale can be the fourth note, if it does not rub against the root. The notes that the scale is known by are three times as likely.

Each song has its own chance for colour, between 35% and 80%. For each chord the dice decide whether it gets one, and if so which. If both are possible, the ninth is twice as likely. When the same chord comes back in a progression, it gets the same colour as before, because a difference would sound like a mistake.

### Where the hand goes

Now each chord has three or four notes, but not yet a place on the keyboard. The pad plays three of them somewhere between D3 and G4, or G♯4 for bare fifths. The generator goes through every possible position and leaves out those that

- do not contain the third, the note that makes a chord major or minor. For bare fifths, the root and the fifth must be there instead
- have the same note twice
- have two notes a semitone apart, in the same octave or the one above. In a [tuning with other steps](generated-songs.md#notes-between-the-keys), this is anything between 35 and 165 cents
- have the two lower notes closer than a major third when they lie below G3, because low notes close together sound muddy
- have a gap of more than nine semitones, because the chord would fall apart

The others get penalty points:

| What | Points |
|---|---|
| Each semitone that one of the three notes moves from the chord before | 1 |
| Each semitone that the middle of the chord is away from the middle of the range | 1.5 |
| The colour note is missing | 6 |
| The root is there. The bass plays it already, so it is not needed | 1 |

**An example.** The pad has just played A minor as A3 C4 E4. Now comes G major with an added A, which has the notes G, B, D and A. Eight positions are possible. These are the best four:

| Position | Moved | Points | |
|---|---|---|---|
| **A3 B3 D4** | 3 semitones | **4.25** | Taken |
| A3 B3 G4 | 4 | 8.75 | The top jumps up |
| G3 B3 D4 | 5 | 12.25 | The usual G chord, without the colour |
| G3 A3 B3 | 10 | 13.25 | Everything moves down |

The winner has no G in it at all. Together with the bass, which plays G below, it is complete, and the hand has hardly moved.

### Notes a tune can rest on

At the end, each chord gets a list of notes that a tune may hold over it. These are its own notes and the ninth if it is a good one. Minor chords also get the fourth. In the modal and microtonal moods it is every note of the scale that is not right above the root. Any note that is a semitone away from something the pad, the bass or the drone plays is then removed. This list is what connects the chords with the melody.

## Melodies

### Five notes, or the whole scale

In the familiar moods, the tune mainly uses five of the seven notes. In minor moods over A these are A C D E G, and in the major moods over C they are C D E G A. The two sets are the same notes with another home.

The two notes left out are the ones that are a semitone from their neighbours. Without them no two notes of the tune can clash with each other, whatever the order. This is why children's songs and folk tunes all over the world use such scales, and why a tune sounds simple and singable almost by itself.

In the other moods this would remove what makes them special. There the tune uses the whole scale, and gets points for the notes that the scale is known by. These often clash with the chord. In music from the places where such scales are at home, they are used in passing: the tune touches the note and moves on to its neighbour. The generator has the same rule. Such a note may clash with the chord if

- it lasts no longer than four sixteenths, and is not on the first or on the second strong beat of the bar
- the next note comes right after it, and is one to three semitones away
- the next note does not clash

### The rhythm

A phrase is two bars long. There are fourteen rhythms for 4/4 and six to nine for each other time signature. Each song picks one for its main tune and one for the other. These are the ones for 4/4. `X` is where a note starts, `-` is where it is held, and a dot is silence. Each character is a sixteenth note.

```
    first bar          second bar
 1  X-----X--------- | X---------......
 2  X-----------X--- | X---------......
 3  ....X---X------- | X-----------....
 4  X-----X--------- | X-------X----...
 5  X-------X---X--- | X-----------....
 6  ....X---X---X--- | X-----------....
 7  X--X--X-------.. | X---------......
 8  ..X---X-----X--- | X---------......
 9  X-----X-----X--- | X---X-------....
10  X---X---X------- | X---X-------....
11  ...X--X-----X--- | ...X--------....
12  X--...X--...X--- | X---------......
13  X-------------.. | X--X--------....
14  ......X-X------- | ......X-----....
```

All of them become quiet towards the end, because a singer needs to breathe and a listener needs a moment to take in what was said. Most of them have their long note at the start of the second bar. Numbers 3, 6, 8, 11 and 14 wait a little before they start.

In the modal and microtonal moods, only rhythms with at least four notes are used, so that there is room for the notes that pass by.

This is how three of the others look. The longer beat at the end of a bar in 7/8 often has a note of its own:

```
3/4   X-----X-X--- | X--------...
5/4   X-----X-----X---X--- | X-------------......
7/8   X---X---X----- | X--------.....
```

### The shape

The shape is an outline of the melody without exact notes. The numbers are steps on the scale of the tune, and 0 is the note where it starts. In A minor, `0 2 1` starting from A means A, D, C.

| Notes | Shapes |
|---|---|
| 3 | `0 2 1`, `0 3 2`, `2 1 0`, `0 −1 1`, `0 1 3`, `0 4 3`, `3 0 1` |
| 4 | `0 3 2 −1`, `0 1 2 4`, `3 2 1 0`, `0 2 1 −1`, `0 1 3 2`, `2 3 1 0`, `0 4 3 1`, `0 −2 1 0`, `3 0 2 1` |
| 5 | `0 1 2 4 3`, `0 2 1 2 −1`, `3 2 1 2 0`, `0 1 3 2 1`, `0 0 3 2 0`, `4 3 1 2 0` |
| 6 | `0 1 2 1 3 2`, `3 2 1 0 1 0`, `0 2 1 3 2 0`, `0 1 0 2 1 0` |

Most of them go up and come back, or fall. Good tunes tend to have one highest point and not several.

Rhythm and shape are chosen independently of each other. In 4/4 this gives 110 different ideas, before key, chords and position make further differences.

### Four phrases

One idea fills two bars, and a section has eight. Two variations of the idea are made first:

- **Turned:** the same idea, but its last note is two steps higher or lower.
- **Answer:** the same rhythm with another shape from the list.

Then one of four plans is chosen. The number is how many semitones above the middle of the range the phrase should start.

| | Bars 1–2 | Bars 3–4 | Bars 5–6 | Bars 7–8 |
|---|---|---|---|---|
| **A** | Idea, 0 | Turned, 0 | Idea, +5 | Ending |
| **B** | Idea, 0 | Idea, +2 | Answer, +5 | Ending |
| **C** | Idea, 0 | Answer, −2 | Idea, 0 | Ending |
| **D** | Idea, 0 | Silence | Idea, +4 | Ending |

They all say the idea, do something with it, and then close. In three of them the highest place is in bars 5 and 6, a little after the middle. Many songs have it there.

The ending has one, two or three notes, and the last one is long:

| Shape of the ending | |
|---|---|
| `1 0` | One step down to the last note |
| `2 1 0` | Two steps down |
| `−1 0` | Up from below |
| `0` | A single long note |

**The other sections** have a second tune, with its own rhythm, shape and plan. It starts three semitones higher, so that these sections lift a little.

### Finding the notes

The plan now says something like "start near C5, go up two steps, down one, down two, in this rhythm". The chords below may not allow that. So the generator looks for the notes that come closest.

It tries every starting point on the scale of the tune. For each note of the phrase it then tries everything up to four semitones around the wish, or further if nothing there is allowed. The range goes from D4 to A5, about one and a half octaves, which somebody could sing.

**Some notes are not allowed:**

- A note is **important** if it is held for six sixteenths or longer, starts on the first or the second strong beat of a bar, or is the last one of the tune. In 4/4 the second strong beat is the third one. Important notes must be on the list of notes that the chord can carry.
- The other notes must be from the scale of the tune, and must not be a semitone away from a note of the pad or right above the note of the bass, except in passing.
- The very last note must be a note of the chord itself.

**The rest is a matter of points:**

| What | Points |
|---|---|
| Each semitone between a note and the wish | 0.6 |
| Each semitone between the first note and where the phrase should start | 0.5 |
| The tune moves in the other direction than the shape | 5 |
| The tune stays on a note where the shape moves | 3 |
| Each semitone of a jump beyond seven | 1.5 |
| Two jumps of more than four semitones in the same direction | 4 |
| Going on in the same direction after a jump of more than seven | 3 |
| Each semitone beyond five between two phrases | 0.8 |
| Each semitone beyond nine between two phrases, in addition | 3 |
| The tune ends on the home note | −2 |
| Each note that the scale is known by, in the modal and microtonal moods | −0.9 |

The direction costs the most, because people remember a melody by its ups and downs much more than by its exact intervals. An idea that comes back over other chords with slightly different notes is still recognised, as long as it goes up and down in the same places.

For a phrase of four notes, a few hundred possibilities remain that are allowed. All are compared.

### An example, with the numbers

This is the main tune of [song 25](generated-songs.md#an-example-song-25), in *Double harmonic* on D♯. The scale is D♯ E G G♯ A♯ B D. The rhythm is number 11, the shape is `0 2 1 −1`, and the plan is D. The chords are D♯, E, D♯ and D♯, two bars each. The middle of the range is A♯4.

**The first phrase, over D♯.** The generator compares 152 possibilities. These are the best:

| Notes | Points | |
|---|---|---|
| **A♯4 D♯5 A♯4 G4** | **1.8** | It starts in the middle and moves like the shape. Three notes are a semitone off, which costs 3 × 0.6 |
| G4 A♯4 G4 D♯4 | 2.7 | Also moves like the shape, with two notes off, but it starts three semitones lower |
| A♯4 D♯5 D♯5 A♯4 | 4.2 | It stays on D♯ where the shape goes down |

The wish was A♯4 D5 B4 G♯4, exactly two steps up, one down and two down. But D is held for six sixteenths, so it is an important note, and it would rub against the D♯ of the pad. B is right above the A♯ of the pad, and it cannot count as passing by, since the next note only comes seven sixteenths later. G♯ is long too, and lies next to G. So all three move to a neighbour.

**The second phrase** is silence.

**The third phrase, over D♯ again,** should start four semitones higher, at D5. These are the best ones:

| Notes | Points | |
|---|---|---|
| **A♯4 D♯5 A♯4 G4** | **3.8** | The same as before. It starts four semitones too low, which costs 2 points |
| G4 A♯4 G4 D♯4 | 4.7 | Lower still |
| D5 D♯5 A♯4 G4 | 4.9 | It starts in the right place, but the notes after it are far from the wish |

So the idea comes back unchanged. A listener hears that something is repeated, and the ending that follows is then the new part.

**The ending, over D♯,** has the shape `2 1 0`. These are the best ones:

| Notes | Points | |
|---|---|---|
| **G4 E4 D♯4** | **−1.4** | Exactly the shape. It starts three semitones below the middle, which costs 1.5. Ending at home gives 2 back, and the E 0.9 |
| A♯4 E4 D♯4 | −1.1 | It starts in the middle, but the first note is three semitones from the wish |
| A♯4 G4 D♯4 | −0.2 | Without the E |

The E clashes with the D♯ of the pad. It is allowed because it lasts only four sixteenths and steps down to D♯ right away. This half step down to the home note is what the scale is known for.

## What goes along with the tune

These parts are written after the tune and listen to it:

- **An octave above.** In the loudest sections of *Band* and *Slow brass*, a second sound plays the notes that last six sixteenths or longer, an octave higher. If that would go above E6, it plays the same octave.
- **A second voice below.** In *Strings and voices*, each note of the tune that is not very short gets a companion. The generator goes down from it, starting three semitones below, and takes the first note that the chord can carry. If there is none within nine semitones, the voice is silent for that note.
- **Answers.** The keys look for gaps in the tune of at least six sixteenths. There they play up to three soft notes, starting somewhere between C5 and G5 and moving three or four semitones at a time, always on notes that the chord can carry. Each is softer than the one before.
- **Bells.** They have five patterns of where to play, with two to four notes in four bars. From one note to the next they go three or five semitones up or down and then to the nearest note that fits the chord and the tune.
- **Ornaments.** In 70% of the songs in modal and microtonal moods, about half of the long notes get a very short one right before them. It is the next note of the scale, more often the one above.
- **The hint** at the beginning of some songs is phrase one, silence, phrase three, silence. Without the ending, it sounds like a question.
- **The last section** is phrase one, phrase two, silence, ending.

## What comes out

Rules say what is allowed, and not what usually happens. These numbers are from a thousand songs, with version 4 of the generator. `npm run song-statistics` counts them again:

| | |
|---|---|
| Notes of the tune that belong to the chord below them | 71% |
| In the familiar moods, notes that are from the five-note scale | 91% |
| In the others, notes that the scale is known by | 36% |
| Steps of one or two semitones | 41% |
| Steps of three or four | 34% |
| Jumps of five to seven | 22% |
| Bigger jumps | under 1% |
| The same note again | 3% |
| Distance between the lowest and highest note of a tune | 10 semitones on average |
| Tunes that end on the home note | 50% |
| Chords with a fourth note | 54% |
| How far a note of the pad moves to the next chord | 1.4 semitones on average |

More than a quarter of the notes do not belong to their chord. That is intended. Those notes make a tension that the next one resolves, and a tune without any would sound like a chord played one note at a time.

There are more jumps than in most sung melodies. One reason is that many scales have only five notes, and some neighbours in them are already three or four semitones apart.

## What is missing

- **The tune does not influence the chords.** They are always decided first. People who write songs often go back and forth.
- **All phrases are two bars long.** Real melodies sometimes start a little before the bar, or run on over the end of a phrase.
- **The rhythm of an idea never changes within a song.** It could be stretched, shortened or broken up.
- **There is no path through the song.** The tune in the last loud section has the same notes as in the first, only with more sounds, or sometimes in a higher key. A songwriter might save the highest note for the end.
- **The scales have no customs.** In the music they come from, some notes are only used on the way up, some are always approached from one side, and a piece may wander from one scale to another. Here a scale is only a set of notes, some of which count more.
- **The points are estimates.** They were set during development so that the results follow common rules for melodies. Other numbers would give another taste.

The scales and progressions are in [`moods.ts`](../src/songs/generate/moods.ts), the rhythms and shapes in [`rhythms.ts`](../src/songs/generate/rhythms.ts), and the points in [`harmony.ts`](../src/songs/generate/harmony.ts) and [`melody.ts`](../src/songs/generate/melody.ts). [The code guide](extending.md#the-song-generator) explains how to change them.
