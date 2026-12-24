# Afterglow

**A vintage synthesizer and a music tracker in your browser, for warm, drifting, cinematic sound.**

Afterglow is an instrument and a place to write music with it. It has six synth voices in the spirit of famous analog synths of the 70s and 80s, a drum machine, a mixer, and a **tracker**: a grid you write a song into, row by row. Everything you hear is calculated live. There are no recordings in it.

It is also an experiment in [making things with AI](https://zsombor42.dev/#ai-experiments).

**[▶ Try it live](https://zsombornagy.github.io/analog-synth/)** · [Synths, from the beginning](docs/synth-basics.md) · [Write a song](docs/writing-music.md) · [Your songs](docs/your-songs.md) · [How the sound works](docs/sound.md) · [How the code works](docs/architecture.md) · [Add your own sounds and songs](docs/extending.md)

![The front cover: a big AFTERGLOW masthead over a cut-out synth, a monitor, headphones, a floppy disk and a cassette, with a red Power on starburst](docs/images/power.jpg)

![The tracker playing "First Light": rows of notes glide past while a yellow line marks the one that is playing, and the scope draws the sound](docs/images/playing.gif)

## Start here

1. Open it and click **Power on**. Browsers only allow sound after a click.
2. Press **Space**. "First Light" plays.
3. Press **F2** and turn some knobs while it plays. **F3**, or a click on the green scope, is the mixer, **F1** goes back to the tracker.
4. Click an instrument on the left, and the piano at the bottom shows in yellow what the song plays on it.
5. Play along on the computer keyboard: `Z` to `M` is one octave, `Q` to `U` the next. A MIDI keyboard works too.
6. Click **Songs** for three more songs on the demo tape, or **Surprise me** there for one that nobody has heard before.
7. Click **New** to write your own.

On a phone, tap **Power on**, then the red play button. **Songs** has the other songs, and the piano at the bottom plays whichever instrument is selected.

![Four phone screens: the front cover, the tracker, a synth panel and the mixer, each with a one-octave piano below](docs/images/phone.jpg)

Nothing you do can break anything: **⌘/Ctrl + Z** undoes every change, including knob turns, and opening another song never replaces yours.

## What it does

### Seven machines

A synth builds a sound from scratch: something that vibrates, a filter that makes it brighter or duller, and a shape for how each note starts and fades. There are six of them here, each in the manner of a different classic, and a drum machine. Each has its own front panel, with what it is best at within reach.

| Machine | After the | Character | Good for |
|---|---|---|---|
| **Cinema** | [Yamaha CS-80](docs/originals/yamaha-cs-80.md) | Organic, expressive, cinematic | Brass and leads |
| **Heirloom** | [Sequential Prophet-5](docs/originals/prophet-5.md) | Warm, nostalgic, slightly unstable | Keys and plucks |
| **Colossus** | [Oberheim OB-Xa](docs/originals/oberheim-ob-xa.md) | Massive, lush, atmospheric | Big pads |
| **Reverie** | [Roland Juno-60](docs/originals/roland-juno-60.md) | Dreamy, melancholic, soft | Soft keys |
| **Horizon** | [Roland Jupiter-8](docs/originals/roland-jupiter-8.md) | Rich, expansive, retro-futuristic | Arpeggios and strings |
| **Bedrock** | [Moog Minimoog](docs/originals/minimoog.md) | Deep, earthy, powerful | Deep bass |
| **Heartbeat** | [Roland TR-808](docs/originals/roland-tr-808.md) | Round, dusty, a little uneven | Drums and beats |

[The originals](docs/originals/README.md) has a page on each of the real ones, with photos, their history, what was in them, and how ours compares.

![The synth page: a row of seven machines with their photos, and under it the front panel of Cinema with two rows of sliders, laid out as coupons with dashed cutting lines](docs/images/synth.jpg)

Click another machine to play an instrument's notes on it, also in the middle of a song. A bass line can become brass, or a drum beat. Each machine keeps its sound, so you can always switch back. A small ribbon marks the ones where a sound of yours is waiting.

![Switching an arpeggio from machine to machine while the song plays: the photo, the colours and the whole front panel change](docs/images/switching.gif)

New to synths? [Synths, from the beginning](docs/synth-basics.md) explains every part by comparing it with acoustic instruments, and starts with five minutes of listening. In the app, point at any knob to see what it does. **More knobs**, at the bottom of a panel, has the rest of what a machine can do.

Knobs and sliders drag up and down. Hold Shift for fine control, scroll, use the arrow keys, or double-click to reset. The envelope curves redraw as you turn.

![Moving the cutoff and envelope sliders: their values change and the envelope curves bend to follow](docs/images/shaping.gif)

The **Vintage** knob is the heart of it. It puts every note very slightly out of tune, each in its own way, and lets it wander while it sounds, as an old instrument does while warming up. Turn it down and the sound is steady and modern. Turn it up and chords start to swim.

There are 54 presets, which are ready-made sounds: soft pads, brass, keys, leads for melodies, basses, plucks, atmospheres and ten drum kits. **Surprise** rolls a random sound within ranges that tend to be good, and **Save** keeps your own in the browser.

### A drum machine you can take apart

Twelve drums, each with five to seven sounds. **Machine** is the classic electronic drum machine. The others are things you might find lying around: a door, an oil drum, a cardboard box, dry leaves, a steel rail. Click a name to hear it, even while a song plays, and mix your own kit. **Surprise** rolls one for you.

Playing a drum an octave higher or lower shifts its tuning.

![The panel of Heartbeat, the drum machine: twelve pads, a row of sounds to choose from for each drum, and knobs for kick, snare and hats](docs/images/drums.jpg)

### A tracker

A tracker writes music as a grid. Time runs downwards, each column is a track, and each cell holds a note, the instrument that plays it, how loud, and an optional effect. Press **Esc** for edit mode, and keys you play are written at the cursor:

![Typing a bass line: notes appear down the Bass track, then the pattern plays from the top](docs/images/writing.gif)

It looks like a spreadsheet and works like a very patient band. There is room for 16 tracks and 32 instruments, and twelve effects for slides, rolls, echoes of old game music and more. The [music guide](docs/writing-music.md) starts from nothing, with a small loop to copy.

### A mixer with tape and a hall

Every instrument has a fader, a place between left and right, its own share of the echo and the hall, and buttons to mute it or hear it alone. The song as a whole can be played back off an old tape with **Age**, which makes the pitch waver, softens the highs and adds a little hiss. The green oscilloscope draws the sound as it leaves for the speakers.

![The mixer: a big oscilloscope over a channel strip for each instrument, above the song, tape echo, hall and master controls](docs/images/mixer.jpg)

### Four songs to pick apart

They are on the demo tape, under **Songs**. **First Light** is warm retro-futurism with a brass lead. The other three belong together: they share one short tune of four notes, a *motif*, that leaps up and steps back down. What changes is where it ends up:

| Song | The motif | What happens to it |
|---|---|---|
| **Nobody's Frequency** | A E D G | Leaps up and falls back below where it began |
| **Something Moves** | A E♭ D G | The leap falls one step short, and everything turns uneasy |
| **Leave a Light On** | A E D B | The last note rises instead of falling |

### Songs nobody wrote

**Surprise me**, in the **Songs** window, writes a whole song and plays it: a key, chords, a tune, a bass line, drums with fills, and sections that build and fall back. It takes a few milliseconds and no AI. It rolls dice, but only between things that go together, by rules written down in [the code](docs/extending.md#the-song-generator).

![A song written by chance, playing in the tracker. The strip above it offers another one or to keep it, and there is a die next to most instruments](docs/images/chance.jpg)

- Press **Another one** until something catches your ear, and **Keep it** when it does. The rest are forgotten.
- Or press **Non-stop** and lean back: when a song ends, another one begins.
- The **die** next to an instrument rolls only its part again, to fit what the others play.
- **New band** plays the same notes with other instruments.

It is a way to have music on, and a way to start: [Start from a surprise](docs/writing-music.md#start-from-a-surprise).

### Keeping and sharing

Songs save themselves in the browser, as many as you like, sorted onto cassettes. **Songs** in the top bar has them all, next to the demo tape.

![The Songs window: a shelf of cassettes with names on their labels, and the songs on the chosen one](docs/images/songs.jpg)

You can listen to another song in the middle of writing one: **Back to** your song returns you to the same spot. Changing a demo gives you your own copy of it. Deleted songs wait in a trash, and **Back up all** puts everything into one file, to keep safe or to open on another device. [Your songs](docs/your-songs.md) has the details.

A song can also be saved as a file, rendered to a **WAV**, or shared: **Share** copies a link that contains the entire song. Nothing is uploaded: the song is the link.

## The look

It looks like a computer music magazine from the 80s that someone has been at with scissors. The tracker is a type-in program listing on green-striped printer paper, and each panel is a page of coupons.

The photos started as 3D models. [`art/photograph.py`](art/photograph.py) builds the seven machines, a cassette, a monitor and the rest in Blender and photographs them under a hard studio light. [`art/reproduce.py`](art/reproduce.py) then prints them: it separates each picture into cyan, magenta, yellow and black, screens every ink into dots at its own angle, shifts the plates slightly out of line, and cuts the result out in short straight snips.

## How it works, briefly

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

- **The engine is plain TypeScript.** Digital sound is a long list of numbers, called samples, 48,000 for every second. The engine takes a song and works out those numbers, and knows nothing about browsers. So the same code plays live on the browser's audio thread, renders WAV files in the background, and runs in Node for the tests.
- **A song is plain data.** The tracker edits it, the engine plays it, and files and links are just ways of writing it down.
- **Timing is exact.** Every note starts on the right sample, however busy the page is.
- **No framework, and no runtime dependencies** beyond four fonts.

[Architecture](docs/architecture.md) goes through the parts of the code and what happens when you press a key. [Sound](docs/sound.md) explains how each sound is made, and how the songs were mixed.

## Run it yourself

You need Node 22.12 or newer.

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
| `npm run screens` and `npm run gifs` | Retake the pictures on this page |

The browser commands need Chromium once: `npx playwright install chromium`.

```
src/
  song/      the song format, and pure functions that edit it
  engine/    the sound: instruments, sequencer, effects
  presets/   factory sounds, your own, and Surprise
  songs/     the built-in songs, written in code
  audio/     connects the engine to the browser, and MIDI
  state/     the store: current song, undo, autosave, and the saved songs
  ui/        everything on screen
  styles/    one stylesheet per part of the screen
  assets/    the printed photos
docs/        the guides, and pages about the original instruments
public/      the picture for shared links
art/         the 3D models behind the photos, and how they are printed
```

Each release bumps the version in `package.json` and adds an entry to [CHANGELOG.md](CHANGELOG.md), which the app shows when you click its version number. A push to `main` runs the tests and publishes the site with GitHub Pages. The branch `preview` is published next to it, for [trying out what comes next](docs/extending.md#a-preview).

## Limits

- Writing patterns needs a computer keyboard and a wide window. On a phone or tablet you can listen, play the piano, shape the sounds and mix.
- The machines borrow the character of [the originals](docs/originals/README.md). They are not exact copies, and are not connected with the companies that made them, whose names belong to them.
- What may come next is in the [future plans](docs/future-plans.md).

## Built with AI

Built with Claude Code. Claude wrote the code, the sounds and the songs, and they went through many iterations based on my ideas and feedback. It cannot hear the result, so it checked its work with measurements, and I listened.

## License

MIT, except for the photos of the original instruments in `docs/originals/photos`. Those belong to their photographers and have [licences of their own](docs/originals/README.md#photo-credits).
