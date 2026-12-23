# Afterglow

**A vintage synthesizer and a music tracker in your browser, for warm, drifting, cinematic sound.**

Afterglow is an instrument and a place to write music with it. It has six synth voices in the spirit of famous analog synths of the 70s and 80s, a drum machine, a mixer, and a **tracker**: a grid you write a song into, row by row. Everything you hear is calculated live. There are no recordings in it.

It is also an experiment in making things with AI. All of the code, sounds and songs came out of [a conversation](#built-with-ai).

**[▶ Try it live](https://zsombornagy.github.io/analog-synth/)** · [Synths, from the beginning](docs/synth-basics.md) · [Write a song](docs/writing-music.md) · [How the sound works](docs/sound.md) · [How the code works](docs/architecture.md) · [Add your own sounds and songs](docs/extending.md)

![The front cover: a big AFTERGLOW masthead over a cut-out synth, a monitor, headphones, a floppy disk and a cassette, with a red Power on starburst](docs/images/power.jpg)

![The tracker playing "First Light": rows of notes glide past while a yellow line marks the one that is playing, and the scope draws the sound](docs/images/playing.gif)

## Start here

1. Open it and click **Power on**. Browsers only allow sound after a click.
2. Press **Space**. "First Light" plays.
3. Press **F2** and turn some knobs while it plays. **F3**, or a click on the green scope, is the mixer, **F1** goes back to the tracker.
4. Play along on the computer keyboard: `Z` to `M` is one octave, `Q` to `U` the next. A MIDI keyboard works too.
5. Click **Demos** for three more songs, or **New** to write your own.

On a phone, tap **Power on**, then the red play button. **Demos** has the other songs, and the piano at the bottom plays whichever instrument is selected.

![Four phone screens: the front cover, the tracker, a synth panel and the mixer, each with a one-octave piano below](docs/images/phone.jpg)

Nothing you do can break anything: **⌘/Ctrl + Z** undoes everything, including knob turns and opening another song.

## What it does

### Six synths in one

A synth builds a sound from scratch: something that vibrates, a filter that makes it brighter or duller, and a shape for how each note starts and fades. Each of these six does it in the manner of a different classic.

| Voice | After the | Character | Good for |
|---|---|---|---|
| **Cinema** | Yamaha CS-80 | Organic, expressive, cinematic | Brass and leads |
| **Heirloom** | Sequential Prophet-5 | Warm, nostalgic, slightly unstable | Keys and plucks |
| **Colossus** | Oberheim OB-Xa | Massive, lush, atmospheric | Big pads |
| **Reverie** | Roland Juno-60 | Dreamy, melancholic, soft | Soft keys |
| **Horizon** | Roland Jupiter-8 | Rich, expansive, retro-futuristic | Arpeggios and strings |
| **Bedrock** | Moog Minimoog | Deep, earthy, powerful | Deep bass |

New to synths? [Synths, from the beginning](docs/synth-basics.md) explains every part by comparing it with acoustic instruments, and starts with five minutes of listening. In the app, point at any knob to see what it does.

![The Cinema panel: model buttons, oscillators, filter, envelopes, LFO and voice controls, laid out as coupons with dashed cutting lines](docs/images/synth.jpg)

Knobs drag up and down. Hold Shift for fine control, scroll, use the arrow keys, or double-click to reset. The envelope curves redraw as you turn.

![Turning the cutoff and envelope knobs: their values change and the envelope curves bend to follow](docs/images/shaping.gif)

The **Vintage** knob is the heart of it. It puts every note very slightly out of tune, each in its own way, and lets it wander while it sounds, as an old instrument does while warming up. Turn it down and the sound is steady and modern. Turn it up and chords start to swim.

There are 44 presets, which are ready-made sounds: soft pads, brass, keys, leads for melodies, basses, plucks, atmospheres and ten drum kits. **Surprise** rolls a random sound within ranges that tend to be good, and **Save** keeps your own in the browser.

### A drum machine you can take apart

Twelve drums, each with five to seven sounds. **Machine** is the classic electronic drum machine. The others are things you might find lying around: a door, an oil drum, a cardboard box, dry leaves, a steel rail. Click a name to hear it, even while a song plays, and mix your own kit. **Surprise** rolls one for you.

Playing a drum an octave higher or lower shifts its tuning.

![The Rhythm Composer panel: twelve pads, a row of sounds to choose from for each drum, and knobs for kick, snare and hats](docs/images/drums.jpg)

### A tracker

A tracker writes music as a grid. Time runs downwards, each column is a track, and each cell holds a note, the instrument that plays it, how loud, and an optional effect. Press **Esc** for edit mode, and keys you play are written at the cursor:

![Typing a bass line: notes appear down the Bass track, then the pattern plays from the top](docs/images/writing.gif)

It looks like a spreadsheet and works like a very patient band. There is room for 16 tracks and 32 instruments, and twelve effects for slides, rolls, echoes of old game music and more. The [music guide](docs/writing-music.md) starts from nothing, with a small loop to copy.

### A mixer with tape and a hall

Every instrument has a fader, a place between left and right, and its own share of the echo and the hall. The song as a whole can be played back off an old tape with **Age**, which makes the pitch waver, softens the highs and adds a little hiss. The green oscilloscope draws the sound as it leaves for the speakers.

![The mixer: a big oscilloscope over a channel strip for each instrument, above the song, tape echo, hall and master controls](docs/images/mixer.jpg)

### Four songs to pick apart

![The song picker, listing four songs with their length, tempo, number of instruments and mood](docs/images/songs.jpg)

**First Light** is warm retro-futurism with a brass lead. The other three belong together: they share one short tune of four notes, a *motif*, that leaps up and steps back down. What changes is where it ends up:

| Song | The motif | What happens to it |
|---|---|---|
| **Nobody's Frequency** | A E D G | Leaps up and falls back below where it began |
| **Something Moves** | A E♭ D G | The leap falls one step short, and everything turns uneasy |
| **Leave a Light On** | A E D B | The last note rises instead of falling |

### Keeping and sharing

Songs save themselves in the browser. You can also save them to a file, render them to a **WAV**, or press **Share** for a link that contains the entire song. Nothing is uploaded: the song is the link.

## The look

It looks like a computer music magazine from the 80s that someone has been at with scissors. The tracker is a type-in program listing on green-striped printer paper, and each panel is a page of coupons.

The photos started as 3D models. [`art/photograph.py`](art/photograph.py) builds a synth, a cassette, a monitor and the rest in Blender and photographs them under a hard studio light. [`art/reproduce.py`](art/reproduce.py) then prints them: it separates each picture into cyan, magenta, yellow and black, screens every ink into dots at its own angle, shifts the plates slightly out of line, and cuts the result out in short straight snips.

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
| `npm run render-song -- "First Light" out.wav` | Renders a built-in song without a browser |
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
  state/     the store: current song, undo, autosave
  ui/        everything on screen
  styles/    one stylesheet per part of the screen
  assets/    the printed photos
docs/        the guides
art/         the 3D models behind the photos, and how they are printed
```

Each release bumps the version in `package.json` and adds an entry to [CHANGELOG.md](CHANGELOG.md), which the app shows when you click its version number. A push to `main` runs the tests and publishes the site with GitHub Pages.

## Limits

- Writing patterns needs a computer keyboard and a wide window. On a phone or tablet you can listen, play the piano, shape the sounds and mix.
- The voices borrow the character of the originals. They are not exact copies, and are not connected with the companies that made them, whose names belong to them.
- Ideas for later: a simpler grid just for drums, the pitch and modulation wheels of MIDI keyboards, and an instrument that plays recordings.

## Built with AI

Afterglow was directed by Zsombor Nagy and built with Claude Code (Claude Opus 5.5 and 5.6). Claude wrote the code, the sounds, the songs, the tests and most of these words. The idea, the direction and the listening were human.

It began with one message: a table of six classic synths, the mood of a soundtrack, and a wish for a tracker. The first version came back from that alone. Everything after it was a conversation, and the [changelog](CHANGELOG.md) shows how it went: from nothing to 0.13 in a single day.

The interesting part is who caught what.

- **Claude cannot hear, so it measures.** It played each instrument alone and compared the levels, scored whole songs with a model trained on people's opinions of sound, and used the app in a real browser to check its own work. More than 200 tests came out of that.
- **Ears caught what numbers did not.** A radio noise was "off": it fluttered seven times a second, like a machine. The drums felt "out of the whole atmosphere", which led to 45 new sounds for them.
- **Some ideas had to go.** The opening song was rewritten, then given broken-up drums that sounded "like a mistake". The original came back.
- **Taste came as a sentence.** The whole look grew out of a wish for photos like those in an 80s computer magazine, tried on a branch in case it did not work.
- **One screenshot beat all the guessing.** The oscilloscope went dark on a phone, and Claude could not make it happen. Then a picture of it, black but with its numbers still running, gave the cause away.
- **It reviews itself, when asked.** A review of the whole project turned up 22 faults. Each one was fixed, nearly all with a test that fails without the fix.

## License

MIT
