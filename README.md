# Afterglow

**A vintage analog polysynth and a tracker in your browser, for warm, drifting, cinematic sound.**

Six synth voices with the character of classic analog polysynths, a drum machine, and a tracker to write music with them. Everything you hear is calculated live, sample by sample. There are no recordings in it.

**[▶ Try it live](https://zsombornagy.github.io/analog-synth/)** · [Write a song](docs/writing-music.md) · [How the sound works](docs/sound.md) · [How the code works](docs/architecture.md) · [Add your own sounds and songs](docs/extending.md)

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

Each voice starts from a different classic, with its own filter and its own amount of instability.

| Model | After the | Character | Filter |
|---|---|---|---|
| **Cinema** | Yamaha CS-80 | Organic, expressive, cinematic | Twin 12 dB low-pass and resonant high-pass |
| **Heirloom** | Sequential Prophet-5 | Warm, nostalgic, slightly unstable | 24 dB transistor ladder |
| **Colossus** | Oberheim OB-Xa | Massive, lush, atmospheric | 12 dB state-variable, low to band to high-pass |
| **Reverie** | Roland Juno-60 | Dreamy, melancholic, soft | 24 dB OTA cascade |
| **Horizon** | Roland Jupiter-8 | Rich, expansive, retro-futuristic | 24 dB OTA cascade |
| **Bedrock** | Moog Minimoog | Deep, earthy, powerful | 24 dB ladder, driven harder |

![The Cinema panel: model buttons, oscillators, filter, envelopes, LFO and voice controls, laid out as coupons with dashed cutting lines](docs/images/synth.jpg)

Knobs drag up and down. Hold Shift for fine control, scroll, use the arrow keys, or double-click to reset. The envelope curves redraw as you turn.

![Turning the cutoff and envelope knobs: their values change and the envelope curves bend to follow](docs/images/shaping.gif)

The **Vintage** knob is the heart of it. It makes every note a little different and lets it wander while it sounds, as an old instrument does while warming up. Turn it down and the sound is steady and modern; turn it up and chords start to bloom and beat.

There are 44 presets to start from: pads, brass, keys, leads, basses, plucks, atmospheres and ten drum kits. **Surprise** rolls a random sound within ranges that tend to be good, and **Save** keeps your own in the browser.

### A drum machine you can take apart

Twelve drums, each with five to seven sounds. **Machine** is the classic analog box. The others are things you might find lying around: a door, an oil drum, a cardboard box, dry leaves, a steel rail. Click a name to hear it, even while a song plays, and mix your own kit. **Surprise** rolls one for you.

Playing a drum an octave higher or lower shifts its tuning.

![The Rhythm Composer panel: twelve pads, a row of sounds to choose from for each drum, and knobs for kick, snare and hats](docs/images/drums.jpg)

### A tracker

A tracker writes music as a grid. Time runs downwards, each column is a track, and each cell holds a note, the instrument that plays it, how loud, and an optional effect. Press **Esc** for edit mode, and keys you play are written at the cursor:

![Typing a bass line: notes appear down the Bass track, then the pattern plays from the top](docs/images/writing.gif)

Up to 16 tracks, 32 instruments and 256 rows per pattern, with block copy and paste, transposing, mute and solo, and twelve effect commands. The [music guide](docs/writing-music.md) explains it from the beginning, with a small song to copy.

### A mixer with tape and a hall

Every instrument has pan, echo, reverb and a fader. The whole song shares a tape echo, a large hall and a master section, where **Age** plays the mix back off an old tape: wow, flutter, softer highs and a little hiss.

![The mixer: a big oscilloscope over a channel strip for each instrument, above the song, tape echo, hall and master controls](docs/images/mixer.jpg)

### Four songs to pick apart

![The song picker, listing four songs with their length, tempo, number of instruments and mood](docs/images/songs.jpg)

**First Light** is warm retro-futurism with a brass lead. The other three are a suite that shares one four-note motif, which leaps up a fifth and steps down. What changes is where it goes:

| Song | The motif | What happens to it |
|---|---|---|
| **Nobody's Frequency** | A E D G | Leaps up and falls back below where it began |
| **Something Moves** | A E♭ D G | The leap falls short by a semitone, and the ground goes |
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

- **The engine is plain TypeScript.** It takes a song and fills arrays with samples, and knows nothing about browsers. So the same code plays live in an AudioWorklet, renders WAV files in a Web Worker, and runs in Node for the tests.
- **A song is plain data.** The tracker edits it, the engine plays it, and files and links are just ways of writing it down.
- **Timing is exact.** The engine splits its work at each tick of the sequencer, so notes start on the right sample however busy the page is.
- **No framework, and no runtime dependencies** beyond four fonts.

[Architecture](docs/architecture.md) goes through the layers and what happens when you press a key. [Sound](docs/sound.md) explains the oscillators, filters, drift and effects, and how the songs were mixed.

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
art/         the 3D models behind the photos, and how they are printed
```

Each release bumps the version in `package.json` and adds an entry to [CHANGELOG.md](CHANGELOG.md), which the app shows when you click its version number. A push to `main` runs the tests and publishes the site with GitHub Pages.

## Limits

- Writing patterns needs a computer keyboard and a wide window. On a phone or tablet you can listen, play the piano, shape the sounds and mix.
- The models borrow the character of the originals. They are not circuit copies, and are not connected with the companies that made them.
- Ideas for later: a step view for drums, pitch bend and mod wheel from MIDI, a second LFO, and an instrument that plays samples.

## Built with AI

Afterglow was built by Claude Code (Claude Opus 5.5 and 5.6) from short briefs. Claude wrote the synthesis, the tracker, the interface, the presets, the songs and the tests. It cannot listen, so it worked by measurement: rendering each instrument on its own to balance the mix, scoring renders with an audio-quality model, and using the app in a headless browser to check it and take these pictures.

## License

MIT
