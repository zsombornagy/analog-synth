# Afterglow

**A vintage analog polysynth and a tracker in your browser, for warm, drifting, cinematic sound.**

Afterglow has six synth voices modelled on the character of classic analog polysynths, plus an analog drum machine. You write music with them in a tracker: patterns of notes in hex columns, an order list that arranges the song, and as many instruments as you like, each one its own synth with its own patch. Everything is synthesized live in an AudioWorklet. There are no samples.

**[▶ Try it live](https://zsombornagy.github.io/analog-synth/)**

![The tracker playing the demo song: pad, bass, arpeggio, brass lead, drums and bells across ten tracks](docs/tracker.jpg)

## Features

- **Six synth characters.** Each one starts from a different classic and has its own filter and its own amount of instability:

  | Model | After the | Character | Filter |
  |---|---|---|---|
  | Cinema | Yamaha CS-80 | Organic, expressive, cinematic | Twin 12 dB low-pass + resonant high-pass |
  | Heirloom | Sequential Prophet-5 | Warm, nostalgic, slightly unstable | 24 dB transistor ladder |
  | Colossus | Oberheim OB-Xa | Massive, lush, atmospheric | 12 dB state-variable, LP → BP → HP |
  | Reverie | Roland Juno-60 | Dreamy, melancholic, soft | 24 dB OTA cascade |
  | Horizon | Roland Jupiter-8 | Rich, expansive, retro-futuristic | 24 dB OTA cascade |
  | Bedrock | Moog Minimoog | Deep, earthy, powerful | 24 dB ladder, driven harder |

- **A full analog voice.** Two band-limited oscillators (saw, pulse with PWM, triangle, sine) with hard sync and cross-modulation, a sub-oscillator and noise, a high-pass filter, two analog-curved ADSR envelopes, a delayed LFO for vibrato, wah, PWM and tremolo, poly, unison and mono modes with glide, velocity to brightness and loudness, and a Brilliance tilt.
- **Vintage drift.** A Vintage knob makes every voice a little different on each note and lets it wander as it plays: pitch, cutoff and envelope timing. Turn it up and chords bloom and beat like an old instrument warming up; turn it down for a stable digital-control sound.
- **Bucket-brigade chorus** on every instrument (I, II and I+II), a **tape echo** with wow, flutter and darkening repeats, a modulated **eight-line hall reverb**, and a master bus with glue compression, tape saturation and an **Age** control that plays the mix back off an old tape (wow, flutter, softer highs and a little hiss under the music).
- **An analog drum machine** with twelve sounds (kick, snare, clap, closed and open hats, three toms, rim, shaker, cowbell, cymbal), all built from oscillators and noise. The octave you play them in nudges their tuning.
- **30 factory presets**: pads, brass, keys, leads, basses, plucks, atmospheres and three drum kits. Save your own (they stay in your browser), or press **Surprise** for a random patch rolled within ranges that tend to sound good.
- **A real tracker.** Notes, instrument numbers, volumes and effect commands in hex columns; the classic two-octave computer-keyboard piano; edit mode, step size, block selection, copy and paste, transposing, mute and solo per track, up to 16 tracks and 256 rows per pattern, and a playhead that follows.
- **Twelve effect commands**, sample-accurate: arpeggio, slide up and down, glide, filter cutoff, resonance, vibrato depth, pan, note delay, note cut, retrigger and tempo.
- **A demo song, "First Light"**: eight patterns of D-minor retro-futurism using seven instruments, so there is something to hear (and pick apart) the moment it opens.
- **Keep and share your music.** It autosaves in the browser, saves and opens song files, renders the whole song to a **WAV file** in a background worker, and makes **share links** that hold the entire song in the address.
- **Play it live** from the computer keyboard, the on-screen piano (lower on a key plays louder) or any **MIDI keyboard**.
- **Undo and redo** for everything, including knob turns.

## A tour

**The synth panel.** Pick a model, then shape the sound. Knobs drag up and down (hold Shift for fine control), respond to the scroll wheel and arrow keys, and reset on a double-click. The envelope curves redraw as you turn.

![The Cinema voice panel with oscillators, filter, envelopes, LFO, voice and chorus sections in red](docs/synth.jpg)

Each model recolours the panel. Here is the Horizon arpeggio patch:

![The Horizon voice panel in gold](docs/synth-horizon.jpg)

**The drum machine** has a pad for each sound and controls for kick, snare, hats, toms and the kit as a whole.

![The Rhythm Composer panel with twelve pads and kick, snare, hats, toms and kit controls](docs/drums.jpg)

**The mixer** has a strip per instrument with pan, echo and reverb sends, a fader and a meter, and the song's echo, hall and master settings.

![The mixer with seven channel strips and the tape echo, hall and master sections](docs/mixer.jpg)

## Writing music

Each instrument is a synth (or drum kit) with its own patch, and each pattern cell picks which instrument plays it. So one song can use several patches of the same model, several models, or both. A track plays one note at a time: a new note releases the one before it, and `===` releases it on its own. Use several tracks for chords, as the demo does for its pad.

A cell reads `NOTE INSTRUMENT VOLUME EFFECT`, for example `C-4 02 64 C80`:

| Column | Values |
|---|---|
| Note | `C-4` is middle C. `===` is a note-off. |
| Instrument | Hex number from the instrument list. Empty means "the same as before". |
| Volume | Velocity `00`–`7F`. Empty plays at `64`. A volume on its own changes the sounding note. |
| Effect | A letter or digit and a hex parameter, see below. |

### Effect commands

| | Effect | Parameter |
|---|---|---|
| `0xy` | Arpeggio | Cycles the note, +x and +y semitones, every tick |
| `1xx` / `2xx` | Slide up / down | xx/16 semitones per tick |
| `Gxx` | Glide | Glide to the new note over xx ticks, without retriggering |
| `Cxx` | Cutoff | Shifts the instrument's cutoff: `80` none, `00` four octaves down, `FF` four up |
| `Qxx` | Resonance | Adds resonance |
| `Mxx` | Mod wheel | Extra vibrato |
| `Pxx` | Pan | `00` left, `80` centre, `FF` right |
| `Dxx` | Delay | Starts the note xx ticks late |
| `Kxx` | Cut | Releases the note after xx ticks |
| `Rxx` | Retrigger | Retriggers the note every xx ticks |
| `Fxx` | Tempo | Sets the tempo to xx BPM |

A row has six ticks. Cutoff, resonance, vibrato and pan apply to the whole instrument and stay until changed or the song stops, so a `C` command every bar makes a slow filter sweep (the demo's arpeggio does this).

### Keys

| Key | Does |
|---|---|
| Space | Play / stop (Shift: from the cursor row) |
| Enter | Play the pattern from the cursor row |
| Esc | Edit mode on / off |
| `Z S X D C V G B H N J M` and `Q 2 W 3 E R 5 T 6 Y 7 U` | Play notes over two octaves; in edit mode they are written in |
| `1` or `` ` `` | Note-off |
| `[` `]` | Octave down / up (Shift: step size) |
| `0`–`9`, `A`–`F` | Type instrument, volume and effect values |
| Arrows, Tab, Page Up/Down | Move around |
| Shift + arrows, or drag | Select a block |
| ⌘/Ctrl + C, X, V | Copy, cut, paste |
| ⌘/Ctrl + ↑ ↓ | Transpose a semitone (Shift: an octave) |
| Delete, Backspace | Clear the field (Shift: the whole cell) |
| Alt + ↑ ↓ | Previous / next instrument |
| ⌘/Ctrl + Z, Shift + ⌘/Ctrl + Z | Undo, redo |
| F1, F2, F3 | Tracker, synth panel, mixer |

Press `?` in the app for the same list.

## How it works

### One engine, three places

The sound engine (`src/engine`) is plain TypeScript with no Web Audio nodes in it. It renders blocks of samples into two arrays. That lets the same code run in three places:

- in an **AudioWorklet** on the browser's audio thread, for playback;
- in a **Web Worker**, to render the WAV export, so the file sounds exactly like playback;
- in **Node**, for the tests and the scripts that render the demo and every preset to WAV files.

The page and the worklet talk through messages. The page sends the song after each edit (it is small) and sends patch changes the moment a knob turns. The worklet sends back the playhead and the meter levels 30 times a second.

### A voice

```
 OSC 1 ─┬─(sync, cross-mod)─ OSC 2
 SUB ───┤                              ┌─ filter env
 NOISE ─┴─► mixer ─► FILTER ─► HPF ─► VCA ◄─ amp env
                       ▲               ▲
                 LFO, keyboard,     velocity, tremolo
                 velocity, drift
```

- **Oscillators** use PolyBLEP: a naive waveform with each sharp edge rounded off over a sample, which removes most of the aliasing for very little work. The pulse is AC-coupled, so changing its width does not shift it off centre.
- **Filters** are all zero-delay-feedback designs (Zavalishin's topology-preserving transforms). They stay in tune up to the top of the range and stay stable under fast modulation. The ladder saturates at every stage and loses bass as the resonance rises, as the transistor ladder does; the OTA cascade saturates only at its input and keeps a rounder resonance; the state-variable filter saturates its band-pass state to tame the peak.
- **Envelopes** charge towards a target above full scale, like a capacitor aiming past a comparator level, so the attack has the curved shape of old envelopes. A retriggered note starts from wherever the envelope is.
- **Drift.** Each voice has three slow random wanderers (two for the oscillators' pitch, one for the cutoff), and every note rolls small fixed errors in pitch, cutoff and envelope times. The model sets how far they go: Heirloom drifts the most, Reverie (with its digitally controlled oscillators) the least.
- **Control rate.** Pitch, cutoff and the LFO update every 16 samples (3 kHz at 48 kHz); the oscillators, filter and amp envelope run every sample.

### The tracker

The sequencer counts ticks, six to a row. The engine splits each audio block at tick boundaries, so a note starts on the exact sample of its row whatever the block size. A test checks this: a kick on row 8 at 120 BPM must start within a millisecond of 1.0 s.

### Effects

- **Chorus:** one delay line read by a triangle LFO, the left and right taps moving in opposite directions, with a dark wet path. The three modes use the classic rates (0.5 Hz, 0.8 Hz and a fast 9.75 Hz shimmer).
- **Tape echo:** the delay time glides when it changes, so the pitch warps like a tape machine; wow (0.6 Hz) and flutter (6.3 Hz) move the read head; each repeat passes through a low-pass, a high-pass and a soft saturator.
- **Hall:** a predelay, four all-pass diffusers, then an eight-line feedback delay network mixed by a fast Hadamard transform. Half of the lines slowly change length, which smears the tail into a cloud instead of a metallic ring. Each line's gain is set so it falls 60 dB in the decay time.
- **Master:** a slow glue compressor, asymmetric tape saturation (unity gain when quiet, rounder and richer when loud), the Age stage (a short delay line wobbled at 0.53 Hz and 7.1 Hz, a roll-off and hiss scaled by the programme level) and a soft limiter.

### Tests

`npm test` runs Vitest checks:

- **DSP:** every oscillator plays at the right pitch and stays in range; every filter stays stable at full resonance across a sweep from 20 Hz to 20 kHz; the ladder self-oscillates; the envelope's attack takes the time it says; the fast tanh stays within 0.002 of the real one.
- **Instruments:** every model plays in tune; voices free themselves after release; unison stacks and mono glides; 40 notes at once never break the voice allocator; every factory preset makes a clean, finite, not-too-loud sound; every drum sounds and dies away; a closed hat chokes an open one.
- **Sequencer:** notes land on their rows with the right velocity; delay, cut, retrigger, arpeggio, glide and the instrument effects happen on the right ticks; mute and solo; the order list loops; the sample-accurate timing check above; the demo renders without clipping.
- **Songs:** note names round-trip; damaged song files are repaired rather than rejected; the demo survives a save and load unchanged.

### Mixing by measurement

The demo's mix and the preset levels were set by rendering each instrument alone in Node, measuring its level before the master bus, and setting volumes to place each one where it belongs. During development the renders were also scored with Meta's [Audiobox Aesthetics](https://github.com/facebookresearch/audiobox-aesthetics) model (enjoyment, usefulness, complexity and production quality, 1 to 10) as a rough second opinion. It caught an imbalanced first mix and a saturation stage that capped every peak. It turned out to judge the arrangement far more than small changes of tone.

## Running locally

You need Node 22.12 or newer.

```sh
npm install
npm run dev        # http://localhost:5173
npm test
npm run build      # static site in dist/
```

Each change bumps the version in `package.json` and adds an entry with the day's date to [CHANGELOG.md](CHANGELOG.md). The app shows the version in the top bar and the changelog under **What's new**, and a test fails if the newest entry and `package.json` disagree.

Other scripts:

```sh
npm run render-demo                                   # demo.wav, rendered in Node
npx vite-node scripts/render-presets.ts out/          # every preset playing a phrase
npm run screens                                       # README screenshots (dev server running)
```

## Project structure

```
src/
  engine/           the sound, with no Web Audio in it
    dsp/            oscillators, filters, envelopes and LFO, saturation and drift
    fx/             chorus, tape echo, hall reverb, master bus
    synth.ts        voices and the polyphonic instrument
    drums.ts        the drum machine
    sequencer.ts    tracker playback
    engine.ts       instruments + sequencer + effects
    worklet.ts      runs the engine on the audio thread
    render-worker.ts  WAV export
  song/             the song format, parameters, presets and demo song
  audio/host.ts     the AudioContext and the worklet node
  ui/               tracker, synth panel, mixer, sidebar, piano, files
tests/              Vitest
scripts/            rendering and screenshot scripts
```

Built with TypeScript and Vite, with no runtime dependencies besides two self-hosted fonts (Barlow Condensed and IBM Plex Mono).

## Deploying to GitHub Pages

`.github/workflows/deploy.yml` runs the tests, builds and publishes `dist/` on every push to `main`. In the repository's settings, set Pages to deploy from GitHub Actions.

## Limitations and ideas

- Desktop first: the tracker needs a keyboard, and the layout wants a wide window.
- The model names are only labels for a character; Afterglow does not try to copy any instrument's circuits exactly.
- Ideas: per-instrument effect sends in the pattern, a step-sequencer view for drums, pitch-bend and mod-wheel from MIDI, a second LFO, and importing samples for a sampler instrument.

## Built with AI

Afterglow was built by Claude Code (Claude Opus 5.5) from a short brief: a web-based vintage analog synthesizer with organic, lush sounds, and a tracker to compose with. Claude wrote the DSP, the tracker, the interface, the presets, the demo song and the tests, rendered the instruments in Node to balance the mix by measurement, and drove the app in headless Chromium to check it and take the screenshots.

## License

MIT
