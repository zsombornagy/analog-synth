# Decisions

What was decided while Afterglow was made, and why. It is meant for whoever works on it next, so that settled questions do not have to be asked again. How things work is in [Architecture](architecture.md), and ideas for later are in [Future plans](future-plans.md).

## Sound and songs

- **Existing songs may sound different after an update.** An improvement to a synth is switched on for everybody, and not hidden behind an option. Few people use the app so far. Old songs must still open without errors, and this should be looked at again if many people start using it.
- **First Light stays as it is.** It was rewritten twice, once as a calmer opening (commit `3468752`) and once with irregular, broken drums (`f3cd0cf`). Both were worse than the first version, so that came back in 0.9.0.
- **The drums are good enough for now.** The sounds and kits of 0.10.0 and the choice for the songs in 0.11.0 were listened to and kept. The older ones are at commit `26da28c`.
- **Listening decides, not a score.** Programs that rate how music sounds, such as Audiobox Aesthetics, could not tell the drum kits apart in a mix. Loudness, peaks and clashing notes are measured, and the rest is heard.
- **Generated songs are mostly modal.** About four in five use a scale outside common pop, one in three has notes between the keys of a piano, and two in three are not in 4/4. This was asked for in 0.47.0, to have more variety. The numbers are `share` in [`moods.ts`](../src/songs/generate/moods.ts) and `METER_SHARES` in [`plan.ts`](../src/songs/generate/plan.ts).
- **The dice change a part in the whole song.** Rolling a single pattern was considered and left out for now.
- **Club Classics is hidden.** The pieces are fun, but the drum sounds and effects do not suit club music yet. The cassette is shown only with `?club` in the address.
- **Tunes by others are not included,** neither in the app nor as notes in the documentation. The exception is music so old that it belongs to everybody, on the cassettes [Classics and Club Classics](classics.md). The pages about [the originals](originals/README.md) name well-known songs and describe the settings of their sounds.

## Names

- **The app does not name other makers, their synths, or songs and artists.** Presets, themes and styles have names of their own. The composers of the classical pieces are named. The documentation may name them. [`names.test.ts`](../tests/names.test.ts) checks this, also for the changelog, because the app shows it.
- **Titles of generated songs are meant to be plausible, not funny.** The word "Projector" came up too often and is not used.
- **Folders for songs are called cassettes.**

## Look

- **The magazine look is the default.** It began as an experiment in 0.4.0. The dark look before it is at commit `2b41c32`, and lives on as the theme Amber.
- **Themes stay simple.** A theme is mostly a list of colours and fonts. One called Biomech, with drawn bones and pipes, was removed in 0.39.0, as it did not look good enough.
- **Pictures of the synths suit their theme.** Magazine has them printed, Amber has photographs in warm light, and Nineties has large pixels. Plain has none, as having no decoration is its point.
- **Fill writes into the cells,** as other trackers do, and is not a new kind of command. The steps can be seen and changed, and the song format stays the same. The column of the cursor decides between effects and volumes, so that filling one does not write the other.
- **The yellow line in the tracker goes from row to row,** and does not glide.
- **Writing patterns is for a computer.** The phone layout is for listening, playing and changing sounds.

## Behaviour

- **A click in the song order always jumps there while a song plays,** whether Follow is on or not.
- **The screen of a phone may switch off.** The music goes on when it is locked, so nothing keeps it awake.
- **Songs are kept in `localStorage`.** The reasons are in [Architecture](architecture.md#why-localstorage). A reminder suggests a backup, at most every three days.
- **A cassette keeps the order of its songs itself,** as a list of their ids. Moving one song then changes one small entry, and a song that is missing from the list still shows, at the end.
- **The code is minified, but not hidden.** It is open source under the MIT licence.

## Texts

The app, the documentation and the changelog are written plainly, the way a teacher explains something: not enthusiastic, not flowery, not clever, and without telling the reader what to do. Terms about synths are explained, as many readers play other instruments.

## What only a real phone can show

Some things cannot be tested on a computer. This is what was found out about them:

- **Lock screen.** Safari gives the buttons to an `<audio>` element, but not to a page that only has an `AudioContext`. That is why a [silent track](../src/audio/silent-track.ts) plays along. Some versions show the time of that track instead of the song, so it is kept at the same place. The source code of Safari sends a button to whichever of the two started last, and the engine only knows play and pause. If the slider on the lock screen cannot be moved, the engine has the buttons. The track therefore starts again when the page is hidden, and when the phone has paused it by itself. This needs iOS 16.4 or later.
- **Next and previous.** The symbols on the lock screen are chosen by the phone. The page can only say which buttons work. Without them, an iPhone puts buttons for ten seconds back and forward in their place, so they are there for every song and go through its cassette. Safari also forgets what it is told before the page has made its first sound, so the page says it again each time a song starts. It has to remember by itself whether a song was playing: Safari sets `playbackState` to `playing` on its own as soon as the silent track starts. The slider for the time is always there, and goes to that place in the song.
- **A pause.** Safari would give the play button to a running `AudioContext`, so that is switched off in a pause. The silent track starts again before the song does, because starting it can interrupt what sounds.
- **Noise in a car over a cable.** Over Bluetooth the sound is clean. One cause was that Safari keeps the sample rate that the speakers had when the sound was opened, so it is [opened again](../src/audio/host.ts) when that changes. Some noise is left. The next step is to play an exported WAV over the same cable. If that is clean, songs could be calculated ahead and played as a file while someone only listens.
- **MIDI keyboards** do not work in Safari, which has no Web MIDI. They work in Chrome.
