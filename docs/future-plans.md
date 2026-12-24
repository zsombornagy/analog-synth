# Future plans

Ideas for later, and what we think of them now. Nothing here is promised, and the order may change once more people have played with what is there. What is already done is in the [changelog](../CHANGELOG.md).

Many of the ideas about the synths come from two reviews that compared them with [the originals](originals/README.md) by reading the code and the old manuals.

## Next, probably

### Songs without end

A switch next to **Surprise me** that keeps going: it writes a song, plays it to its last chord, lets the hall ring out, and starts the next. A radio station of music nobody has heard before. **Keep it** still works for the one that is playing.

What it takes: the audio thread can already stop at the end of a song, as it does for an export. It would have to tell the page, which writes the next one. A phone with its screen off may let the page sleep in between, and that has to be tried on a real one.

### Oscillators that move other knobs

Let oscillator 2 on Heirloom, or 3 on Bedrock, run very slowly and ignore the keys. You then no longer hear it as a tone. It becomes a hand that turns other knobs: a slow wave in the pitch, or a filter that opens and closes by itself. On both originals this was a large part of how people used them.

What it takes: a **Low** switch and a **Keyboard off** switch per oscillator. On Heirloom the routes to pitch, width and filter are there already. Bedrock needs its own.

### Envelopes with a character of their own

An envelope is how a note starts and fades. All six synths share the same curve, although the originals did not. It is like hitting the same drum with different sticks: the punch of a synth is mostly here, so this may set them apart more than anything else on the list.

### One envelope for Reverie

The original has a single set of sliders for both brightness and loudness, and a switch to keep the loudness plain. It would make Reverie simpler and more itself.

### Small ones

- **Horizon in unison:** hold two notes and let go of one, and the other stays thin. Its voices should come back to it.
- **Mono:** each note is a tiny bit out of tune in a new way. A single circuit is off in the same way each time. The difference is under 3 cents on most sounds, a thirtieth of the step between two keys.
- **MIDI keyboards:** the pitch wheel and the modulation wheel do nothing yet.

## Maybe

| Idea | Why it waits |
|---|---|
| A second effect column in the tracker, for a slide and a retrigger on the same note | It makes the grid wider, most of all on a phone. Until then, effects for the whole instrument can go [on a spare track](writing-music.md#effects-with-examples) |
| A simpler grid just for drums | |
| More drums for Heartbeat, such as congas and claves | First see which of today's sounds people use |
| Rolling a single pattern, or only the chords and the mood, of a [surprise song](extending.md#the-song-generator) | The dice roll a part in the whole song now, and that may be enough |
| More styles for surprise songs | |
| Bedrock's release from its decay slider, and feedback taken from after the envelope | Close to the original, but small |
| Cinema's high-pass following the envelope | The same |
| Keys that react to how hard you keep pressing (aftertouch) | Very expressive on Cinema, but few keyboards send it |
| An instrument that plays recordings | Songs would get much larger, and no longer fit in a link |
| Earlier versions of a song | They need [another kind of storage](architecture.md#why-localstorage) |

## Not planned

- **As few voices as the originals had.** It would be true to them, but it only takes notes away.
- **Another filter for Colossus.** Its original had a chip that is closer to Round 24, Heirloom's filter. You can choose that on Colossus today, under **More knobs**, but it does not turn from low-pass to high-pass.
- **Copying recordings of real instruments.** We have none, and these are machines [inspired by the originals](originals/README.md), not copies.
- **Calculating the sound at twice the rate,** for fewer false tones at high drive. It costs about twice the work, which a phone would notice. It is worth it only if someone hears the problem.
