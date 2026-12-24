# Writing music

This guide starts from nothing and ends with a small loop you can build on. It is about the notes; what the knobs do is in [Synths, from the beginning](synth-basics.md). For a list of keys while you work, press `?` in the app.

- [The idea](#the-idea)
- [Your first loop](#your-first-loop)
- [Reading a cell](#reading-a-cell)
- [If you play drums](#if-you-play-drums)
- [Chords, note-offs and tracks](#chords-note-offs-and-tracks)
- [Effects, with examples](#effects-with-examples)
- [Building a song](#building-a-song)
- [Start from a surprise](#start-from-a-surprise)
- [Mixing](#mixing)
- [Keys](#keys)

## The idea

Think of sheet music turned on its side. Time runs down the page instead of across it, and every line is one short moment. You write a note on the line where it should start. When the song plays, a yellow line walks down the page and plays what it meets.

| Word | Meaning |
|---|---|
| **Instrument** | One synth or drum kit with its own sound. Listed on the left. |
| **Track** | A column. It plays one note at a time, from any instrument. |
| **Row** | A moment in time. With 4 rows per beat, each is a sixteenth note. |
| **Pattern** | A block of rows, such as a verse. 64 rows are four bars. |
| **Song order** | The list of patterns to play, one after another. A pattern can appear many times. |

Numbers in a tracker look odd at first. They are **hexadecimal**: they count `0`–`9` and then `A`–`F` before they need a second digit, so `A` is ten, `F` is fifteen and `10` is sixteen. Trackers have done this since the 80s, because it lets every value fit in two characters.

It also suits music in four. A bar is sixteen rows, so bars start on `00`, `10`, `20` and `30`, and the four beats of the first one are `00`, `04`, `08` and `0C`. You never have to calculate anything: remember those four, and that bigger is more.

## Your first loop

![Typing a bass line in edit mode, then playing it](images/writing.gif)

1. Click **New**. You get an empty pattern and four instruments: a pad (a soft, long sound for chords), a bass, a short bright sound for arpeggios (chords played one note at a time), and drums.
2. Click **Rhythm 78** in the instrument list, then the first cell of Track 1.
3. Press **Esc** for edit mode. The cursor turns red, and keys now write notes.
4. Press **Shift + ]** three times, to move down 4 rows after each note.
5. Press `Z` four times. That is a kick on every beat.
6. Click the first cell of Track 2 and try the other drums: `X` is a snare, `C` a closed hat, `G` an open one, `S` the rim.
7. Press **Enter** to hear the pattern, looping. **Space** stops it.
8. Now choose **Bedrock Bass**, press `[` twice for a lower octave, click Track 3 and play a line.

Here is one to copy, two bars in D minor. Anything not shown is empty. `C-4 03` means the note C in octave 4 on instrument 03, the drums, where C is the kick, D the snare, E the closed hat and F# the open one. The third number, where there is one, is how hard it is played:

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

Set **Rows** to 32 so it loops after two bars.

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
- `===` is a **note-off**, like lifting your finger from the key. The note then fades at the speed set by its release, the **R** knob.

## If you play drums

You already know this grid: it is the one you count.

| Counted | 1 | e | & | a | 2 | e | & | a | 3 | e | & | a | 4 | e | & | a |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **Row** | 00 | 01 | 02 | 03 | 04 | 05 | 06 | 07 | 08 | 09 | 0A | 0B | 0C | 0D | 0E | 0F |

- A plain **backbeat** is a kick on `00` and `08`, a snare on `04` and `0C`, and a hat on every second row.
- For **ghost notes**, write snares with a low volume, about `18` to `28`, between the loud ones. With every sound but **Machine**, soft hits are darker too, as on a real drum.
- Vary the volume of the hats. Nothing sounds more like a machine than sixteen equal ones.
- For a **roll**, use `R`: `R03` splits a row in two, `R02` in three.
- To play **behind the beat**, use `D`. `D01` is a sixth of a sixteenth late, about 20 ms at 120 BPM. `D02` on every second sixteenth is a **swing**.
- For a **flam**, put a soft snare on one track and a loud one with `D01` on the track beside it.
- A track plays one thing at a time, so give the kick and snare one track and the hats another. A closed hat still chokes an open one, as your foot would.

## Chords, note-offs and tracks

A track plays one note at a time, and a new note releases the one before it. So:

- For a **chord**, put its notes side by side on neighbouring tracks.
- To let a note **ring over** the next one, write them on different tracks.
- For **silence**, write `===`. Without it, a sound that holds, such as a pad, goes on for ever, even into the next pattern. Drums and plucks end by themselves.

## Effects, with examples

An effect is a letter and a two-digit value, written in the last column of a cell. It bends, slides or repeats the note. You can write whole songs without any.

Many of them count in **ticks**. A row is divided into six, so a tick is a very short moment, about 20 ms at 120 BPM.

| | Effect | Value |
|---|---|---|
| `0xy` | Arpeggio | Jumps between the note, x semitones above it and y above it, a tick each |
| `1xx` / `2xx` | Slide up / down | xx/16 of a semitone per tick |
| `Gxx` | Glide | Slides to this note over xx ticks, without striking it again |
| `Cxx` | Cutoff | Opens or closes the filter: `80` leaves it alone, `00` is much darker, `FF` much brighter |
| `Qxx` | Resonance | Makes the filter ring, `00` not at all to `FF` most |
| `Mxx` | Mod wheel | Adds vibrato, as the wheel beside the keys of a synth does |
| `Pxx` | Pan | `00` left, `80` centre, `FF` right |
| `Dxx` | Delay | Starts the note xx ticks late (1 to 5) |
| `Kxx` | Cut | Lets the note go after xx ticks |
| `Rxx` | Retrigger | Strikes the note again every xx ticks |
| `Fxx` | Tempo | Sets the tempo to xx BPM, in hex: `50` is 80, `78` is 120 |

**C, Q, M and P act on the whole instrument** and stay until you change them or the song stops. The others belong to one note or row.

Some that come up often:

```
A slow filter sweep        A bass that slides       A drum roll          A lazy hat
00  D-4 02 64 C60          00  D-2 01 74            0C  D-4 03 40 R03    02  E-4 03 40 D01
10  ··· 02 ·· C70          04  D-3 01 60 G03        0D  D-4 03 50 R03    06  E-4 03 3A D01
20  ··· 02 ·· C80          08  A-2 01 60 G03        0E  D-4 03 60 R02    0A  E-4 03 42 D01
30  ··· 02 ·· C98                                   0F  D-4 03 70 R02
```

`037` is a minor chord squeezed into one track, and `047` a major one. Old game consoles could only play a few notes at once and used this trick all the time, so it is the sound of their music.

### A chord that plays itself

For a real arpeggio, let the synth do it. Pick *Night Train*, or switch **Arpeggio** on for any synth, and write a chord across a few tracks:

```
00  C-4 02 64   E-4 02 64   G-4 02 64
10  A-3 02 64   C-4 02 64   E-4 02 64
20  ===         ===         ===
```

It runs through each chord from its lowest note until the next one comes, and stops at `===`. The steps follow the beat, whatever the tempo.

## Building a song

- **Clone** copies the pattern you are in and puts the copy next in the song order. Change it a little and you have a second verse.
- **+ Add slot** repeats a pattern. Point at a slot and use − and + to change which pattern it plays.
- Press ▶ on any part in the song order to play from there, also while the song plays. Clicking the part itself opens it and switches **Follow** off, so you can work on one part while another sounds.
- ⟲ in the top bar loops the current pattern while you work on it. **Shift + Space** starts from the cursor.
- **M** on a track mutes it. **S** plays it solo, with the others silent. The mixer has the same buttons for each instrument, whichever tracks it is on. A note sounds if both its track and its instrument are on.
- **Alt + ↑ ↓** changes instrument without leaving the grid.

To see how a finished song is put together, open one from the demo tape under **Songs**, solo a track, or an instrument in the mixer, and follow it. Your own song stays as it is, and **Back to** returns you to it. Things worth looking for:

- In *First Light*, the arpeggio has a `C` command every bar, which opens its filter bit by bit. That slow brightening is most of what makes the song build.
- In *Nobody's Frequency*, the arpeggio repeats every five notes against a four-beat bar, so it never lands the same way twice.
- In *Something Moves*, the fight is written in double time at the same tempo: only the drums and bass move twice as often.

## Start from a surprise

An empty grid can be the hardest part. **Songs → Surprise me** writes a complete song by chance. If one has something, press **Keep it** and make it yours.

**Non-stop**, next to it, plays one such song after the other until you hear something you like. It switches itself off when you start to change a song.

A die next to an instrument, in the list and in the mixer, rolls its part again:

| Die on | Rolls |
|---|---|
| **Drums** | Another groove, with its own fills |
| **Bass** | Another way to move: long notes, octaves, walking, or together with the kick |
| **Arpeggio** | Another figure, and maybe another speed |
| **Lead** | Another tune. The keys and bells play it too in places, so they get it as well |
| **Keys** | Other answers in the gaps of the tune |
| **Bells** | Other notes in the part before the tune comes in |

The pad, the drone and the static hold the chords, so they have none. **New band** changes every sound and no notes, except that a lead may move by an octave to where it sounds best.

- Everything stays in key, because every part follows the same chords.
- A roll replaces only that part, in all the patterns the song came with. What you changed in the other parts stays, and so do patterns you added. **Undo** brings the old part back.
- If the bass plays with the kick and you roll the drums, roll the bass afterwards. It then listens to the new kick.
- If you change the key or the chords yourself, new parts still follow the old ones.
- Songs you wrote yourself have no dice: Afterglow does not know their chords.

## Mixing

Mixing is deciding how loud everything is, and how far away.

- Set levels with the faders in the mixer (**F3**), not with cell volumes. Volume in a cell changes how hard a note is played, which also changes its tone.
- Keep the **bass and kick dry**, which means without echo and with hardly any reverb. They hold the song still while everything else floats.
- Turn up **Reverb** on pads and melodies. They all go to the **same hall**. Sharing a room is what makes separate sounds feel like one place.
- If the master meters sit near the top, turn instruments down rather than the master. The more goes in, the harder the tape is pushed, and the thicker it all gets.
- Too clean? Raise **Vintage** on an instrument, or **Age** and **Tape** on the master.

## Keys

| Key | Does |
|---|---|
| Space | Play or stop. With Shift, play from the cursor |
| Enter | Play the pattern from the cursor |
| Esc | Edit mode on or off, or drop the selection |
| `Z S X D C V G B H N J M` | One octave of notes, from C |
| `Q 2 W 3 E R 5 T 6 Y 7 U` | The next octave |
| `1` or `` ` `` | Note-off |
| `[` `]` | Octave down, up. With Shift, the step size |
| `0`–`9`, `A`–`F` | Instrument, volume and effect values |
| Arrows, Tab, Page Up, Page Down, Home, End | Move |
| Shift + arrows, or drag | Select a block |
| ⌘/Ctrl + A, C, X, V | Select all, copy, cut, paste |
| ⌘/Ctrl + ↑ ↓ | Transpose by a semitone. With Shift, an octave |
| Delete, Backspace | Clear the field. With Shift, the whole cell |
| Insert | Push the track down one row |
| Alt + ↑ ↓ | Previous, next instrument |
| ⌘/Ctrl + Z, Shift + ⌘/Ctrl + Z | Undo, redo |
| ⌘/Ctrl + S | Save the song as a file |
| F1, F2, F3 | Tracker, synth, mixer |
