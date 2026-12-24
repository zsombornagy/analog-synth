# How the sound works

This page is for the curious: how each sound is calculated, and why it is done that way. It expects a little programming, but no sound knowledge beyond [Synths, from the beginning](synth-basics.md), which explains words such as filter, envelope and LFO.

Everything here lives in [`src/engine`](../src/engine). None of it uses the browser's own audio nodes: it is arithmetic that fills arrays with samples, 48,000 times a second.

- [The path of a sound](#the-path-of-a-sound)
- [A voice](#a-voice)
- [Why it sounds old](#why-it-sounds-old)
- [Drums](#drums)
- [Effects](#effects)
- [Timing](#timing)
- [Mixing without ears](#mixing-without-ears)

## The path of a sound

```mermaid
flowchart LR
  Seq[Sequencer] --> I1[Instrument] & I2[Instrument] & I3[Drums]
  I1 & I2 & I3 --> V[Volume and pan] --> Mix((Mix))
  V -->|echo send| Echo[Tape echo] --> Mix
  V -->|reverb send| Hall
  Echo -->|a little| Hall --> Mix
  Mix --> Master[Glue, tape, age, limiter] --> Out[Out]
```

A *send* is a copy of an instrument that goes to an effect. The echo also feeds the hall a little, so repeats dissolve instead of stopping. See [`engine.ts`](../src/engine/engine.ts).

## A voice

Each note gets a [`Voice`](../src/engine/instruments/synth/voice.ts):

```
 OSC 1 ─┬─(sync, cross-mod)─ OSC 2 ─ OSC 3
 SUB ───┤                              filter envelope
 NOISE ─┴─► mixer ─► FILTER ─► HIGH-PASS ─► AMP ◄─ amp envelope
                       ▲                     ▲
             keyboard, LFO, velocity,    velocity, tremolo
             filter envelope, drift
```

**Oscillators.** A saw drawn naively has perfectly sharp edges, and sharp edges contain frequencies too high for digital sound to hold. They fold back down as harsh, out-of-tune whistles, called *aliasing*. It is what makes wheels seem to turn backwards on film, but in sound. A method called PolyBLEP rounds each edge over a sample or two, which removes most of it for very little work.

**One oscillator, several waves.** Reverie has only one main oscillator, like its original. **Pulse** adds a second wave read from the same position in the cycle, and the sub flips each time that cycle starts over. So all three move as one, without the slow beating of two oscillators. The chorus is there to bring the movement back.

**Bending.** One part of a voice can move another, faster than you can hear it move. Then it no longer sounds like vibrato, but like a new colour. Oscillator 2 can shake the pitch, the width and the filter of oscillator 1, and the filter envelope can bend its pitch and width. This is what Heirloom's original was famous for. It is also there that *Sync* works the other way round: A restarts with every wave of B, so bending A with the envelope does not change the note, only its colour.

**Layers.** Usually both oscillators go through the same filter and envelopes. On Cinema, oscillator 2 has a set for itself: a low-pass, a high-pass and two envelopes. That makes one key play two instruments. One can speak at once and the other swell in after it, like brass answered by strings. It takes about half as much computing again, so only sounds that use it pay for it. Colossus has it on its panel too, switched off to begin with.

**Sine.** A pure tone at the pitch of an oscillator that goes around the filter and straight to the amplifier. However far the filter closes, the note keeps its body.

**Ring modulator.** Multiplies the whole instrument with another tone. If that one is slow, the sound trembles. If it is fast, every note splits into two that do not belong to any scale, one above and one below, and you hear bells, clangs and broken radios. Its speed can sweep at the start of a phrase, which is a note played while no other is held.

**Feedback.** People used to run a cable from the Minimoog's output back into its input. Bedrock has a knob for it: what leaves the filter goes in again with the next sample, with a ceiling, so that the filter never starts to play notes of its own, as the real one could. A little makes the sound fatter, a lot makes it rough.

**Filters.** There are six, because the filter is most of an analog synth's identity. They are named after the circuits they imitate. The number is how steeply they cut: 12 or 24 dB quieter for every octave above the cutoff.

| Filter | First choice of | Behaviour |
|---|---|---|
| Ladder 24 | Bedrock | Four steps in a row, each overloading a little. Loses bass as resonance rises |
| OTA 24 | Reverie, Horizon | Overloads only at its input, so it is cleaner, with a rounder resonance |
| Round 24 | Heirloom | Four steps that can each only move so fast. Loud, bright sounds are rounded off instead of overloaded |
| SVF 24 | Colossus | Two filters in a row. Can sweep from keeping the lows, to only the middle, to only the highs. Colossus starts with it on the gentle slope, which uses just the first |
| SVF 12 | | That first one alone |
| Twin 12 | Cinema | Cuts from both sides at once, each with a resonance of its own, for a vocal, hollow sound |

For the ones called 24, **Slope** chooses where to take the sound out: at the end, which cuts steeply, or half-way through, which is gentler and leaves more air. It is on the panels of Horizon and Colossus, as on their originals.

All are *zero-delay feedback* designs. A simple digital filter feeds back its previous sample, and that tiny delay puts it out of tune and lets it blow up when moved quickly. These solve the loop exactly for each sample, so they stay in tune and stable however fast the cutoff moves.

**Envelopes.** The attack aims at a level above full and stops when it gets there, as a charging capacitor does. That gives the curved, slightly eager shape of old envelopes. A note struck again starts from wherever the envelope is, so there is no click.

**Voices.** Poly gives every note a voice, or a small stack of them. Mono gives everything to the last note. Unison puts a crowd on that one note. On Horizon the crowd is shared: one key gets all of it, a second key takes half, and four keys get a quarter each. A melody on one track of the tracker keeps the whole crowd and slides.

**Arpeggio.** On Horizon's panel, and under **More knobs** elsewhere. It stands in front of the synth, takes the notes you hold and plays them one at a time, on the song's own grid of beats, so it stays in time through changes of tempo and in a WAV file. A new chord starts at once and from its first note, even between two steps, and then finds the beat again. The code is in [`arpeggiator.ts`](../src/engine/instruments/arpeggiator.ts).

**Speed.** Pitch, cutoff and LFO are worked out every 16 samples, which is far faster than anyone can hear them move. Oscillators, filters and the amp envelope run on every one.

## Why it sounds old

Old instruments sounded alive because they were never quite right twice. Three things copy that:

1. **Every voice was built a little off** in pitch, cutoff, envelope time and where it stands, and stays that way. Notes go round the 16 voices, so a repeated note is never quite the same twice in a row, much as no two drums of a kit are tuned alike. A quarter of the error is new on each note. In mono and unison it all is, since the same voices play every note.
2. **Every voice wanders.** Three slow random movements bend its two oscillators and its cutoff while it sounds.
3. **Machines differ.** Heirloom wanders most. Reverie least, and hardly at all in pitch, as its original had a digital clock to keep it in tune.

The **Vintage** knob scales the first two together. On top of that, **Chorus** runs the sound through a delay whose length is swept by an LFO, left and right moving in opposite directions. It copies the chips of the time, which passed the sound along like a row of people handing on buckets, and dulled the highs on the way.

### Switching machines

All six synths are the same code with different settings. Which one an instrument is decides what a plain sound on it is, such as Reverie's single oscillator, Bedrock's three or Cinema's two layers, and five hidden numbers in [`voice-params.ts`](../src/engine/instruments/synth/voice-params.ts): how much it drifts, how much of that reaches the pitch, how hard the oscillators push the filter, a little more or less brightness, and how wide its voices stand. [The originals](originals/README.md) compares each with the real instrument.

When an instrument goes to another machine in the middle of a song, notes may still be sounding on the old one. The new machine takes over the ones being held, and the old one plays on under it for 40 thousandths of a second while it fades. So a long chord does not stop, and there is no click. Between a synth and the drums nothing is handed on, since a drum cannot be held.

## Drums

Each of the twelve drums has several sounds, listed in [`drum-sounds.ts`](../src/song/drum-sounds.ts).

**Machine** is the first of each, in [`drum-voice.ts`](../src/engine/instruments/drums/drum-voice.ts), built like the classic boxes. The kick is a sine that falls quickly in pitch. The snare is two tones and a burst of noise. Hats and the cymbal are several tones that do not fit together, with only the highs kept. The clap is several bursts of noise in quick succession.

**The others** describe an object being struck, as short [recipes](../src/engine/instruments/drums/recipes.ts) that [`struck-voice.ts`](../src/engine/instruments/drums/struck-voice.ts) plays:

- **The body** is up to eight tones that ring and fade, each at its own speed. Their spacing is what tells the ear the material. The tones of a drum skin are 1, 1.59, 2.14 and 2.3 times the lowest. A steel bar's are 1, 2.76 and 5.4, which is why *Rail* and *Pipe* sound like metal.
- **The noise** is up to two layers, for the stick, the wires or the air. A layer can darken as it fades, strike several times (*Hands*), or fall apart into single grains (*Seeds*, *Embers*).
- **Every hit differs** a little in the balance of its tones, as if struck in a slightly different place. A soft hit is also darker, not just quieter.

The new sounds were set to equal loudness by measurement, except where the machine itself was out of balance: its clap and rim are louder than its snare, and its shaker is hard to hear.

The knobs work on all of them. A closed hat cuts off an open one, as on a real kit. The whole kit then goes through its own drive, tone and small room.

## Effects

**Tape echo.** The read head's position moves with a slow wow and a faster flutter, so repeats waver. Each repeat passes through filters and soft saturation again, so they get darker and rounder until they are gone. Changing the time glides, and the pitch bends with it, as when a tape changes speed.

**Hall.** After a short pause, the sound is smeared so that it loses its edges, then enters eight echoes of different lengths that feed each other. A few passes later there are thousands of reflections, as in a real hall. Half of the echoes slowly change length, so the tail becomes a cloud rather than a metallic ring. Each pass loses just enough for the sound to fall by 60 dB, to a thousandth of its size, in the decay time you set.

**Master.** A slow *compressor* turns the loud moments down a little, which makes the instruments sit together. Then the tape rounds off the peaks. **Age** plays the result back off a worn tape: a wavering pitch, softer highs, and hiss that follows the music. Last, a *limiter* keeps anything from going over the top.

## Timing

The sequencer counts *ticks*, six to a row. Sound is made in blocks, but notes rarely start at the edge of one, so the engine cuts each block at the next tick:

```
block   |────────────────────────|────────────────────────|
ticks          ▲                        ▲
rendered |─────|─────────────────|──────|─────────────────|
```

Notes therefore start on the exact sample whatever the block size, and a WAV export matches what you heard. A [test](../tests/sequencer.test.ts) checks that a kick due at one second arrives within a millisecond of it.

## Mixing without ears

The songs were written and mixed by an AI that cannot listen, so every decision needed a number.

1. **Level by instrument.** `npm run measure-mix -- "Something Moves"` renders each instrument alone and prints its loudness in every section. This is where it showed that a pad was drowning the piano, and that the bass was more than 8 dB too quiet.
2. **Peaks and clipping.** Every render is checked for peaks that are too high and for broken samples. The tests repeat this for all songs and presets.
3. **A second opinion.** Renders were scored with Meta's [Audiobox Aesthetics](https://github.com/facebookresearch/audiobox-aesthetics), a model trained on people's ratings of audio. Changes were compared one at a time. For the suite, a quieter pad with more chorus raised the score in every section, and a brighter pad always lowered it.

The scores are a rough guide. They notice an unbalanced mix, but react far more to the arrangement than to small changes in tone.
