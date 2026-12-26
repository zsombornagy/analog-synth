# Architecture

Afterglow is about 11,500 lines of TypeScript without a framework. This page is for programmers: how the code is divided, and why.

## Layers

```mermaid
flowchart BT
  engine --> song
  presets --> song
  songs --> presets
  audio --> engine
  state --> songs & audio
  ui --> state
```

Each folder in `src/` may import only from those below it. [A test](../tests/architecture.test.ts) enforces it, so the rule cannot quietly wear away.

| Folder | Job | Knows nothing about |
|---|---|---|
| [`song/`](../src/song) | What a song *is*: its types, parameters, the [machines](../src/song/machines.ts), validation, share links, and functions that edit it | Sound, screens |
| [`engine/`](../src/engine) | Turns a song into samples | Browsers, screens |
| [`presets/`](../src/presets) | Named sounds | How they are played |
| [`songs/`](../src/songs) | The built-in songs, written in code, and the [generator](extending.md#the-song-generator) of new ones | How they are played |
| [`audio/`](../src/audio) | Connects the engine to the browser's audio, and MIDI | Screens |
| [`state/`](../src/state) | The current song, cursor and playback; undo and autosave; the saved songs | How any of it looks |
| [`ui/`](../src/ui) | What you see and press | |

The two lowest layers are pure: data in, data out. That is what makes them easy to test, and why one engine can run in three places.

## One engine, three places

Browsers calculate sound on a thread of its own, in a small program called an AudioWorklet, so that a busy page cannot make it stutter. The same engine also runs in two other places:

| Where | Entry point | For |
|---|---|---|
| AudioWorklet, on the browser's audio thread | [`worklet.ts`](../src/engine/worklet.ts) | Playing live |
| Web Worker | [`export-worker.ts`](../src/engine/export-worker.ts) | WAV export, without freezing the page |
| Node | [`offline.ts`](../src/engine/offline.ts) | Tests and the scripts |

The page talks to the worklet only through the messages in [`protocol.ts`](../src/engine/protocol.ts). It sends a copy of the song after each edit, which is simple and always right, since songs are small. A turning knob sends only its instrument's patch, as that happens many times a second. The worklet reports its position on each row, and when the row began, and 30 times a second the meter levels and the keys the song is playing. A note that came and went in between is in the report too, so the piano misses nothing. In a pause the engine stands still.

Next to the song, the page plays [a silent audio element](../src/audio/silent-track.ts). Safari passes the buttons of the lock screen, a car or headphones on to the page only while such an element is there. For a page with nothing but an `AudioContext`, it shows the buttons for the next and the last song but ignores them, and its pause button stops the sound without telling the page. In a pause the element is paused and the context switched off, as Safari would otherwise send the play button to the context.

## The store

[`store.ts`](../src/state/store.ts) holds everything that can change and is the only thing that changes it. Views read from it, call its methods, and redraw when it says so:

| Event | Means | Who listens |
|---|---|---|
| `song` | The song changed: `'all'` of it, or only `'cells'` | Tracker, sidebar, mixer |
| `library` | Another song was opened, or the saved songs or cassettes changed | Songs window, the way back, title |
| `cursor` | Cursor, selection, octave, step or edit mode moved | Tracker, header, status bar |
| `instrument`, `view` | Another instrument or page was chosen | Panels |
| `transport`, `meters` | Playback moved | Playhead, meters, lights, the piano |
| `notes` | A live note started or stopped | The piano |
| `midi` | A MIDI keyboard was plugged in or out, split, or given another instrument | The strip above the piano, the piano |
| `status` | There is something to tell the user | Status bar |

The notes that someone plays by hand, and what a MIDI keyboard is set to, are in [`live-notes.ts`](../src/state/live-notes.ts), as `store.live`.

There are two ways to change a song:

- `store.change(fn)` for one-off edits. It records undo, runs `fn` on the song, and redraws.
- `store.tweak(fn, gesture)` for drags. The same `gesture` merges into a single undo step, and views are not redrawn, because that would pull the knob out from under the pointer.

Undo keeps whole snapshots of the song. It is less clever than recording each edit's opposite, and it cannot be wrong. What a step changed is found by comparing the two snapshots, in [`compare.ts`](../src/song/compare.ts), so no edit has to describe itself.

## The saved songs

[`song-library.ts`](../src/state/song-library.ts) keeps every song in the browser's `localStorage`, one entry each, so two open tabs with different songs leave each other's alone. [Your songs](your-songs.md) describes it from the outside.

| Key | Holds |
|---|---|
| `afterglow.songs.v1.<id>` | A song, its cassette, when it was made and changed, and when it went to the trash |
| `afterglow.tapes.v1.<id>` | A cassette's name, and the order of its songs once one was moved. My songs has an entry only once it is renamed or put in order |
| `afterglow.open.v1` | The song to open next time, also kept per tab |
| `afterglow.lastBackup.v1` | When the last backup was made |
| `afterglow.song.v1` | The only song of versions before 0.14, moved into the list when found |

The store knows two kinds of open song. One with a `songId` is saved after each change. One without is a demo or an empty song that nobody has changed: `store.visit` opens it, and the first change gives it an id. Muting and soloing do not count, as they are part of listening.

When someone leaves the song they are working on, the store remembers it with its undo history and cursor, until they return or change another song.

### Why `localStorage`

A database (IndexedDB) has far more room, but only saves in the background, and a browser does not promise to finish that when the page closes. `localStorage` is done at once, so the last change is safe even on a phone that shuts the page. It holds about five million characters. Empty cells are left out, as in a share link, which brings a song as long as the demos down to about 25 to 45 thousand, a tenth of its full size. In Chromium and WebKit, 146 of them fit.

That leaves no room for a history of earlier versions, as each would be another whole copy. If that is ever added, it belongs in IndexedDB, with the songs staying where they are.

### Rules that keep songs from getting lost

- Nothing replaces a song, except saving that same song. What comes from a file, a link or a backup is added next to the others.
- Only `purge` deletes, and only from the trash.
- If there is no room to save the open song, the store does not open another one or delete it, until it has been saved as a file. A backup takes the open song from memory in that case.
- `restoreBackup` adds what is missing and counts what did not fit. A song that is here but different stays, and the other comes in as a copy, once.
- A song changed in another tab is shown as that tab left it, unless this tab has changes of its own.
- A backup is JSON: `app: 'afterglow'`, `kind: 'backup'`, a `format` number, and the cassettes and songs as they are stored. A new `format` must still read the older ones.

## Machines

The six synths and the drum machine look like seven instruments, and are two: `kind` is `synth` or `drums`, and a synth's `patch.model` says which of the six. [`machines.ts`](../src/song/machines.ts) turns those two fields into one list, so the rest of the app can treat all seven alike and old songs open as they are.

`switchMachine` puts an instrument on another one. It changes the name and the patch, and nothing else: notes and the mixer strip stay. The sound it had goes on the instrument's `shelf`, under the id of its machine, and comes back from there. The shelf is saved with the song and in files, but left out of share links, which should be short.

The panel for each is a list of sections in [`panels.ts`](../src/song/panels.ts). What is not on the front goes under **More knobs**, by comparing with the list of everything, so no control can be forgotten. A test checks that each is there exactly once.

## The preview

The branch `preview` is published next to the site, from the same address, so the browser would give both the same `localStorage`. [`version.ts`](../src/version.ts) has `storageKey`, which puts the preview's songs and presets under other names. Anything new that is stored has to go through it. [How to use it](extending.md#a-preview).

## What happens when you press a key

Pressing `Z` in the tracker, in edit mode:

```mermaid
sequenceDiagram
  participant K as shortcuts.ts
  participant P as pattern-keys.ts
  participant S as store
  participant G as grid.ts
  participant W as Audio thread
  K->>P: not a global shortcut, so pass it on
  P->>S: live.noteOn(60)
  S->>W: noteOn
  W-->>W: a voice starts in the next block
  P->>S: change(write C-4 into the cell)
  S->>G: song: 'cells'
  S->>W: the new song
  S-->>S: autosave, once things are quiet
  P->>S: advance() to the next row
  S->>G: cursor
```

While the song plays, the note goes through [`recorder.ts`](../src/state/recorder.ts) instead. It compares the moment of the key press with what is coming out of the speakers at that time, which is a little behind the engine, and picks the nearest row. It writes only into rows that have begun already. The engine would otherwise play the note a second time, while its key is still down.

## What plays next

[`player.ts`](../src/state/player.ts) knows what follows when a song ends: the next one on a cassette, another generated song, or nothing, in which case the song repeats. It is the only place that decides this. Next and previous, a click in the list of songs and the end of a song all go through it, and everything on the page that shows what is playing asks it.

It does not work out from the open song how that came to be open. When the player opens a song, it remembers where that is from. For the rest, the store says what happened:

| Event of the store | What the player does |
| --- | --- |
| `opened`, and it was not the player | Someone chose this song, so nothing follows it |
| `work` with `changed` | It is a song of their own now, so nothing follows it |
| `work` with `kept` | Remembers under which id a generated song was saved, and goes on |
| `library` | If the song is no longer on the cassette, the cassette ends |
| `ended` | Opens what follows |

`library` only says that something is different. An earlier version had the state in several files, which each guessed from such events and from ids what had happened. Copying, undoing or a second tab could make them disagree.

## The interface

Plain DOM, with a small helper in [`dom.ts`](../src/ui/dom.ts): `h('div', { class: 'x' }, ...children)`. A view is a class or a function that builds its elements, subscribes to the store, and redraws itself.

- [`app.ts`](../src/ui/app.ts) puts the parts together and does nothing else.
- [`shortcuts.ts`](../src/ui/shortcuts.ts) handles keys that work everywhere and passes the rest to the tracker's [`pattern-keys.ts`](../src/ui/tracker/pattern-keys.ts).
- [`grid.ts`](../src/ui/tracker/grid.ts) writes rows as HTML text, since a pattern can hold thousands of cells and this is much faster than building each element.
- [`playhead.ts`](../src/ui/tracker/playhead.ts) works out where the song is between two rows, so the pattern can scroll smoothly although the audio thread only reports whole rows.
- [`controls/`](../src/ui/controls) draws a knob or a switch from a parameter's description, so panels are lists of names rather than code.
- [`listening.ts`](../src/ui/listening.ts) is the screen for listening. Like the strip above the pages and the buttons of the lock screen in [`now-playing.ts`](../src/ui/now-playing.ts), it shows what the [player](#what-plays-next) says and passes clicks on to it.
- [`drag-list.ts`](../src/ui/drag-list.ts) moves the items of a list with the mouse, for the song order and for cassettes.
- Dialogs are the browser's own `<dialog>`, which handles focus and Esc.
- Colours, fonts and the scissor-cut outlines are variables in [`tokens.css`](../src/styles/tokens.css).
- The stylesheets describe the magazine. The other [themes](extending.md#a-theme) are laid over it, each in one file, and the code does not know which one is on. Only [`scope.ts`](../src/ui/scope.ts), which draws on a canvas, asks for the colours again when the theme changes.
- Small screens use the same elements, arranged by [`phone.css`](../src/styles/phone.css). A `wide-only` or `narrow-only` class leaves something out of one layout. [`touch.css`](../src/styles/touch.css) is for fingers on a screen of any size.

## The song format

A song is JSON, described in [`types.ts`](../src/song/types.ts):

```jsonc
{
  "version": 1,
  "title": "First Light",
  "bpm": 88,
  "lpb": 4,                       // rows per beat
  "tpr": 6,                       // ticks per row
  "tracks": [{ "name": "Pad 1", "mute": false, "solo": false }],
  "instruments": [{
    "name": "Haven Pad", "kind": "synth",
    "patch": { "model": 2, "cutoff": 900 },   // every knob, by id
    "volume": 0.5, "pan": 0, "delaySend": 0.1, "reverbSend": 0.5   // and "mute" or "solo", if on, and "shelf"
  }],
  "patterns": [{
    "name": "Dawn", "rows": 64,
    "cells": [[{ "note": 60, "inst": 0, "vol": 100, "fx": "C", "param": 128 }]]
  }],                             // cells[row][track]; -1 is empty, note -2 is a note-off
  "order": [0],
  "fx": { "delayTime": 0.75, "reverbDecay": 4.5 }
  // "meter": "7/8" if it is not in 4/4, and "tuning": { "id": "rast", "key": 2 } if it is not tuned like a piano.
  // Generated songs also have a "recipe", a "role" for each instrument and a "section" for each pattern.
}
```

Anything from outside goes through `validateSong`, which fills in what is missing and clamps what is out of range, so an old or hand-edited file still opens. A new parameter needs a sensible default and nothing else: older songs pick it up.

Some things are promises to people's saved work, and must not change: the share-link format in [`link.ts`](../src/song/link.ts), the ids of parameters, [time signatures](../src/song/meter.ts) and [tunings](../src/song/tuning.ts), and the `afterglow.*` keys in the browser's storage.

The tuning is applied in the voices of the synths, when a pitch becomes a frequency. Everything before that, such as the sequencer, the arpeggiator and the piano on the screen, counts in ordinary keys.

## Tests

| | Checks |
|---|---|
| [`dsp`](../tests/dsp.test.ts) | Oscillators in tune, filters stable at full resonance, envelopes on time |
| [`synth-sound`](../tests/synth-sound.test.ts), [`synth-voices`](../tests/synth-voices.test.ts), [`drums`](../tests/drums.test.ts) | Every synth in tune, every preset clean, voices shared out and freed, hats choking |
| [`strip`](../tests/strip.test.ts) | A machine that is switched away fades out by itself |
| [`keys`](../tests/keys.test.ts) | The piano shows the notes a song plays, however short, and only those |
| [`sequencer`](../tests/sequencer.test.ts) | Notes on the right sample, each effect, every song without going over the top, exports the right length |
| [`song`](../tests/song.test.ts), [`edit`](../tests/edit.test.ts), [`fill`](../tests/fill.test.ts), [`history`](../tests/history.test.ts), [`compare`](../tests/compare.test.ts) | Files and links survive a round trip, editing, filling, undo, and what undo says |
| [`machines`](../tests/machines.test.ts) | Switching back and forth loses nothing and does not click, and every panel has every control |
| [`presets`](../tests/presets.test.ts), [`scope`](../tests/scope.test.ts) | Saved presets do not overwrite each other, the oscilloscope names the right pitch |
| [`generate`](../tests/generate.test.ts), [`reroll`](../tests/reroll.test.ts) | 200 generated songs are valid, singable and free of sour notes in every scale, tuning and time signature, and rolling one part leaves the others alone |
| [`tuning`](../tests/tuning.test.ts) | Tunings are heard, bends stay smooth, drums and untuned songs are left alone, and the tracker draws its bars in the right places |
| [`recorder`](../tests/recorder.test.ts), [`recorder-chance`](../tests/recorder-chance.test.ts) | What is played is written into the right rows, also in 600 performances made by dice |
| [`player`](../tests/player.test.ts) | What follows a song, also after hundreds of actions in a random order |
| [`live-notes`](../tests/live-notes.test.ts) | Keys let go of the instrument they started on, and a MIDI keyboard can be split |
| [`playhead`](../tests/playhead.test.ts) | The pattern scrolls evenly and stays with the song |
| [`architecture`](../tests/architecture.test.ts), [`changelog`](../tests/changelog.test.ts), [`docs`](../tests/docs.test.ts), [`names`](../tests/names.test.ts) | Layers, versions, that these pages match the code, and that the app names no other makers |
| [`npm run safari`](../scripts/safari.mjs) | Playing, pausing and the lock screen, in the engine of Safari |
| [`npm run mac-buttons`](../scripts/mac-buttons.mjs) | The button for the next song, in the real Safari of a Mac. It uses the mouse |
| [`npm run smoke`](../scripts/smoke.mjs) | The whole app, in a real browser. The checks are in [`smoke/`](../scripts/smoke) |
