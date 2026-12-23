# Writing music

This guide starts from nothing and ends with a small loop you can build on. For a list of keys while you work, press `?` in the app.

- [The idea](#the-idea)
- [Your first loop](#your-first-loop)
- [Reading a cell](#reading-a-cell)
- [Chords, note-offs and tracks](#chords-note-offs-and-tracks)
- [Effects, with examples](#effects-with-examples)
- [Building a song](#building-a-song)
- [Mixing](#mixing)
- [Keys](#keys)

## The idea

| Word | Meaning |
|---|---|
| **Instrument** | One synth or drum kit with its own sound. Listed on the left. |
| **Track** | A column. It plays one note at a time, from any instrument. |
| **Row** | A moment in time. With 4 rows per beat, each is a sixteenth note. |
| **Pattern** | A block of rows, such as a verse. 64 rows are four bars. |
| **Song order** | The list of patterns to play, one after another. A pattern can appear many times. |

Numbers in a tracker are **hexadecimal**: they count `0`–`9` then `A`–`F`, so `10` is sixteen. It means every value fits in two characters. Rows are numbered this way too, so beats fall on `00`, `04`, `08`, `0C`, and bars on `00`, `10`, `20`, `30`.

## Your first loop

![Typing a bass line in edit mode, then playing it](images/writing.gif)

1. Click **New**. You get an empty pattern and four instruments: a pad, a bass, an arpeggio and drums.
2. Click **Rhythm 78** in the instrument list, then the first cell of Track 1.
3. Press **Esc** for edit mode. The cursor turns red, and keys now write notes.
4. Press **Shift + ]** three times, to move down 4 rows after each note.
5. Press `Z` four times. That is a kick on every beat.
6. Click the first cell of Track 2 and try the other drums: `X` is a snare, `C` a hat, `S` a rim shot.
7. Press **Enter** to hear the pattern, looping. **Space** stops it.
8. Now choose **Bedrock Bass**, press `[` twice for a lower octave, click Track 3 and play a line.

Here is one to copy, two bars in D minor. Anything not shown is empty:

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
- `===` is a **note-off**: it lets the note go, and it fades at the speed of its release.

## Chords, note-offs and tracks

A track plays one note at a time, and a new note releases the one before it. So:

- For a **chord**, put its notes side by side on neighbouring tracks.
- To let a note **ring over** the next one, write them on different tracks.
- For **silence**, write `===`. Without it, a note with a long sustain keeps sounding, even into the next pattern.

## Effects, with examples

A row is divided into six **ticks**, and effects work on ticks.

| | Effect | Value |
|---|---|---|
| `0xy` | Arpeggio | Cycles the note, +x and +y semitones, every tick |
| `1xx` / `2xx` | Slide up / down | xx/16 of a semitone per tick |
| `Gxx` | Glide | Slides to this note over xx ticks, without striking it again |
| `Cxx` | Cutoff | `80` as the sound is, `00` four octaves darker, `FF` four brighter |
| `Qxx` | Resonance | Adds resonance, `00` none to `FF` most |
| `Mxx` | Mod wheel | Adds vibrato |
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

`037` is a minor chord squeezed into one track, and `047` a major one: the sound of old game music.

## Building a song

- **Clone** copies the pattern you are in and puts the copy next in the song order. Change it a little and you have a second verse.
- **+ Add slot** repeats a pattern. Scroll on a slot to change which pattern it plays.
- ⟲ in the top bar loops the current pattern while you work on it. **Shift + Space** starts from the cursor.
- **M** and **S** on each track mute and solo it.
- **Alt + ↑ ↓** changes instrument without leaving the grid.

To see how a finished song is put together, open one under **Demos**, solo a track and follow it. Things worth looking for:

- In *First Light*, look at row `00` of the first pattern. The opening hit is kick, cymbal, scrap metal, bass, drone, brass and pad on the same row. The next hits fall on the notes of the brass line, which is what makes them sound like one player.
- *First Light* has no steady beat. The **Drums** track lands with some of the notes of the tune, and **Hits** and **Glitch** fill the gaps with `R01` to `R03` (stutters faster than a row), `K` (cut short) and `D` (late). Where the drums get stuck, the arpeggio skips with them.
- In *First Light* again, the *Rising* pattern has a `C` command every bar for the arpeggio. That slow opening of the filter is most of what makes it build.
- In *Nobody's Frequency*, the arpeggio repeats every five notes against a four-beat bar, so it never lands the same way twice.
- In *Something Moves*, the fight is written in double time at the same tempo: only the drums and bass move twice as often.

## Mixing

- Set levels with the faders in the mixer (**F3**), not with cell volumes. Volume in a cell changes how hard a note is played, which also changes its tone.
- Keep the **bass and kick dry**: no echo, and hardly any reverb. They hold the song still while everything else floats.
- Send pads and leads to the **same hall**. Sharing a room is what makes separate sounds feel like one place.
- If the master meters sit near the top, turn instruments down rather than the master. The tape stage before it gets thicker the harder it is pushed.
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
