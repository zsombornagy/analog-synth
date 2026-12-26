# Writing music

This guide explains how music is written in the tracker, and ends with mixing. What the knobs do is explained in [Synths, from the beginning](synth-basics.md). The app has a list of keys under `?`.

- [The idea](#the-idea)
- [A first loop](#a-first-loop)
- [Reading a cell](#reading-a-cell)
- [Drum patterns](#drum-patterns)
- [Chords, note-offs and tracks](#chords-note-offs-and-tracks)
- [Effects, with examples](#effects-with-examples)
- [Building a song](#building-a-song)
- [Other time signatures and tunings](#other-time-signatures-and-tunings)
- [Generated songs](#generated-songs)
- [Mixing](#mixing)
- [Keys](#keys)

## The idea

A tracker is similar to sheet music, but time runs down the page instead of across it. Every line is one short moment, and a note is written on the line where it starts. When the song plays, a yellow line moves down and the notes on it are played.

| Word | Meaning |
|---|---|
| **Instrument** | One synth or drum kit with its own sound. Listed on the left. |
| **Track** | A column. It plays one note at a time, from any instrument. |
| **Row** | A moment in time. With 4 rows per beat, each is a sixteenth note. |
| **Pattern** | A block of rows, such as a verse. 64 rows are four bars. |
| **Song order** | The list of patterns to play, one after another. A pattern can appear many times. |

The numbers in a tracker are **hexadecimal**. They count `0`–`9` and then `A`–`F` before a second digit is needed, so `A` is ten, `F` is fifteen and `10` is sixteen. Trackers have used this since the 80s, because every value then fits in two characters.

It also suits music in 4/4, where a bar has four beats. A bar is then sixteen rows, so bars start on `00`, `10`, `20` and `30`, and the four beats of the first bar are `00`, `04`, `08` and `0C`.

## A first loop

![Typing a bass line in edit mode, then playing it](images/writing.gif)

These are the steps for a simple beat:

1. **New** creates an empty pattern and four instruments: a pad (a soft, long sound for chords), a bass, a short sound for arpeggios (chords played one note at a time), and drums.
2. A click on **Rhythm 78** in the instrument list selects the drums, and a click on the first cell of Track 1 places the cursor.
3. **Esc** switches edit mode on. The cursor turns red, and the keys now write notes.
4. **Shift + ]**, pressed three times, sets the step to 4, so the cursor moves down 4 rows after each note.
5. `Z` pressed four times writes a kick on every beat.
6. The other drums go on Track 2: `X` is the snare, `C` the closed hat, `G` the open hat and `S` the rim.
7. **Enter** plays the pattern in a loop, and **Space** stops it.
8. For a bass line, **Bedrock Bass** is selected in the list. `[` lowers the octave, and the notes go on Track 3.

The following example has two bars in D minor. Cells that are not shown are empty. `C-4 03` means the note C in octave 4 on instrument 03, the drums, where C is the kick, D the snare, E the closed hat and F# the open one. The third number, where there is one, is the volume:

```
row   Track 1 (drums)   Track 2 (drums)   Track 3 (bass)
00    C-4 03            E-4 03 40         D-2 01
04    C-4 03            E-4 03 40
06                                        D-2 01 50
08    D-4 03            E-4 03 40         A-2 01
0C    C-4 03            F#4 03 40         ===
10    C-4 03            E-4 03 40         A#1 01
14    C-4 03            E-4 03 40
16                                        A#1 01 50
18    D-4 03            E-4 03 40         F-2 01
1C    C-4 03            F#4 03 40         ===
```

With **Rows** set to 32 it loops after two bars.

## Reading a cell

```
C-4 02 64 C80
│   │  │  └── effect: C, with the value 80
│   │  └───── volume: 00 silent to 7F loudest
│   └──────── instrument: 02 in the list
└──────────── note: C in octave 4, which is middle C
```

- An empty **instrument** means the one used before on this track.
- An empty **volume** plays at `64`. A volume without a note changes the note that is sounding.
- `===` is a **note-off**, which releases the key. The note then fades at the speed set by the release, the **R** knob.

## Drum patterns

The rows of a bar correspond to counted sixteenth notes:

| Counted | 1 | e | & | a | 2 | e | & | a | 3 | e | & | a | 4 | e | & | a |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Row** | 00 | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 0A | 0B | 0C | 0D | 0E | 0F |

- A plain **backbeat** is a kick on `00` and `08`, a snare on `04` and `0C`, and a hat on every second row.
- **Ghost notes** are snares with a low volume, about `18` to `28`, between the loud ones. With every sound except **Machine**, soft hits are also darker, as on a real drum.
- Hats sound less mechanical when their volume varies.
- A **roll** is written with `R`: `R03` splits a row in two, `R02` in three.
- `D` plays a note **behind the beat**. `D01` is a sixth of a sixteenth late, about 20 ms at 120 BPM. `D02` on every second sixteenth is a **swing**.
- A **flam** is a soft snare on one track and a loud one with `D01` on the track next to it.
- A track plays one note at a time, so kick and snare usually share one track and the hats have another. A closed hat stops an open one, also from another track.

## Chords, note-offs and tracks

A track plays one note at a time, and a new note releases the one before it. This has three consequences:

- The notes of a **chord** are written next to each other on several tracks.
- Notes that should **overlap** are written on different tracks.
- A sound that holds, such as a pad, continues until `===` or another note, even into the next pattern. Drums and plucks end by themselves.

## Effects, with examples

An effect is a letter and a two-digit value, written in the last column of a cell. It bends, slides or repeats the note. Effects are optional.

Many of them count in **ticks**. A row is divided into six, so a tick is a very short moment, about 20 ms at 120 BPM.

| | Effect | Value |
|---|---|---|
| `0xy` | Arpeggio | Jumps between the note, x semitones above it and y above it, a tick each |
| `1xx` / `2xx` | Slide up / down | xx/16 of a semitone per tick |
| `Gxx` | Glide | Slides to this note over xx ticks, without striking it again |
| `Cxx` | Cutoff | Opens or closes the filter: `80` leaves it alone, `00` is much darker, `FF` much brighter |
| `Qxx` | Resonance | Makes the filter ring more than its knob says: `00` leaves it alone, `FF` is the most |
| `Mxx` | Mod wheel | Adds vibrato, as the wheel beside the keys of a synth does |
| `Pxx` | Pan | `00` left, `80` centre, `FF` right |
| `Exx` `Xxx` `Yxx` `Zxx` | Own knob | Turns a knob of your choice, `00` lowest to `FF` highest. See [below](#knobs-of-your-choice) |
| `Dxx` | Delay | Starts the note xx ticks late (1 to 5) |
| `Kxx` | Cut | Lets the note go after xx ticks |
| `Rxx` | Retrigger | Strikes the note again every xx ticks |
| `Fxx` | Tempo | Sets the tempo to xx BPM, in hex: `50` is 80, `78` is 120 |

**C, Q, M, P and the four for your own knobs act on the whole instrument** and stay until they are changed or the song stops. The others belong to one note or row.

C, Q and M are added to what the knob is set to, so the knob still works while the song plays. P and the four own knobs take the place of the knob until the song stops. The drums do not follow C, Q and M, which are for the synths, but have knobs for E, X, Y and Z.

A cell has room for one effect. A second one for the same instrument can go in an empty track, in a cell with the number of the instrument and no note.

Some common uses:

```
A slow filter sweep        A bass that slides       A drum roll          A lazy hat
00  D-4 02 64 C60          00  D-2 01 74            0C  D-4 03 40 R03    02  E-4 03 40 D01
10  ··· 02 ·· C70          04  D-3 01 60 G03        0D  D-4 03 50 R03    06  E-4 03 3A D01
20  ··· 02 ·· C80          08  A-2 01 60 G03        0E  D-4 03 60 R02    0A  E-4 03 42 D01
30  ··· 02 ·· C98                                   0F  D-4 03 70 R02
```

`037` is a minor chord squeezed into one track, and `047` a major one. Old game consoles could only play a few notes at once and often used this technique, so it is typical of their music.

### Filling values

A value stays until the next one, so a slow change is a row of small steps. They do not have to be typed one by one:

1. Type the first value, such as `C40`, and further down the last one, such as `CFF`.
2. Select the rows from the first to the last, by dragging or with **Shift** and a click.
3. Press **⌘/Ctrl + I**, or **Fill** above the pattern.

```
Before                     After
00  D-4 02 64 C40          00  D-4 02 64 C40
01  ··· ·· ·· ···          01  ··· ·· ·· C50
02  ··· ·· ·· ···          02  ··· ·· ·· C60
03  ··· ·· ·· ···          03  ··· ·· ·· C70
04  ··· ·· ·· C80          04  ··· ·· ·· C80
```

- This works for the effects that stay: C, Q, M, P, F and the four own knobs. Both ends need the same effect.
- Notes and other effects are not changed. A row that has another effect already is left out.
- A selection can have more than two values, for example up and down again. Every gap is filled by itself.
- Two effects that change over the same rows need a track each, because a cell has room for one. The second can go in an empty track, with the number of the instrument in its first and last row.
- With the cursor in the volume column, the volumes are filled instead. A held note gets louder or quieter this way, if its sound follows the volume. On drums only the strokes get a volume, for example for a roll that gets louder.
- Only free rows are written, so filling again does not change anything. A click on **Fill** with **Shift** replaces the values between the first and the last with even steps, for example after one of the two was changed.
- More rows between two values make smaller steps, which sound smoother.
- One **Undo** takes back the whole fill.

### Knobs of your choice

E, X, Y and Z have no fixed meaning. For each instrument, **Knobs for the song** on the Synth page sets which knob each of them turns. This can be any knob of the machine that turns smoothly, and also the volume, the echo and the reverb. The letter then shows beside the knob. The four are separate for every instrument, so E can be the drive of a bass and the snare's decay on the drums.

`E00` is the lowest setting of the knob, `E80` about the middle, and `EFF` the highest. The knob stays there until the next `E`, or until the song stops. After that it is back where it was set by hand.

Two examples:

```
More echo at the end of a line       A snare that gets longer
E is Echo, on the lead               X is the snare's Decay, on the drums
00  D-4 03 64 E20                    04  D-4 04 60 X40
08  F-4 03 ·· ···                    0C  D-4 04 60 X60
0C  A-4 03 ·· EC0                    14  D-4 04 60 X90
10  ··· 03 ·· E20                    1C  D-4 04 60 XC0
```

Some knobs only matter when a note starts, such as the attack or the sounds of the drums, so the command goes in the same row as the note. When the instrument is switched to another machine that does not have the knob, the command does nothing until it is switched back or another knob is chosen.

### The arpeggiator

A synth can also play the arpeggio itself. The preset *Night Train* does this, and **Arpeggio** can be switched on for any synth. The chord is written across several tracks:

```
00  C-4 02 64   E-4 02 64   G-4 02 64
10  A-3 02 64   C-4 02 64   E-4 02 64
20  ===         ===         ===
```

The synth plays the notes of the chord one after another, starting with the lowest, until the next chord or `===`. The steps follow the beat, whatever the tempo.

## Recording

Notes can also be recorded while the song plays, on the computer keyboard or a MIDI keyboard:

1. Put the cursor in the track for the notes.
2. Start the song with **Space**. With ⟲ in the top bar, the current pattern plays over and over.
3. Switch edit mode on with **Esc** or the round button beside ⟲, which turns red and blinks. **Follow** has to be on too, which it normally is.
4. Play. A red frame in the row that plays shows where the notes go.

A click on the round button with **Shift** starts the song and records from the first row.

If edit mode is on when a song is started, it goes off, so that playing along does not write into the song by accident. It comes back when the song stops.

Some details:

- A note goes to the nearest row, so the timing of a recording is exact to a row. It ends with `===` in the row where the key was let go. Drums end by themselves.
- What is already on the track stays until a new note takes its place. In a loop, a part can be built up in several rounds. If a drum falls on the same row as another one, it goes to another track. A chord takes the place of the one that was recorded there in an earlier round.
- The notes of a chord need a track each. The first goes to the track with the cursor, and the others to tracks with the same instrument, or to empty ones.
- A MIDI keyboard that plays [another instrument](../README.md#a-midi-keyboard) is recorded on a track that has this instrument already, or on an empty one.
- A track counts as free when nothing sounds there. If there is none, the note sounds but is not written, and the line at the bottom says so.
- **⌘/Ctrl + Z** takes back the whole recording, up to when the song was stopped.

Volumes, instrument numbers, effects and the movements of knobs are not recorded. A knob that is turned changes the sound of its instrument in the whole song. Recording only works on the Tracker page, and pauses while another page is open. With the cursor in one of those columns, typing changes the cell at the cursor, also while the song plays.

With **Follow** off, notes are written at the cursor, one step after the other, also while the song plays.

## Building a song

- **Clone** copies the current pattern and adds the copy after it in the song order. With small changes it can become a second verse.
- **+ Add slot** repeats a pattern. The − and + buttons on a slot change which pattern it plays.
- Dragging a part in the song order with the mouse moves it to another place.
- ▶ on a part in the song order plays the song from there, also while it is playing. A click on the part itself opens it and switches **Follow** off, so that it stays open while the song goes on.
- ⟲ in the top bar loops the current pattern. **Shift + Space** plays from the cursor.
- **M** on a track mutes it. **S** plays it alone. The mixer has the same buttons for each instrument, whichever tracks it is on. A note is heard if both its track and its instrument are on.
- **Alt + ↑ ↓** changes the instrument without leaving the grid.

The demo songs under **Songs** show how a finished song is built. Single tracks or instruments can be heard alone with **S**. The song that was open before is not changed, and **Back to** returns to it. Some details:

- In *First Light*, the arpeggio has a `C` command in every bar, which opens its filter step by step. The sound gets brighter over time, and this makes the song build up.
- In *Nobody's Frequency*, the arpeggio repeats every five notes in a bar of four beats, so it starts at a different place in each bar.
- In *Something Moves*, the middle part is in double time at the same tempo. The drums and the bass play twice as many notes.
- The cassette **Classics** has well-known pieces, which makes it easier to compare the tracks with what is heard. [The classical pieces](classics.md) says what to listen for.

## Other time signatures and tunings

Both are in the mixer (**F3**), under **Song**.

**Time signature** says how many beats a bar has. The tracker then draws its lines at the right rows, and nothing else changes: the sound depends only on the notes. It helps to give the pattern a number of rows that is a whole number of bars. These are the numbers with 4 rows per beat:

| Time | Rows in a bar | Rows for 4 bars | Beats start on |
|---|---|---|---|
| **4/4** | 16 | 64 | `00` `04` `08` `0C` |
| **3/4** | 12 | 48 | `00` `04` `08` |
| **6/8** | 12 | 48 | `00` `06` |
| **5/4** | 20 | 80 | `00` `04` `08` `0C` `10` |
| **7/8** | 14 | 56 | `00` `04` `08`, and the last beat has six rows |
| **9/8** | 18 | 72 | `00` `04` `08` `0C`, and the last beat has six rows |

With some other numbers of rows per beat, such as 3 in 7/8, a bar would end between two rows. The lines are then drawn as in 4/4.

**Tuning** moves the twelve keys a little up or down, for music with notes that a piano does not have. The list next to it is the key that the tuning is built on, which is usually the first note of the scale. In *Rast* on D, for example, the notes F♯ and C♯ are a quarter of a tone lower than on a piano. They are played with the same keys and written in the same way. All synths of the song follow the tuning, and the drums do not.

| Tuning | Where it is from |
|---|---|
| **Piano** | The usual one, with twelve equal steps |
| **Rast**, **Bayati** | Arabic music, with notes halfway between two keys |
| **Slendro**, **Pelog** | Javanese music. The scales are C D F G B♭ and C D♭ E♭ G A♭, if built on C |
| **Overtones** | The tones that a string or a horn has by nature. The scale is C D E F♯ G A♭ B♭ |
| **Blue** | Pure intervals, with the low third and seventh of the blues |
| **Seven equal steps** | Close to Thai music. The scale is C D E♭ F G A B♭ |
| **Pure** | Chords without the slight wavering that they have on a piano. This works in one key only |

[How the generated songs are made](generated-songs.md#notes-between-the-keys) has the exact numbers.

## Generated songs

**Songs → Surprise me** generates a complete song. **Keep it** saves it, and it can then be edited like any other song. **Non-stop**, also on the first page, plays generated songs one after another on a screen made for listening. **Tracker** on that screen shows the song in the tracker while it plays on. Non-stop switches itself off when a song is changed. [How the generated songs are made](generated-songs.md) explains every step in detail.

There are five styles. The list next to the two buttons chooses one of them, or all that have no kick drum. The browser remembers the choice.

| Style | What it is like | Drums |
|---|---|---|
| **Band** | A bass line, an arpeggio and a tune over a drummer, in many tempos | A full kit |
| **Slow brass** | Broad brass tunes over strings, at 60 to 74 beats per minute. Inspired by Vangelis | Timpani and cymbals, no kick |
| **Sequences** | Short patterns that repeat and interlock. A second one has another length, such as three or five steps, so it keeps shifting against the first. Inspired by Jean-Michel Jarre | A small rhythm box, no kick |
| **Strings and voices** | Plucked chords and long bass notes, with a tune that a second voice joins from below. Inspired by Enya | None |
| **No beat** | Slow pads, a few single notes and a quiet tune | None |

A song also gets one of 27 scales and one of six time signatures. The screen for listening shows both next to the style, such as *Bayati on D · 7/8*. There are three groups of scales:

- **Familiar:** major, minor and four others that much of pop music uses. About one song in five.
- **Modal:** scales with a strong character of their own, such as Phrygian dominant, Hungarian minor or the Japanese Hirajoshi. The chords change little, and the tune shows the scale. About half of the songs.
- **Microtonal:** scales with notes between the keys of a piano, such as the Arabic Rast or the Javanese Slendro. About one song in three.

[Key, scale and mood](generated-songs.md#key-scale-and-mood) lists all of them. Most songs also have one to three less usual turns:

| Turn | What happens |
|---|---|
| **Key change** | The last big part and the ending are one to three semitones higher. Not in microtonal songs |
| **Borrowed chord** | One chord comes from outside the key. Only in the familiar scales |
| **Stop** | Everything is silent for the last one or two beats before the loudest part |
| **Late drums** | The loudest part starts without bass and drums, which come in two bars later |
| **Two grooves** | Some parts have another drum pattern |
| **Slow ending** | The tempo falls over the last two bars |
| **Stutter** | The arpeggio repeats its notes quickly before a new part |
| **Worn tape** | The pitch wavers more, as on an old tape |
| **Long echoes** | The echoes last longer and overlap |

The die next to an instrument, in the list and in the mixer, generates its part again:

| Die on | New part |
|---|---|
| **Drums** | Another groove, with its own fills. Songs without drums do not have this die |
| **Bass** | Another way of playing that fits the style, such as long notes, octaves, a walking bass, or the rhythm of the kick |
| **Arpeggio** | Another figure, and maybe another speed |
| **Lead** | Another tune. The keys and bells also play it in places, or choose notes that go with it, so they change too |
| **Keys** | Other answers in the gaps of the tune |
| **Bells** | Other notes in the part before the tune comes in |

The pad, the drone and the static have no die, because they play the chords. **New band** changes the sounds of all instruments and keeps the notes. Only the lead may move by an octave, if the new sound needs it.

- A new part follows the same chords as the others, so it is in the same key.
- It replaces only that instrument's notes, in the patterns the song came with. Changes to other parts and added patterns stay. **Undo** restores the old part.
- A bass that follows the kick does not change when the drums do. It follows the new kick after its own die is used.
- If the chords of the song are changed by hand, new parts still follow the original chords.
- Other songs have no dice, because Afterglow does not know their chords.

## Mixing

Mixing sets how loud each instrument is and how close or distant it sounds.

- Levels are set with the faders in the mixer (**F3**). The volume in a cell is different: it is how hard a note is played, which also changes its tone.
- **Bass and kick** are usually kept dry, without echo and with very little reverb. Low notes with a lot of reverb make a mix unclear.
- Pads and melodies usually have more **Reverb**. All instruments use the same hall, which makes them sound as if they were in one room.
- When the master meters are close to the top, lowering the instruments works better than lowering the master. The tape effect depends on the level that goes into it, so a louder mix is also more saturated.
- **Vintage** on an instrument, and **Age** and **Tape** on the master, make the sound less clean.

## Keys

| Key | Does |
|---|---|
| Space | Play or stop. With Shift, play from the cursor |
| Enter | Play the pattern from the cursor |
| Esc | Edit mode on or off, or drop the selection. It goes off by itself while a song plays |
| `Z S X D C V G B H N J M` | One octave of notes, from C |
| `Q 2 W 3 E R 5 T 6 Y 7 U` | The next octave |
| `1` or `` ` `` | Note-off |
| `[` `]` | Octave down, up. With Shift, the step size |
| `0`–`9`, `A`–`F` | Instrument, volume and effect values |
| Arrows, Tab, Page Up, Page Down, Home, End | Move |
| Shift + arrows, Page Up, Page Down, Home or End, or drag | Select a block |
| ⌘/Ctrl + A | Select the track. Pressed again, it selects the whole pattern |
| ⌘/Ctrl + C, X, V | Copy, cut, paste |
| ⌘/Ctrl + I | [Fill](#filling-values) the rows between the values of the selection |
| ⌘/Ctrl + ↑ ↓ | Transpose by a semitone. With Shift, an octave |
| Delete, Backspace | Clear the field. With Shift, the whole cell |
| Insert | Push the track down one row |
| Alt + ↑ ↓ | Previous, next instrument |
| ⌘/Ctrl + Z, Shift + ⌘/Ctrl + Z | Undo, redo |
| ⌘/Ctrl + S | Save the song as a file |
| F1, F2, F3 | Tracker, synth, mixer |
