# Future plans

This is a list of ideas for later versions. None of them is certain, and the order may change. Finished changes are in the [changelog](../CHANGELOG.md).

Many of the ideas about the synths come from two reviews that compared them with [the originals](originals/README.md) by reading the code and the old manuals.

## Next, probably

### Songs as recordings on the screen for listening

In a car with wired CarPlay, there is noise in the sound of Afterglow. Bluetooth is fine in the same car, and so are ordinary sound files over the cable. So the likely cause is how Safari sends live sound to the car, but this has not been proven.

Non-stop and cassettes could calculate each song first and play it as an ordinary recording. The tracker and the synths would stay live. The slider for the time on the lock screen might then work as well.

- **First step:** a test that appears only with `?recording` in the address, to hear in the car whether the noise is gone.
- **Drawbacks:** the first song starts after a short wait, and three minutes of music need about 35 MB of memory.
- **Not known:** whether a locked iPhone lets the page calculate the next song in time.

### Oscillators that move other knobs

Oscillator 2 on Heirloom, or 3 on Bedrock, could run very slowly and ignore the keys. It is then no longer heard as a tone, but can change other settings, for example the pitch or the filter. This was a common use on both originals.

This needs a **Low** switch and a **Keyboard off** switch per oscillator. On Heirloom the routes to pitch, width and filter are there already. Bedrock needs its own.

### Envelopes with a character of their own

An envelope is how a note starts and fades. All six synths use the same curve, although the originals did not. The start of a note depends mostly on this curve, so different ones may make the synths sound more different from each other than anything else on this list.

### One envelope for Reverie

The original has a single set of sliders for both brightness and loudness, and a switch to keep the loudness plain. It would make Reverie simpler and closer to the original.

### Small ones

- **Horizon in unison:** when two notes are held and one is released, the other stays thin. It should get all voices back.
- **Mono:** each note is a tiny bit out of tune in a new way. A single circuit is off in the same way each time. The difference is under 3 cents on most sounds, a thirtieth of the step between two keys.
- **MIDI keyboards:** the pitch wheel and the modulation wheel do nothing yet.

## Maybe

| Idea | Why it waits |
|---|---|
| A second effect column in the tracker, for a slide and a retrigger on the same note | It makes the grid wider, most of all on a phone. Until then, effects for the whole instrument can go [on a spare track](writing-music.md#effects-with-examples) |
| A simpler grid just for drums | |
| More drums for Heartbeat, such as congas and claves | First see which of today's sounds people use |
| Generating a single pattern, or only the chords and the mood, of a [generated song](extending.md#the-song-generator) | The dice change a part in the whole song now, which may be enough |
| Choosing the scale or the time signature of generated songs, as the style can be chosen | First see whether anybody misses it |
| Bedrock's release from its decay slider, and feedback taken from after the envelope | Close to the original, but small |
| Cinema's high-pass following the envelope | The same |
| Keys that react to how hard you keep pressing (aftertouch) | Very expressive on Cinema, but few keyboards send it |
| An instrument that plays recordings | Songs would get much larger, and no longer fit in a link |
| Earlier versions of a song | They need [another kind of storage](architecture.md#why-localstorage) |

## Not planned

- **As few voices as the originals had.** It would be more accurate, but it would only be a limitation.
- **Another filter for Colossus.** Its original had a chip that is closer to Round 24, Heirloom's filter. That filter can already be selected on Colossus, under **More knobs**, but it cannot change from low-pass to high-pass.
- **Copying recordings of real instruments.** We have none, and the machines are [modelled on the originals](originals/README.md), not exact copies.
- **Calculating the sound at twice the rate,** for fewer false tones at high drive. It needs about twice the computing, which is a lot for a phone, and nobody has reported hearing the problem.
