# Adding things

Recipes for programmers who want to change something, from easiest to largest. [Architecture](architecture.md) shows where things are, and [Synths, from the beginning](synth-basics.md) explains the words. Run `npm test` after each: it plays every preset and song and says if one is silent, too loud or broken.

- [A preset](#a-preset)
- [A song](#a-song)
- [The song generator](#the-song-generator)
- [An effect command](#an-effect-command)
- [A knob](#a-knob)
- [A drum sound](#a-drum-sound)
- [A machine](#a-machine)
- [A new kind of instrument](#a-new-kind-of-instrument)
- [A theme](#a-theme)
- [A release](#a-release)
- [A preview](#a-preview)
- [A new computer](#a-new-computer)

## A preset

Add an entry to [`factory.ts`](../src/presets/factory.ts). List only what differs from the defaults in [`params.ts`](../src/song/params.ts):

```ts
synth('Night Bus', 'Pads', REVERIE, {
  cutoff: 900, resonance: 0.2, filterEnv: 0.3,
  aA: 1.2, aR: 3,              // slow in, slow out
  chorus: 2, vintage: 0.6,
}, { volume: 0.5, reverbSend: 0.5 }),   // a starting point for the mixer
```

Hear it without opening the app: `npm run render-presets -- out/ "night bus"`.

## A song

You can write one in the app and share it as a link or a file. The built-in ones are code, which suits patterns with a system to them. This is a whole song:

```ts
import { findPreset } from '../presets/factory';
import { instrumentFromPreset } from '../presets/preset';
import type { Song } from '../song/types';
import { blankSong } from './blank';
import { HAT, KICK, melody, put } from './compose';

const BASS = 0;
const KIT = 1;

export function nightBus(): Song {
  const song = blankSong();
  const [p] = song.patterns;       // 64 rows, 8 tracks
  song.title = 'Night Bus';
  song.bpm = 80;
  song.instruments = [
    instrumentFromPreset(findPreset('Bedrock Bass')),
    instrumentFromPreset(findPreset('Tunnel Kit')),
  ];
  // Row, note, and how many rows it lasts.
  melody(p, [[0, 'D-2', 12], [16, 'A#1', 12], [32, 'G-1', 12], [48, 'A-1', 12]], BASS, 0);
  for (let row = 0; row < p.rows; row += 4) {
    put(p, row, 1, row % 16 === 0 ? KICK : HAT, KIT, 0x50);
  }
  return song;
}
```

Add it to the list in [`songs/index.ts`](../src/songs/index.ts) and it appears on the demo tape, under **Songs**. Another cassette is one more entry in `TAPES`. With `hidden`, it is shown only if the address asks for it by its id, as in `?club`. The [suite](../src/songs/suite) shows how to go further: [`technique.ts`](../src/songs/suite/technique.ts) has the motif, drifting arpeggios, and small human errors. The [classical pieces](../src/songs/classics) are written as lines of notes from the first bar to the last, and cut into patterns at the end. Their [club versions](../src/songs/club) draw the drums, basses and chords as rows of characters, one for each row of the pattern. `npm run compare-score -- "Prelude in C" score.mid` compares a song with a score, given as a MIDI file, and prints the notes that are missing.

## The song generator

[`songs/generate/`](../src/songs/generate) writes a whole song from a number, for **Surprise me**. The same number always gives the same song. [How the generated songs are made](generated-songs.md) explains the rules. This section is about changing them.

[`plan.ts`](../src/songs/generate/plan.ts) decides first what the song will be: its style, mood, key, chords, sections and sounds. Every part then reads that plan, which is why they fit together.

| To change | Edit |
|---|---|
| Styles | [`styles.ts`](../src/songs/generate/styles.ts): for each one its tempo, its sections, how the bass and the arpeggio may play, and which sounds may be used. A new style is one more entry in the list |
| Drums without a kick | [`percussion.ts`](../src/songs/generate/percussion.ts) |
| Grooves and fills | [`grooves.ts`](../src/songs/generate/grooves.ts). They are drawn as grids with one character for each sixteenth, so a new one can start as a copy of another. [`drums.ts`](../src/songs/generate/drums.ts) plays them |
| Scales and chord progressions | [`moods.ts`](../src/songs/generate/moods.ts). A new scale is one more entry in the list. `share` says how often it comes up |
| How chords are built and played | [`harmony.ts`](../src/songs/generate/harmony.ts) |
| Rhythms and shapes of a tune | [`rhythms.ts`](../src/songs/generate/rhythms.ts), with a list of rhythms for each time signature |
| How often each time signature comes up | `METER_SHARES` in [`plan.ts`](../src/songs/generate/plan.ts) |
| How a tune is made | [`melody.ts`](../src/songs/generate/melody.ts): one short idea, repeated, varied and answered. Of all the ways to fit it to the chords, it takes the one that sings best |
| Key changes, stops and other surprises | [`twists.ts`](../src/songs/generate/twists.ts). They change patterns that are otherwise finished, so most of them do not affect the other files |
| Bass, arpeggio, bells | [`parts.ts`](../src/songs/generate/parts.ts) |
| Who can play what | [`sounds.ts`](../src/songs/generate/sounds.ts). After adding a sound, run `npm run balance-sounds` to find its volume. A sound marked `guest` is used only by the styles that name it |

`npm run render-song -- 7 out.wav` renders song number 7. `npm run measure-songs -- 1 12` prints the loudness and the bass of the first twelve, or of a built-in song if it gets a title, and `npm run song-statistics` counts what a thousand tunes have in common. `npm run song-checksums` prints a checksum of the sound of every built-in song. It is the same before and after a change that should not be heard.

**Rolling a part again.** A generated song carries its `recipe`: the number, and how often each part was rolled. Each part has dice of its own, and each instrument has tracks of its own. So [`reroll.ts`](../src/songs/generate/reroll.ts) can write the song as it was and as it would be now, and copy over only the tracks that differ. Every instrument also remembers its `role`, and every pattern its `section`, so this works after someone has moved things around.

**When you change the generator.** A part rolled again has to fit a song that was written earlier. Almost any change, even one more groove to choose from, makes the same number give other notes. So raise `GENERATOR` in [`plan.ts`](../src/songs/generate/plan.ts) with it: songs kept before then stay as they are and lose their dice, rather than getting parts that do not fit. A test fails until you do. Volumes and knobs in `sounds.ts` can change freely.

## A time signature or a tuning

1. Add it to `METERS` in [`meter.ts`](../src/song/meter.ts) or `TUNINGS` in [`tuning.ts`](../src/song/tuning.ts). It then appears in the mixer. A tuning is twelve numbers, which say how many cents each key is moved, counted from the key it is built on.
2. The id is saved in songs, so it cannot change later.
3. For the generator, a tuning needs a mood that names it. A time signature needs grooves, patterns for timpani and the rhythm box, and rhythms for the tune. The type checker says which are missing.

## An effect command

1. Describe it in `EFFECTS`, in [`types.ts`](../src/song/types.ts). It then works in the grid and appears in the help.
2. Make it do something in [`sequencer.ts`](../src/engine/sequencer.ts): `processRow` for effects that act once, `processTick` for those that move within a row.
3. If it needs something new from an instrument, add a method to `SeqSink` and connect it in [`engine.ts`](../src/engine/engine.ts).
4. If its value stays until the next one, add it to `LASTING` in [`fill.ts`](../src/song/fill.ts), so that **Fill** can write the steps between two values.
5. Test it in [`sequencer.test.ts`](../tests/sequencer.test.ts). The others there record what the sequencer asked for, and on which tick.

## A knob

1. Describe it in [`params.ts`](../src/song/params.ts): id, label, range, default and curve. Choose a default that changes nothing, so that existing songs keep their sound.
2. Read it in [`readPatch`](../src/engine/instruments/synth/voice-params.ts), and use it in [`voice.ts`](../src/engine/instruments/synth/voice.ts).
3. Write its `help`: one plain sentence, shown when someone points at it. A test asks for it.
4. Put its id in the list `ALL` in [`panels.ts`](../src/song/panels.ts), and in `PANELS` for the machines that should have it on the front. The others show it under **More knobs**. The panel draws it from the description.

Saving, sharing, undo and presets need no changes.

## A drum sound

1. Add its name to the end of a drum's list in [`drum-sounds.ts`](../src/song/drum-sounds.ts). Songs save a sound by its place in the list, so the order must not change.
2. Add its recipe, in the same place, to [`recipes.ts`](../src/engine/instruments/drums/recipes.ts).

The panel gets its button, and the tests check that it sounds, stays in range and dies away.

## A machine

One more synth in the row, on the engine that is there:

1. Add its name to the end of `MODELS` in [`params.ts`](../src/song/params.ts), with what makes a plain sound on it in `MODEL_START`, and its hidden character in [`voice-params.ts`](../src/engine/instruments/synth/voice-params.ts). Songs save a machine by its place in the list, so the order must not change.
2. Describe it in [`machines.ts`](../src/song/machines.ts): mood, colour, what it is good for.
3. Give it a front panel in [`panels.ts`](../src/song/panels.ts), a few presets in [`factory.ts`](../src/presets/factory.ts), and choose there which one it starts with.
4. Build it in [`photograph.py`](../art/photograph.py), print it with [`reproduce.py`](../art/reproduce.py), and add both sizes of the photo to [`rack.ts`](../src/ui/synth/rack.ts).

No names of real makers in the app: a test looks for them. They belong in [the originals](originals/README.md), where a page about its model would be welcome.

## A new kind of instrument

A sampler, say, or an FM synth.

1. Add it to `InstrumentKind` and list its parameters in [`params.ts`](../src/song/params.ts).
2. Write a class that implements [`InstrumentEngine`](../src/engine/instruments/instrument.ts): start and stop notes, and add samples to a block.
3. Create it in `Engine.makeEngine`.
4. Add it to the row as [a machine](#a-machine), with a panel, a photo and a preset or two.

The tracker, mixer and effects treat all kinds alike.

## A theme

A theme is a stylesheet in [`src/styles/themes/`](../src/styles/themes) and a line in [`themes.ts`](../src/ui/themes.ts).

1. The stylesheet starts with a block for `[data-theme='name']` that sets the variables of [`tokens.css`](../src/styles/tokens.css): colours, fonts, and what a chosen button or a pattern row looks like. For many themes this is enough. [`plain.css`](../src/styles/themes/plain.css) is a good one to copy.
2. Rules for shapes and pictures go below it and start with `html[data-theme='name']`. [`without-paper.css`](../src/styles/themes/without-paper.css) has already taken away the cut edges, photos and dots by then.
3. The file is imported in [`index.css`](../src/styles/index.css), and the theme is added to the list in `themes.ts`. The dialog draws its card from the variables.
4. A theme shows no pictures of the synths unless it has a folder with them in [`src/assets/photos/`](../src/assets/photos), which is named in [`photos.ts`](../src/ui/synth/photos.ts). They are photographed by [`photograph.py`](../art/photograph.py) and finished in the style of the theme by [`theme_photos.py`](../art/theme_photos.py). Only those of the theme that is chosen are loaded.

`npm test` checks that no variable is missing and that the text has enough contrast. `npm run check-colours` prints which colours are hard to tell apart, also for people with colour blindness. The smoke test checks that the themes in [`scripts/smoke/themes.mjs`](../scripts/smoke/themes.mjs) fit in windows of several widths, and on a phone.

## A release

1. Set the version in `package.json` and run `npm install` to update the lock file.
2. Add an entry at the top of [CHANGELOG.md](../CHANGELOG.md), written for people who use the app. It is what they see under **What's new**.
3. Run `npm test`, `npm run smoke` and `npm run build`. After a change to playing, pausing or the lock screen, also run `npm run safari` and, on a Mac that nobody is using, `npm run mac-buttons`.
4. If the look changed, run `npm run screens` and `npm run gifs`.
5. Have the change reviewed, and fix what comes up.
6. Push to `main` once all of these have passed, and look at the site.

## A preview

Whatever is on the branch `preview` is published at [`/preview/`](https://zsombornagy.github.io/analog-synth/preview/), next to the regular site, once its tests pass. It is for trying out something large on real phones and computers before it replaces what people use.

It is the same app, built with `PREVIEW=1`. That adds a label in the top corner, and gives it songs of its own in the browser, so a mistake there cannot touch anyone's real ones. To bring songs along, use **Back up all** in one and open the file in the other.

The way it works: only `main` may publish, so [`preview.yml`](../.github/workflows/preview.yml) tests the branch, and then [`deploy.yml`](../.github/workflows/deploy.yml) runs on `main` and builds both. If the preview does not build, the site is published without it.

## A new computer

Everything that is needed is in the repository, apart from the key for pushing.

1. Install Node 22.12 or newer, clone the repository, and run `npm install` and `npx playwright install chromium webkit`.
2. To push, make a key with `ssh-keygen -t ed25519 -f ~/.ssh/afterglow_deploy`, and add the `.pub` file on GitHub under **Settings → Deploy keys**, with write access. The old key can be removed there.
3. In `~/.ssh/config`, a block `Host github-afterglow` with `HostName github.com`, `User git`, `IdentityFile ~/.ssh/afterglow_deploy` and `IdentitiesOnly yes` makes git use it. The address of the repository is then `git@github-afterglow:zsombornagy/analog-synth.git`.
4. The pictures of the synths are made with Blender and Python. What that needs is at the top of [`photograph.py`](../art/photograph.py), [`reproduce.py`](../art/reproduce.py) and [`theme_photos.py`](../art/theme_photos.py).
