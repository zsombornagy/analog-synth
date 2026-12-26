# How the generated songs are made

This page follows one song from **Surprise me** through all the steps between the click and the finished patterns. [Writing music](writing-music.md#generated-songs) explains how to use the buttons, and [the code guide](extending.md#the-song-generator) which file to edit. The chords and the tune have [a page of their own](chords-and-melodies.md) with all lists, all rules and a tune calculated step by step.

- [In short](#in-short)
- [A song is a number](#a-song-is-a-number)
- [The plan](#the-plan)
- [The style](#the-style)
- [Key, scale and mood](#key-scale-and-mood)
- [Notes between the keys](#notes-between-the-keys)
- [Time signatures](#time-signatures)
- [Chords](#chords)
- [Sections](#sections)
- [The tune](#the-tune)
- [Bass](#bass)
- [Arpeggio, second sequence and bells](#arpeggio-second-sequence-and-bells)
- [Keys, pad, drone and static](#keys-pad-drone-and-static)
- [Drums](#drums)
- [The less usual turns](#the-less-usual-turns)
- [Making it less exact](#making-it-less-exact)
- [Instruments and volumes](#instruments-and-volumes)
- [The title](#the-title)
- [An example: song 25](#an-example-song-25)
- [Rolling one part again](#rolling-one-part-again)
- [How the rules are checked](#how-the-rules-are-checked)
- [What it cannot do](#what-it-cannot-do)

## In short

The generator does not use AI when it runs, and it contains no recordings or pieces of existing songs. It is a set of lists and rules in the code. The lists hold things such as chord progressions, drum grooves and rhythms for a tune. The rules say what fits together. Chance chooses from the lists, and the rules turn the choices into notes.

The lists and rules were written during the development of the app, which was [done with AI](../README.md#built-with-ai).

The work has four stages:

1. **Plan.** Decide the style, key, tempo, chords, sections and instruments. No notes yet.
2. **Write.** Go through the sections one by one. In each, every part writes its notes from the plan.
3. **Disturb.** Change a few places, for example with a stop or a key change.
4. **Loosen.** Vary the loudness and timing a little, and set up the echo and the hall.

The result is an ordinary song in the tracker. Writing it takes a few milliseconds.

## A song is a number

Every generated song starts from one random number between 0 and about two billion. The number is called the **seed**. After that nothing is left to real chance: the same seed gives the same song every time, down to the loudness of each note.

This works because a computer's "dice" are a calculation. It starts from a number and produces a long row of other numbers that look random, but that are the same row whenever it starts from the same number.

There is not one row of dice but many. The chords have their own, and so do the drums, the bass and the title. Each is started from the seed together with a name, such as `chords`. If all parts shared one row, one more roll for the drums would change everything decided after it. With separate dice, the drums can be rolled again while the rest stays as it was.

Code: [`dice.ts`](../src/songs/generate/dice.ts)

## The plan

Parts that are generated separately do not fit together by themselves. A bass line needs to know the chords, and the drummer needs to know that a loud section comes next. So the general decisions are made first and written down in a plan, which every part then reads.

| Decision | How it is made |
|---|---|
| **Style** | One of five, some more likely than others |
| **Mood** | One of 27 scales with its own chords. About one song in five gets a familiar one |
| **Time signature** | One of six. About one song in three is in 4/4 |
| **Key** | Any of the twelve notes |
| **Tempo** | From the range of the style. A band takes the range of the mood |
| **Turns** | None to three of the [less usual ones](#the-less-usual-turns) |
| **Sections** | One of the forms of the style. Forms that would make the song shorter than about 2:00 or longer than about 3:50 are left out. If that leaves none, the tempo is moved |
| **Chords** | Two progressions of four chords, and an ending |
| **Instruments** | One sound for each role |
| **Ornaments** | In most songs that are not in a familiar scale, the tune has very short notes before some of the long ones |
| **Swing** | In about a third of the band songs |
| **Title** | Depends on the tempo and the mood |

Code: [`plan.ts`](../src/songs/generate/plan.ts)

## The style

The style decides which parts there are and what they may do.

| Style | How often | Tempo | Bass | Drums |
|---|---|---|---|---|
| **Band** | 25% | 66–124, by mood | Seven ways to play | Full kit |
| **Slow brass** | 20% | 60–74 | Long notes, root and fifth, walking | Timpani and cymbals |
| **Sequences** | 20% | 102–122 | Mostly running sixteenths | Rim, hats and a third part, such as a shaker |
| **Strings and voices** | 20% | 74–92 | Long or gently moving | None |
| **No beat** | 15% | 58–70 | Long or gently moving | None |

A style also has its own list of sounds for most roles. Slow brass, for example, chooses its lead from six sounds, most of them brass, and has a hall that rings for 5.5 to 9 seconds.

When several styles are allowed, the same one does not come twice in a row. The app does this by trying numbers: it picks a random seed, looks up which style belongs to it, and picks another if the style does not suit. This is also how the list in the Songs window works.

Code: [`styles.ts`](../src/songs/generate/styles.ts)

## Key, scale and mood

A **key** is the note that feels like home. A **scale** is the set of notes that are used around it, five to seven of them. The same key with another scale sounds brighter, darker or from another part of the world, and this is most of the difference between the moods.

There are 27 moods in three groups. The examples below are all written from C, so that they can be compared or played on the keyboard.

**Familiar** (21% of the songs). The scales that most Western pop is made of:

| Mood | Scale | Tempo for a band | Character |
|---|---|---|---|
| **dusk** | Natural minor | 74–90 | Sad, the usual minor |
| **road** | Dorian: minor with a brighter sixth note | 82–102 | Minor, but not heavy |
| **home** | Major | 74–94 | Warm |
| **night** | Phrygian: minor with a dark second note, right above home | 66–84 | Tense |
| **sky** | Lydian: major with a raised fourth note | 84–112 | Open, never quite settled |
| **chase** | Natural minor, staying longer on one chord | 108–124 | Fast and driving. Only for *Band* and *Sequences* |

Every familiar mood also names five notes of its scale that fit over nearly every chord. Such a **pentatonic** scale is what the black keys of a piano play. The tune mostly uses these five.

**Modal** (47%). In these songs the scale itself is the main thing. The chords are few and keep going home, and the tune uses the whole scale:

| Scale | Notes from C | Where it is known from |
|---|---|---|
| **Mixolydian** | C D E F G A B♭ | Major with a low seventh. Folk and rock music |
| **Harmonic minor** | C D E♭ F G A♭ B | Minor, with a wide step before the last note. Classical music and tango |
| **Melodic minor** | C D E♭ F G A B | Minor below and major above. Film music and jazz |
| **Hungarian minor** | C D E♭ F♯ G A♭ B | Two wide steps. Eastern Europe |
| **Ukrainian Dorian** | C D E♭ F♯ G A B♭ | Ukrainian and klezmer music |
| **Phrygian dominant** | C D♭ E F G A♭ B♭ | Flamenco, klezmer and music of the Middle East |
| **Double harmonic** | C D♭ E F G A♭ B | The Middle East, the Balkans and India |
| **Lydian dominant** | C D E F♯ G A B♭ | Floating, but with an edge. Jazz and film music |
| **Whole tone** | C D E F♯ A♭ B♭ | Six equal steps, so no note feels like home. Dreams in old films |
| **Hirajoshi** | C D E♭ G A♭ | Japanese, for the koto |
| **Insen** | C D♭ F G B♭ | Japanese too, and more tense |
| **Suspended pentatonic** | C D F G B♭ | The black keys, starting from another one. Neither major nor minor |
| **Anchihoye** | C D♭ F F♯ A | Ethiopian |

**Microtonal** (32%). These use notes that a piano does not have, and are explained in the next part.

Each of the modal and microtonal scales has one to three notes that it is known by. In *Double harmonic*, for example, they are D♭, A♭ and B, which lie a semitone away from C and G. With D and A in place of D♭ and A♭, it would be plain major. A tune gets a bonus for going through these notes, also where they rub against the chord for a moment.

These songs also differ from the familiar ones in the accompaniment. Each of these is decided by chance for a whole song:

- **Bare fifths.** The pad leaves out the third of its chords, the note that makes them major or minor. Then only the tune says which scale it is.
- **A bass that stays.** In almost half of these songs, the bass stays on the home note wherever that goes with the chord. A lot of older music does this, for example on bagpipes.
- **Ornaments.** In 70% of the songs, the tune has a very short note right before some of the long ones, from the next step of the scale. Singers and violinists do this in many traditions.

The scales are borrowed, but the songs are not traditional music. An Arabic maqam or an Indian raga also has rules for how a melody moves through it, which the generator does not know.

Code: [`moods.ts`](../src/songs/generate/moods.ts)

## Notes between the keys

A piano divides the octave into twelve equal steps. That is a practical choice and not a law of nature, and much of the world's music uses other notes. Intervals are measured in **cents**: a semitone on the piano is 100, and an octave is 1200.

In songs with a microtonal scale, some or all of the twelve keys are tuned differently:

| Scale | Cents above home | What it is |
|---|---|---|
| **Rast** | 0 200 350 500 700 900 1050 | Arabic. The third and the seventh lie halfway between minor and major |
| **Bayati** | 0 150 300 500 700 800 1000 | Arabic. The second lies halfway between a semitone and a whole tone |
| **Slendro** | 0 240 480 720 960 | Javanese, for the bronze instruments of a gamelan. Five steps of nearly the same size |
| **Pelog** | 0 120 270 675 785 | Javanese too, with small and large steps |
| **Overtone scale** | 0 204 386 551 702 841 969 | The tones that a string or a horn has by nature, from the eighth to the fourteenth |
| **Blue Dorian** | 0 204 267 498 702 884 969 | Dorian with pure intervals. The low third and seventh are those of the blues |
| **Seven equal steps** | 0 171 343 514 686 857 1029 | Close to the tuning of Thai music |
| **Todi** | 0 112 316 590 702 814 1088 | A scale of an Indian raga, in pure intervals |

Every gamelan is tuned a little differently, so *Slendro* and *Pelog* are one possible version.

The notes in the tracker stay the same: an E in *Rast* on C is still written as E, and sounds 50 cents lower. Such a song says which tuning it has. It is shown in the mixer, where it can also be changed or switched off. [Other time signatures and tunings](writing-music.md#other-time-signatures-and-tunings) explains how to use them in songs of your own.

What counts as sour also depends on the tuning. The generator therefore measures all intervals in cents. Everything between 35 and 165 cents rubs, so three quarters of a whole tone do too.

Code: [`tuning.ts`](../src/song/tuning.ts)

## Time signatures

A **time signature** says how many beats a bar has. In all of them, a row of the tracker is a sixteenth note.

| Time | How often | Beats, in sixteenths | What it feels like |
|---|---|---|---|
| **4/4** | 36% | 4 4 4 4 | Most pop and rock |
| **3/4** | 18% | 4 4 4 | A waltz |
| **6/8** | 11% | 6 6 | Two slow beats of three. A lullaby, or rowing |
| **5/4** | 14% | 4 4 4 + 4 4 | A long half and a short half |
| **7/8** | 14% | 4 4 6 | The last beat is half a beat longer. Common in the Balkans |
| **9/8** | 7% | 4 4 4 6 | The same with one beat more. Common in Turkey |

Everything that depends on the bar is written separately for each: the grooves, the fills, the patterns for timpani and the rhythm box, the rhythms of the tunes, and how the bass divides the bar. A pattern always has eight bars, so it is 128 rows long in 4/4 and 112 in 7/8.

Code: [`meter.ts`](../src/song/meter.ts), [`rhythms.ts`](../src/songs/generate/rhythms.ts)

## Chords

A **chord** is three or more notes at the same time, built on one note of the scale. Musicians number them by that note: 1 is home, 4 and 5 are the fourth and fifth note, and so on. `1 5 6 4` in major is a progression that hundreds of songs have used.

Each mood has a list of progressions for the main sections, and another for the contrasting ones. A song takes one from each list. A chord lasts one or two bars, and slow songs more often have the faster change, because two bars take a long time there.

Then the numbers become notes:

1. **The basic chord.** From the note of the scale, take every second note until there are three: the root, the third and the fifth. A scale with five notes has gaps, so there the nearest thing to a third and a fifth is taken.
2. **Colour.** Some chords get a fourth note that makes them softer or dreamier. How many chords get one differs from song to song, from about a third to most of them. A colour that would sound harsh on its chord is never offered. The same step of the scale has the same chord throughout a progression.
3. **Voicing.** The pad plays three notes, and the same chord can be played in many positions. The generator tries every position in the pad's range of about an octave and a half. It gives each one a penalty for moving far from the chord before, for being high or low, and for leaving out the colour. The position with the lowest total is used.

The third step is what a pianist does without thinking: the hand moves to the nearest position of the next chord instead of jumping. Without it, a pad sounds like blocks being moved around.

**Sour notes.** Two notes right next to each other on the piano sound sour when both are held. The code calls this *rubbing* and checks for it nearly everywhere. A voicing with such a pair is thrown away, and each chord keeps a list of the notes that a tune can rest on without rubbing against the pad.

**The ending** uses the first two chords of the main progression, then one that leads back, and then the home chord. Each lasts two bars.

More: [How the chords and melodies are made](chords-and-melodies.md#chords). Code: [`harmony.ts`](../src/songs/generate/harmony.ts)

## Sections

A song has five to nine sections of eight bars each. They come from a **form**, which is a list of sections in order. There are six forms for the band and two for each other style.

A section says who plays and how much. Each part has a level from 0 to 3, where 0 is silent and 3 is everything it has. This is one of the band forms, shortened:

| Section | Chords | Pad | Bass | Arpeggio | Drums | Tune |
|---|---|---|---|---|---|---|
| Alone | main | 1 | – | – | – | Keys, only a hint of it |
| Walking | main | 1 | 1 | 1 | 1 | – |
| Theme | main | 2 | 2 | 2 | 2 | Lead |
| Other side | other | 2 | 2 | 2 | 2 | Lead, and the keys answer |
| Still | main | 1 | – | 1, from halfway | 1, from halfway | Keys, alone |
| Open | main | 3 | 3 | 3 | 3 | Lead, doubled |
| Open II | other | 3 | 3 | 3 | 3 | Lead, doubled, and the keys answer |
| Afterwards | ending | 1 | 1 | – | 1 | Keys |

The forms are written out and not generated, because the order of loud and quiet matters more for a song than most of the notes. Each form has quiet sections too, so that the loud ones stand out.

The level also moves the filters. The pad and the arpeggio start each section a little darker and open slowly over the eight bars. In quiet sections they stay darker, and at level 3 they are the brightest.

Code: [`styles.ts`](../src/songs/generate/styles.ts)

## The tune

A row of random notes from the right scale is not a tune, even if no note is wrong. What is missing is repetition: a listener recognises an idea when it comes back. So a tune is made from one short idea.

**1. The idea.** It lasts two bars and has two halves that are chosen separately:

- A **rhythm**, from a list for the time signature. The one for 4/4 has fourteen. It says when each of three to six notes starts and how long it lasts. All of them leave a pause at the end, like a singer taking a breath.
- A **shape**, from a list of twenty-six. It says how the notes go up and down, as steps on the scale of the tune. `0 2 1` goes up two steps and then down one.

**2. The arrangement.** A section has room for four phrases of two bars. There are four ways to fill them:

| First | Second | Third | Fourth |
|---|---|---|---|
| The idea | The idea with another last note | The idea, higher | Ending |
| The idea | The idea, a little higher | The same rhythm with another shape, higher | Ending |
| The idea | The same rhythm with another shape, lower | The idea | Ending |
| The idea | Silence | The idea, higher | Ending |

The ending is a short falling or resting phrase, from a list of four. The other chords have a tune of their own, made in the same way but a little higher.

**3. Fitting it to the chords.** The shape is only a wish. The notes that it asks for may clash with the chord below them. So the generator searches through the possible ways to place the phrase, and gives each a penalty. The lowest total is used. These things cost points:

- a note that is far from where the shape wanted it
- moving down where the shape goes up, or the other way round
- a jump of more than seven semitones, which is hard to sing
- two leaps in the same direction. After a leap, tunes usually turn back
- starting far from where the last phrase ended

Some things are not allowed at any price. A long note, or one on a strong beat, must be a note the chord can carry. No note may rub against the pad, with one exception: a short note that the scale is known by may pass by, if the next one is a small step away. The last note must belong to its chord, and it gets a bonus if it is also the home note of the key.

If a note is still sounding when the chord changes and it would clash with the new chord, it is cut short.

**4. Playing it.** Higher notes are played slightly louder, as a singer would. In the loudest sections of *Band* and *Slow brass*, a second sound joins on the longer notes, usually an octave higher. In *Strings and voices* a second voice goes along below the tune, on the nearest note of the chord that is at least three semitones away.

The quiet sections and the ending use the same tune. An opening may hint at it by playing only the idea, twice, without the ending. The last section leaves out the third phrase, so that the ending falls on the last chord.

More: [How the chords and melodies are made](chords-and-melodies.md#melodies). Code: [`melody.ts`](../src/songs/generate/melody.ts)

## Bass

The bass mainly plays the root of each chord. A song has one way of playing it, which stays the same throughout. At level 1 most of them only play long notes.

| Way of playing | What it does |
|---|---|
| **Long** | One note for each chord |
| **With the kick** | A note wherever the bass drum plays. This is twice as likely as the others in a band |
| **Octaves** | Jumps between a note and the same note an octave higher |
| **Walking** | Three notes in a bar, the last one a fifth up |
| **Off the beat** | Between the beats |
| **Three three two** | Notes in groups of three, three and two sixteenths |
| **Steady** | Even eighths |
| **Sequence** | Sixteenths from a pattern of eight steps, made of the root, the fifth and the octave |
| **Root and fifth**, **Dotted** | Two calm notes in a bar |

When the chord is about to change, the ways that play short notes often add one more. It is the note of the scale next to the new root, and it leads into it.

Code: [`parts.ts`](../src/songs/generate/parts.ts)

## Arpeggio, second sequence and bells

An **arpeggio** is a chord played one note at a time. The chord is spread over five notes from low to high, and a **figure** says in which order they are played. `0 2 4 3 1 3`, for example, starts with the lowest, then the third, then the highest.

There are nine figures, with three to sixteen notes. Many of them do not divide evenly into a bar. In 4/4, a figure of five notes starts at a different place in each bar, and it takes five bars until it lines up again. This keeps a repeating pattern from sounding like a loop. In half of the longer figures, one note is also left out.

The style decides how fast the notes come. In most styles without a kick there can also be a grid, such as `x..x..x.`, that places the notes like a fingerpicked guitar.

In *Sequences*, the bells play a **second sequence** higher up, with one note every three, five, six or seven sixteenths. The number never divides the bar, so it keeps shifting against the first. Two short patterns make a long one this way, without anything random happening.

In the other styles the **bells** play a few high notes far apart, more often going down than up. They keep clear of the tune.

Code: [`parts.ts`](../src/songs/generate/parts.ts)

## Keys, pad, drone and static

- The **keys** have three jobs. In quiet sections they play the tune alone, an octave lower, over a root and a fifth in the left hand. At the start they may only hint at it. Under a lead they answer: the generator looks for pauses in the tune of at least six sixteenths and puts up to three soft notes there.
- The **pad** holds the chords. If the next chord shares a note with the last one, that note is held and not played again.
- The **drone** holds one low note through the section. This is the home note, unless it would rub against one of the chords. Then it is the fifth. If that does not fit either, a familiar mood takes another note of its scale, and in the others the drone follows the bass.
- The **static** is quiet noise, like wind or a radio, in the background of the empty sections.

Code: [`parts.ts`](../src/songs/generate/parts.ts)

## Drums

Drum patterns are not generated note by note. Random hits rarely sound like a drummer, so whole grooves are written out and chance chooses one and varies the details.

A bar is drawn with one character for each sixteenth note, so there are sixteen in 4/4. `X` is a hard hit, `x` a normal one, `o` a soft one, `g` a ghost note, `O` an open hat, and a dot is silence. This is *Slow backbeat*:

```
          1 e & a 2 e & a 3 e & a 4 e & a
Kick      X . . . . . x . . . X . . . . .
Kick, 2nd X . . . . . x . . . X . . o . .
Snare     . . . . X . . . . . . . X . . .
Ghosts    . . . . . . . g . g . . . . . .
Hats      x . o . x . o . x . o . x . o .
```

There are fourteen grooves for 4/4 and 26 for the other time signatures. Some are only used above a certain tempo, because they drag when they are slow. The kick has two versions that take turns, so the pattern is two bars long. This is *Two two three*, in 7/8:

```
          1 e & a 2 e & a 3 e & a & a
Kick      X . . . . . . . X . . . . .
Kick, 2nd X . . . . . . . X . . . o .
Snare     . . . . X . . . . . . . X .
Ghosts    . . g . . . g . . . g . . .
Hats      x . o . x . o . x . o . o .
```

What is played depends on the level:

- **Level 1:** only a pulse. The kick on the one, something soft on the hats or a shaker, and a quiet backbeat in the second half.
- **Level 2:** the groove. Ghost notes and percussion join in the second half.
- **Level 3:** the groove with busier hats, ghost notes and percussion from the start, and often a small fill in the middle.

Now and then a kick is added or a hat left out, so that not all bars are the same. In some level 2 sections of the contrasting chords, the kick waits for four bars.

**The last bar** depends on what follows, which the drums can read in the plan. Before a loud section there is a fill. The hats stop for it, because a drummer has only two hands. From a quiet section into a loud one, a snare or tom roll grows over the bar. If something quiet follows, the drums stop two beats early, or one beat where the last one is longer than the others.

**Without a kick.** *Slow brass* has patterns for timpani and *Sequences* has some for a small rhythm box, four each in 4/4 and two in the other time signatures. They are drawn in the same way. Here the lines are added one by one: each has a level from which it plays.

Code: [`drums.ts`](../src/songs/generate/drums.ts), [`percussion.ts`](../src/songs/generate/percussion.ts)

## The less usual turns

With only the rules above, every song would be correct, and after some time predictable. So most songs also break a pattern in one to three places. About one song in six has none of these.

They are in four groups, and a song takes at most one from each, because two of the same group would get in each other's way:

| Group | Turns |
|---|---|
| Harmony | The last loud section and everything after it are one to three semitones higher, or one chord comes from outside the key |
| The loudest moment | Everything stops for the last one or two beats before it, or it starts without bass and drums |
| Time | Some sections have a second groove, or the tempo falls over the last two bars |
| Sound | The arpeggio stutters before a new section, the pitch wavers like on a worn tape, or the echoes are long |

Turns that need a drum kit are left out in the other styles, and *No beat* has neither the stop nor the stutter. Chords from outside the key only come in familiar moods, where they are heard as a surprise. A song with a tuning of its own cannot move to a higher key, because its tuning is built on one note.

Except for the borrowed chord, the second groove and the two that only change the effects, they are applied to patterns that are already finished.

Code: [`twists.ts`](../src/songs/generate/twists.ts)

## Making it less exact

Notes of the same loudness, exactly on time, sound mechanical. Three things are done at the end:

- **Loudness.** Every note becomes up to 6 steps louder or softer, on a scale of 127.
- **Timing.** About one in three notes of the lead and the keys starts one tick late. A tick is a sixth of a row, or about 30 milliseconds at 88 BPM. The other parts stay exact.
- **Swing.** About a third of the band songs play every second sixteenth late, by one tick, or in some slow songs by two.

The tracker shows the last two as the effect `D01` or `D02`.

Code: [`index.ts`](../src/songs/generate/index.ts)

## Instruments and volumes

There are nine roles: pad, bass, arpeggio, lead, keys, bells, drone, static and drums. Each has a list of presets that suit it. No preset is used for two roles in the same song, since the two parts would then be hard to tell apart.

Some knobs are turned a little away from the preset, such as the filter by up to 12%. The same preset is therefore not exactly the same in two songs.

The volumes are measured and not guessed. A script plays each sound in five songs, measures its loudness, and calculates the setting that brings it to the target for its role. This is why a different instrument does not upset the mix. Computers can measure loudness, but not whether something sounds good, so that part was left to a listener.

The kick is set to 80% of its preset. Car stereos and large speakers make low notes louder than laptops do, and over an hour of songs that was tiring.

Code: [`sounds.ts`](../src/songs/generate/sounds.ts), [`balance-sounds.ts`](../scripts/balance-sounds.ts)

## The title

There are eight kinds of titles: single words, invented words, Latin, Romance languages, other languages, proper names of stars, places and minerals, studio terms, and short phrases. The mood makes some kinds more likely, so *night* has more Latin and *chase* more studio terms. Some titles are only for slow or only for fast songs.

Invented words are a beginning and an end from two lists, such as *Vel* and *ora*. All of the combinations were looked up, to avoid words that mean something unfortunate in another language.

A new song must not share a word with the last twenty titles, apart from little ones such as *the*. If it does, another seed is tried.

Code: [`names.ts`](../src/songs/generate/names.ts)

## An example: song 25

These are the decisions for seed 25, made by version 4 of the generator. `npm run render-song -- 25 out.wav` writes it to a sound file.

| | |
|---|---|
| **Title** | Halandra, an invented word: *Hal* and *andra* |
| **Style and mood** | Band, *double harmonic* |
| **Key and time** | D♯, in 4/4 |
| **Tempo** | 96 BPM, no swing |
| **Turn** | A key change: the last loud sections and the ending are two semitones higher |
| **Sections** | Running, Theme, Other side, Still, Open, Open II, Afterwards |
| **Groove** | *Stumble*, where the second backbeat comes late |
| **Bass** | With the kick, and on the home note where possible |

**The scale** is D♯ E G G♯ A♯ B D. The notes it is known by are E, B and D. Each is a semitone away from D♯ or A♯, the two notes that feel most stable, and pulls towards them.

**The chords.** Each lasts two bars, so the four of them fill a section.

| | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| **Main** | D♯ | E with an added D | D♯ | D♯ |
| **Other** | G♯ minor | E | D♯ with an added G♯ | the same |
| **Ending** | D♯ | E | D♯ | D♯ |

The song is nearly always at home. The only real movement is to E, a semitone higher. This change is typical for the scale. Under G♯ minor the bass stays on D♯. Under E it cannot, as D♯ and E would rub.

The pad plays the main chords like this:

| Chord | Low | Middle | High |
|---|---|---|---|
| D♯ | D♯3 | A♯3 | G4 |
| E | D3 | G♯3 | E4 |
| D♯ | D♯3 | A♯3 | G4 |

From one chord to the next, no note moves by more than three semitones.

**The tune.** The rhythm starts off the beat, on the fourth sixteenth. The shape is `0 2 1 -1`: up two steps, down one, down two. The arrangement is the one with the silence.

| Bars | Phrase | Notes |
|---|---|---|
| 1–2 | The idea | A♯4 D♯5 A♯4 G4 |
| 3–4 | Silence | |
| 5–6 | The idea, meant to be higher | A♯4 D♯5 A♯4 G4 |
| 7–8 | Ending | G4 E4 D♯4 |

The third phrase asked for a higher place and still got the same notes, because the search found the higher versions worse. The rules often decide against the wish in this way. The ending goes through E, one of the special notes, and comes to rest on D♯, the home note.

The song has ornaments. In the first phrase, a very short E comes right before the D♯. In this song the lead sounds an octave lower than written here, because of its preset.

**The first bar** of the rhythm section shows how the parts share the plan. The bass plays where the kick does:

```
          1 e & a 2 e & a 3 e & a 4 e & a
Kick      X . . . . . x . . x . . . . . .
Bass      D♯. . . . . D♯. . D♯. . . . . .
Snare     . . . . X . . . . . . . . X . .
Arpeggio  D♯. . . A♯. G . A♯. G . D♯. . .
```

The arpeggio has a figure of six notes with the second one left out. It plays eighths, so it starts again after twelve sixteenths, on the four.

## Rolling one part again

A generated song remembers its **recipe**: the seed, and how often each part has been rolled again. The die next to the bass raises the number for the bass by one, and that number becomes part of the name of its dice. The bass gets new dice, and everyone else keeps theirs.

The generator then writes the whole song twice, before and after, and compares the two. Only the tracks of that part are copied into the open song. Changes made by hand in other parts stay. If fewer than 30% of the notes are different, the roll would hardly be noticed, and it tries again, up to twelve times.

**New band** works the same way for the sounds.

This has one consequence. If the generator is changed, the same seed gives another song, and a new bass might not fit the old chords. So each recipe also has the version of the generator. A song from an older version can still be played and edited, but it has no dice.

Code: [`reroll.ts`](../src/songs/generate/reroll.ts)

## How the rules are checked

The automatic tests write a large number of songs and look for mistakes in them. Among other things they check that:

- no two held notes rub against each other, measured in the tuning of the song
- every scale, tuning and time signature comes up, and every chord can be played in all twelve keys
- the tune has no leap of an octave or more
- every song lasts between two and four minutes
- every instrument is heard at some point
- only a band has a kick, and styles without drums have none
- the loudest section of each style plays without distortion
- the same seed still gives the same song

These tests find wrong notes. They cannot tell whether a song is good.

Code: [`generate.test.ts`](../tests/generate.test.ts), [`reroll.test.ts`](../tests/reroll.test.ts)

## What it cannot do

- It does not hear the result, and it does not learn from which songs are kept.
- Every section has eight bars and four chords, and a song keeps its scale and time signature from start to end.
- It knows scales from many traditions, but not how melodies move in them.
- The lists have an end. The number of possible songs is very large, but after many of them the grooves, forms and rhythms become familiar.
- The tune is decided by local rules, from one phrase to the next. There is no plan for the whole song beyond the form, and there are no words.

More variety mostly comes from longer lists. [The code guide](extending.md#the-song-generator) says where each one is.
