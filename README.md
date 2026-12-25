# Afterglow

**A vintage-style synthesizer and a music tracker that run in the browser.**

Afterglow is a set of electronic instruments with an editor for writing songs. It has six synths modelled on well-known analog synthesizers of the 70s and 80s, a drum machine, a mixer, and a **tracker**, which is a grid where a song is written row by row. All sound is calculated while it plays. No recordings are used.

It is also an experiment in [making things with AI](https://zsombor42.dev/#ai-experiments).

**[▶ Try it live](https://zsombornagy.github.io/analog-synth/)** · [Synths, from the beginning](docs/synth-basics.md) · [Write a song](docs/writing-music.md) · [Your songs](docs/your-songs.md) · [How the sound works](docs/sound.md) · [How the code works](docs/architecture.md) · [Add your own sounds and songs](docs/extending.md)

![The front cover: a big AFTERGLOW masthead over a cut-out synth, a monitor, headphones, a floppy disk and a cassette, with a red Power on starburst](docs/images/power.jpg)

![The tracker playing "First Light": rows of notes glide past while a yellow line marks the one that is playing, and the scope draws the sound](docs/images/playing.gif)

## Getting started

1. **Power on** on the first screen starts the sound. Browsers only allow sound after a click.
2. **Space** plays and stops the song. The first one is "First Light".
3. **F1** shows the tracker, **F2** the synth and **F3** the mixer. Knobs can be turned while the song plays.
4. A click on an instrument in the list on the left selects it. The piano at the bottom then shows in yellow what the song plays on it.
5. The computer keyboard works as a piano: `Z` to `M` is one octave, `Q` to `U` the next. A [MIDI keyboard](#a-midi-keyboard) also works.
6. **Songs** has three more demo songs, five classical pieces, four more as dance music, and **Surprise me**, which generates a new one.
7. **New** starts an empty song.

On a phone, the red button plays the song, and the piano at the bottom plays the selected instrument.

**⌘/Ctrl + Z** undoes any change, including knob turns. The line at the bottom says what it was, and the app goes to where it was made. Opening another song does not replace the current one.

## What it does

### Seven machines

A synth generates a sound electronically. An oscillator produces a tone, a filter makes it brighter or darker, and an envelope sets how each note starts and fades. Afterglow has six synths, each modelled on a different instrument, and a drum machine. Each has its own front panel with its most important controls.

| Machine | Modelled on | Character | Good for |
|---|---|---|---|
| **Cinema** | [Yamaha CS-80](docs/originals/yamaha-cs-80.md) | Expressive, reacts to touch | Brass and leads |
| **Heirloom** | [Sequential Prophet-5](docs/originals/prophet-5.md) | Warm, slightly out of tune | Keys and plucks |
| **Colossus** | [Oberheim OB-Xa](docs/originals/oberheim-ob-xa.md) | Large and wide | Big pads |
| **Reverie** | [Roland Juno-60](docs/originals/roland-juno-60.md) | Soft, with chorus | Soft keys |
| **Horizon** | [Roland Jupiter-8](docs/originals/roland-jupiter-8.md) | Bright and clear | Arpeggios and strings |
| **Bedrock** | [Moog Minimoog](docs/originals/minimoog.md) | Deep and strong | Deep bass |
| **Heartbeat** | [Roland TR-808](docs/originals/roland-tr-808.md) | Electronic and struck sounds | Drums and beats |

[The originals](docs/originals/README.md) has a page about each real instrument, with photos, its history, its specification and a comparison with ours.

![The synth page: a row of seven machines with their photos, and under it the front panel of Cinema with two rows of sliders, laid out as coupons with dashed cutting lines](docs/images/synth.jpg)

An instrument can be moved to another machine at any time, also while the song plays. The notes stay the same, so a bass line can be played by a brass sound or by the drums. Each machine keeps its own settings for that instrument, and a small ribbon marks the machines that have some.

![Switching an arpeggio from machine to machine while the song plays: the photo, the colours and the whole front panel change](docs/images/switching.gif)

[Synths, from the beginning](docs/synth-basics.md) explains every part by comparing it with acoustic instruments. In the app, a description appears when the mouse is over a knob. The controls that are not on a machine's front panel are under **More knobs**.

Knobs and sliders are dragged up and down. They also react to the scroll wheel and the arrow keys. Shift makes the steps smaller, and a double-click resets them. The envelope curves show the current settings.

![Moving the cutoff and envelope sliders: their values change and the envelope curves bend to follow](docs/images/shaping.gif)

The **Vintage** knob controls how much the pitch and brightness of each note vary, as in old instruments whose parts changed with age and temperature. At zero the sound is stable. At high settings, chords are noticeably out of tune.

There are 65 presets, which are ready-made sounds: pads, brass, keys, leads, basses, plucks, atmospheres and ten drum kits. **Surprise** creates a random sound within useful ranges, and **Save** stores a sound in the browser. Eleven of the presets are set up after synth sounds on known records, such as "Jump" and "Let's Go". [A table](docs/originals/README.md#sounds-from-known-records) lists them and says how certain the settings are.

### A drum machine

It has twelve drums with five to seven sounds each. The sound called **Machine** is a classic electronic drum. The others imitate objects such as a door, an oil drum, a cardboard box, dry leaves or a steel rail. A click on a name plays the sound, also during a song. **Surprise** creates a random kit.

A drum played an octave higher or lower is tuned higher or lower.

![The panel of Heartbeat, the drum machine: twelve pads, a row of sounds to choose from for each drum, and knobs for kick, snare and hats](docs/images/drums.jpg)

### A MIDI keyboard

A keyboard that is connected to the computer can play the instruments too. This works in Chrome, Edge and Firefox. Safari does not support it. The browser may ask for permission first.

While a keyboard is connected, a strip above the piano shows what it plays:

- **Selected instrument** is the same one that the computer keyboard plays. When another instrument is chosen from the list, the MIDI keyboard stays on that one, so two people can play different instruments at the same time.
- **Split** divides the MIDI keyboard in two halves with an instrument each, for example a bass on the left and a melody on the right. The button next to it changes where the right half begins: after a click on it, the next key that is pressed becomes the lowest one of the right half.
- **−** and **+** move the notes down or up by octaves. This helps on short keyboards, where the left half may be too high for a bass.

In edit mode, the notes are written into the tracker with the instrument that played them. While the song plays, each instrument is [recorded](docs/writing-music.md#recording) on a track of its own. The settings are not part of the song. Opening another song or reloading the page resets them.

### A tracker

In a tracker, music is written in a grid. Time runs downwards, each column is a track, and each cell holds a note, its instrument, its volume and an optional effect. **Esc** switches edit mode on. In edit mode, the notes that are played are written at the cursor. While the song plays, they are [recorded into the row that plays](docs/writing-music.md#recording).

![Typing a bass line: notes appear down the Bass track, then the pattern plays from the top](docs/images/writing.gif)

A song can have 16 tracks and 32 instruments. There are sixteen effects, for example for slides, drum rolls and fast arpeggios. Four of them turn [a knob of your choice](docs/writing-music.md#knobs-of-your-choice), so nearly every setting of an instrument can change during a song. For a slow change, only the first and the last value have to be typed, and [Fill](docs/writing-music.md#filling-values) writes the ones between. The [music guide](docs/writing-music.md) starts with the basics and contains a small example.

### A mixer

Every instrument has a volume, a position between left and right, its own amount of echo and reverb, and buttons to mute it or hear it alone. **Age** imitates an old tape: the pitch wavers, the high frequencies are softer, and there is some hiss. The oscilloscope shows the waveform of the output.

![The mixer: a big oscilloscope over a channel strip for each instrument, above the song, tape echo, hall and master controls](docs/images/mixer.jpg)

### Four demo songs

They are on the demo tape, under **Songs**. **First Light** has a brass lead over drums. The other three share a short tune of four notes (a *motif*), which goes up a fifth, steps back down, and ends differently in each song:

| Song | The motif | What changes |
|---|---|---|
| **Nobody's Frequency** | A E D G | The last note is below the first |
| **Something Moves** | A E♭ D G | The second note is a semitone lower, which sounds tense |
| **Leave a Light On** | A E D B | The last note goes up instead of down |

### Five classical pieces

They are on the cassette **Classics**, next to the demo tape. Old music belongs to everybody, so these could be arranged for the synths:

| Piece | How it is played |
|---|---|
| **Prelude in C**, Bach | One long arpeggio that slowly gets brighter, over a deep bass |
| **Gymnopédie No. 1**, Satie | Electric piano, a reed and long echoes. Strings and bells join the second time |
| **Canon in D**, Pachelbel | Three voices with the same tune, which changes its synth every four bars |
| **In the Hall of the Mountain King**, Grieg | Two sneaking basses at first, brass and full drums at the end |
| **Moonlight Sonata**, Beethoven | The first movement, slow and dark, with a choir in the second half |

A third cassette, **Club Classics**, has old tunes as electronic dance music:

| Piece | How it is played |
|---|---|
| **Für Elise (EDM)**, Beethoven | The tune almost alone, a build-up, and wide chords over a kick drum on every beat |
| **Rondo alla Turca (Drum and Bass)**, Mozart | Very fast, over a broken beat and a deep, moving bass |
| **Toccata in D Minor (Dubstep)**, Bach | An organ at the start, then a slow, heavy beat and a wobbling bass |
| **Summer Storm (Drum and Bass)**, Vivaldi | Fast strings over a broken beat in bars of three |

[The classical pieces](docs/classics.md) explains what was kept and what was changed.

### Generated songs

**Surprise me**, in the **Songs** window, generates a complete song with chords, a melody, a bass line and several sections. This takes a few milliseconds and does not use AI. The choices are random, but limited by musical rules, which are explained in [How the generated songs are made](docs/generated-songs.md) and, in more detail, in [How the chords and melodies are made](docs/chords-and-melodies.md).

![A song written by chance, playing in the tracker. The strip above it offers another one or to keep it, and there is a die next to most instruments](docs/images/chance.jpg)

There are five styles: a band with drums, slow brass, interlocking sequences, strings and voices, and slow songs without a beat. Only the band has a kick drum. A list next to the button chooses the style. [The guide](docs/writing-music.md#generated-songs) describes them.

Songs also differ in mood, tempo, form and instruments. Most of them also have one to three less usual turns, such as a key change, a chord from outside the key, a sudden stop or an ending that slows down.

- **Another one** generates the next song, and **Keep it** saves the current one. Songs that are not kept are discarded.
- **Non-stop** starts a new song whenever one ends. It has a screen for listening, with a few big buttons on a phone and more on a laptop. **Play non-stop** on the first page opens it with one tap.
- The **die** next to an instrument generates only its part again. The new part fits the chords of the song.
- **New band** keeps the notes and changes the instruments.

![The screen for listening, on a phone upright and on its side: the title and style of the song, and big buttons for pause, the next song and Keep it](docs/images/listening.jpg)

A generated song can be edited like any other. The guide has [more about this](docs/writing-music.md#generated-songs).

### Playing a cassette

**Play cassette**, in the **Songs** window, plays all songs of a cassette one after another. On a laptop the screen for listening shows the cassette, the list of its songs and the oscilloscope.

![The screen for listening on a laptop: a cassette with the title on its label, a list of five songs next to it, and the oscilloscope above the buttons](docs/images/player.jpg)

### Saving and sharing

Songs are saved automatically in the browser. They are sorted into folders, called cassettes, in the **Songs** window. The songs on a cassette can be put in order and played one after another.

![The Songs window: a shelf of cassettes with names on their labels, and the songs on the chosen one](docs/images/songs.jpg)

Another song can be opened while one is being written, and **Back to** returns to the same place. Changing a demo song creates a copy of it. Deleted songs are kept in a trash. **Back up all** saves everything in one file, which can be opened on another device. [Your songs](docs/your-songs.md) has the details.

A song can also be saved as a file, exported as a **WAV**, or shared with **Share**, which copies a link. The link contains the whole song, so nothing is uploaded.

## The look

### Themes

**Theme**, in the top bar, changes how the app looks. It has no effect on the sound, and the browser remembers the choice.

![The four themes: Magazine with a printed photo of a synth, Amber with one in warm light, Nineties with one in large pixels, and Plain in white and blue without any](docs/images/themes.jpg)

| Theme | |
|---|---|
| **Magazine** | The normal one, described below |
| **Amber** | Dark, with warm lights and wooden sides. The app looked like this at first |
| **Nineties** | Inspired by FastTracker 2, a tracker for DOS from 1994 |
| **Plain** | Without decoration. It is light or dark, as the computer is set |

### The magazine

The design follows computer and music magazines of the 1980s. The tracker looks like a program listing on striped printer paper, and the panels look like pages of coupons.

The photos in the app are made from 3D models. [`art/photograph.py`](art/photograph.py) builds the seven machines, a cassette, a monitor and other objects in Blender and renders them. [`art/reproduce.py`](art/reproduce.py) then imitates magazine printing: it separates each picture into cyan, magenta, yellow and black, turns each colour into dots at a different angle, shifts them slightly against each other, and cuts out the object. For the themes Amber and Nineties, [`art/theme_photos.py`](art/theme_photos.py) makes photographs in warm light and drawings in large pixels from the same models.

## How it works

```mermaid
flowchart LR
  UI[Tracker, panels, mixer] -->|change| Store
  Store -->|redraw| UI
  Store -->|song, notes, knob turns| Engine
  subgraph Audio thread
    Engine[Engine] --> Speakers
  end
  Engine -->|playhead, meters| Store
  Song[(Song: plain data)] --- Store
```

- **The engine is plain TypeScript.** Digital sound is a list of numbers, called samples, usually 44,100 or 48,000 per second. The engine calculates these numbers from a song and does not depend on the browser. The same code plays live on the browser's audio thread, exports WAV files in the background, and runs in Node for the tests.
- **A song is plain data.** The tracker edits it, the engine plays it, and files and links are two ways of storing it.
- **Timing is exact.** Every note starts on the correct sample, even when the page is busy.
- **There is no framework**, and there are no runtime dependencies apart from five fonts.

[Architecture](docs/architecture.md) describes the parts of the code and what happens when a key is pressed. [Sound](docs/sound.md) explains how each sound is made and how the songs were mixed.

## Run it yourself

Node 22.12 or newer is required.

```sh
npm install
npm run dev          # http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | Checks the sound, the sequencer, songs, editing and the code's layers |
| `npm run smoke` | Uses the app in a real browser, from playing notes to exporting a WAV |
| `npm run build` | Type-checks, then builds the static site into `dist/` |
| `npm run render-song -- "First Light" out.wav` | Renders a song without a browser |
| `npm run render-presets -- out/ pad` | Renders presets playing a phrase, here those with "pad" in the name |
| `npm run measure-mix -- "First Light"` | Prints each instrument's level, section by section |
| `npm run safari` | Plays and pauses in the engine of Safari |
| `npm run screens` and `npm run gifs` | Retake the pictures on this page |

The browser commands need Chromium once: `npx playwright install chromium`.

```
src/
  song/      the song format, and pure functions that edit it
  engine/    the sound: instruments, sequencer, effects
  presets/   factory sounds, saved sounds, and Surprise
  songs/     the built-in songs, written in code
  audio/     connects the engine to the browser, and MIDI
  state/     the store: current song, undo, autosave, and the saved songs
  ui/        everything on screen
  styles/    one stylesheet per part of the screen, and one per theme
  assets/    the pictures of the synths, printed for the magazine and in the styles of the themes
docs/        the guides, and pages about the original instruments
public/      the picture for shared links
art/         the 3D models behind the photos, and how they are printed
```

Each release bumps the version in `package.json` and adds an entry to [CHANGELOG.md](CHANGELOG.md), which the app shows after a click on its version number. A push to `main` runs the tests and publishes the site with GitHub Pages. The branch `preview` is published next to it, for [testing new versions](docs/extending.md#a-preview).

## Limits

- Writing patterns needs a computer keyboard and a wide window. Listening, playing the piano, changing sounds and mixing also work on a phone or tablet.
- The machines are modelled on [the originals](docs/originals/README.md), but they are not exact copies. The project is not connected with the companies that made them, and their names belong to those companies.
- What was decided along the way, and why, is in the [decisions](docs/decisions.md). Possible next steps are listed in the [future plans](docs/future-plans.md).

## Built with AI

Built with Claude Code. Claude wrote the code, the sounds and the songs, and they went through many iterations based on my ideas and feedback. It cannot hear the result, so it checked its work with measurements, and I listened.

## License

MIT, except for the photos of the original instruments in `docs/originals/photos`. Those belong to their photographers and have [licences of their own](docs/originals/README.md#photo-credits).
