# How the sound works

This page explains how each sound is calculated, and why it is done that way. It assumes some programming knowledge, but no knowledge of sound beyond [Synths, from the beginning](synth-basics.md), which explains words such as filter, envelope and LFO.

Everything here lives in [`src/engine`](../src/engine). It does not use the browser's own audio nodes. It fills arrays with samples, usually 44,100 or 48,000 for each second.

- [The path of a sound](#the-path-of-a-sound)
- [A voice](#a-voice)
- [Variation between notes](#variation-between-notes)
- [Drums](#drums)
- [Effects](#effects)
- [Timing](#timing)
- [Mixing by measurement](#mixing-by-measurement)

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

A *send* is a copy of an instrument that goes to an effect. The echo also feeds the hall a little, so that the repeats fade into the reverb. See [`strip.ts`](../src/engine/strip.ts).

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

**Oscillators.** A saw wave with perfectly sharp edges contains frequencies that are too high for digital sound. They appear as lower tones that are out of tune, which is called *aliasing*. It is the same effect that makes wheels seem to turn backwards on film. A method called PolyBLEP rounds each edge over a sample or two, which removes most of it for very little work.

**One oscillator, several waves.** Reverie has only one main oscillator, like its original. **Pulse** adds a second wave read from the same position in the cycle, and the sub flips each time that cycle starts over. So all three move as one, without the slow beating of two oscillators. The chorus adds the movement that is missing.

**Bending.** One part of a voice can change another at the speed of an audible tone. The result is not heard as vibrato but as a different sound. Oscillator 2 can change the pitch and width of oscillator 1 and the cutoff of the filter, and the filter envelope can change the pitch and width of oscillator 1. Heirloom's original was known for this. On Heirloom, *Sync* also works in the other direction: A restarts with every wave of B, so bending A with the envelope changes the character of the sound but not the note.

**Layers.** Usually both oscillators go through the same filter and envelopes. On Cinema, oscillator 2 has a set for itself: a low-pass, a high-pass and two envelopes. One key then plays two sounds, which can start at different times. This needs about half as much computing again, so it is only calculated for sounds that use it. Colossus has it on its panel too, switched off to begin with.

**Sine.** A pure tone at the pitch of an oscillator that goes around the filter and straight to the amplifier. The fundamental tone stays audible even when the filter is nearly closed.

**Ring modulator.** Multiplies the whole instrument with another tone. If the other tone is slow, the loudness of the sound goes up and down. If it is fast, every note is replaced by two others, one above and one below, that usually do not belong to any scale. This sounds metallic or bell-like. Its speed can sweep at the start of a phrase, which is a note played while no other is held.

**Feedback.** Minimoog players connected the output back to the input with a cable. Bedrock has a knob for this: the output of the filter is added to its input with the next sample. The amount is limited, so that the filter does not start to oscillate by itself, as the real one could. Low settings make the sound thicker, and high settings make it rough.

**Filters.** There are six types, because the filter has a large influence on the character of an analog synth. They are named after the circuits they imitate. The number is how steeply they cut: 12 or 24 dB quieter for every octave above the cutoff.

| Filter | First choice of | Behaviour |
|---|---|---|
| Ladder 24 | Bedrock | Four steps in a row, each overloading a little. Loses bass as resonance rises |
| OTA 24 | Reverie, Horizon | Overloads only at its input, so it is cleaner, with a rounder resonance |
| Round 24 | Heirloom | Four steps that can each only move so fast. Loud, bright sounds are rounded off instead of overloaded |
| SVF 24 | Colossus | Two filters in a row. Can sweep from keeping the lows, to only the middle, to only the highs. Colossus starts with it on the gentle slope, which uses just the first |
| SVF 12 | | That first one alone |
| Twin 12 | Cinema | Cuts from both sides at once, each with a resonance of its own, for a vocal, hollow sound |

For the ones called 24, **Slope** chooses where to take the sound out: at the end, which cuts steeply, or half-way through, which is gentler and keeps more of the high frequencies. It is on the panels of Horizon and Colossus, as on their originals.

All are *zero-delay feedback* designs. A simple digital filter feeds back its previous sample, and that small delay puts it out of tune and can make it unstable when the cutoff moves quickly. These solve the loop exactly for each sample, so they stay in tune and stable however fast the cutoff moves.

**Envelopes.** The attack aims at a level above full and stops when it gets there, as a charging capacitor does. This gives the curved shape of analog envelopes. A note struck again starts from wherever the envelope is, so there is no click.

**Voices.** Poly gives every note a voice, or a small stack of them. Mono gives everything to the last note. Unison plays that one note with several voices. On Horizon the voices are shared: one key gets all of them, two keys half each, and four keys a quarter each. A melody on one track of the tracker uses all voices and slides between notes.

**Arpeggio.** On Horizon's panel, and under **More knobs** elsewhere. It takes the notes that are held and passes them to the synth one at a time, on the song's own grid of beats, so it stays in time through changes of tempo and in a WAV file. A new chord starts at once and from its first note, even between two steps, and then finds the beat again. The code is in [`arpeggiator.ts`](../src/engine/instruments/arpeggiator.ts).

**Speed.** Pitch, cutoff and LFO are worked out every 16 samples, which is far faster than anyone can hear them move. Oscillators, filters and the amp envelope run on every one.

## Variation between notes

On old instruments no two notes were exactly the same. Three things imitate this:

1. **Every voice has a small fixed error** in pitch, cutoff, envelope time and stereo position. Notes are given to the 16 voices in turn, so a repeated note is slightly different each time. A quarter of the error is new on each note. In mono and unison it all is, since the same voices play every note.
2. **Every voice drifts.** Three slow random movements change the pitch of its two oscillators and its cutoff while it sounds.
3. **The machines differ.** Heirloom drifts the most and Reverie the least, and hardly at all in pitch, as its original had a digital clock to keep it in tune.

The **Vintage** knob scales the first two together. On top of that, **Chorus** runs the sound through a delay whose length is swept by an LFO, left and right moving in opposite directions. It imitates the *bucket-brigade* chips of the time, which passed the sound through a long row of small storage cells and lost some of the high frequencies on the way.

### Switching machines

All six synths are the same code with different settings. Which one an instrument is decides what a plain sound on it is, such as Reverie's single oscillator, Bedrock's three or Cinema's two layers, and five hidden numbers in [`voice-params.ts`](../src/engine/instruments/synth/voice-params.ts): how much it drifts, how much of that reaches the pitch, how hard the oscillators push the filter, a little more or less brightness, and how wide its voices are in stereo. [The originals](originals/README.md) compares each with the real instrument.

When an instrument goes to another machine in the middle of a song, notes may still be sounding on the old one. The new machine takes over the ones being held, and the old one plays on under it for 40 thousandths of a second while it fades. So a long chord does not stop, and there is no click. Between a synth and the drums nothing is handed on, since a drum cannot be held.

## Drums

Each of the twelve drums has several sounds, listed in [`drum-sounds.ts`](../src/song/drum-sounds.ts).

**Machine** is the first of each, in [`drum-voice.ts`](../src/engine/instruments/drums/drum-voice.ts), built like the classic boxes. The kick is a sine that falls quickly in pitch. The snare is two tones and a burst of noise. Hats and the cymbal are several tones that do not fit together, with only the highs kept. The clap is several bursts of noise in quick succession.

**The others** describe an object being hit, as short [recipes](../src/engine/instruments/drums/recipes.ts) that [`struck-voice.ts`](../src/engine/instruments/drums/struck-voice.ts) plays:

- **The body** is up to eight tones that ring and fade, each at its own speed. The ear recognises the material from their spacing. The tones of a drum skin are 1, 1.59, 2.14 and 2.3 times the lowest. A steel bar's are 1, 2.76 and 5.4, which is why *Rail* and *Pipe* sound like metal.
- **The noise** is up to two layers, for the stick, the wires or the air. A layer can darken as it fades, strike several times (*Hands*), or fall apart into single grains (*Seeds*, *Embers*).
- **Every hit differs** a little in the balance of its tones, as if struck in a slightly different place. A soft hit is also darker, not just quieter.

The new sounds were set to equal loudness by measurement, except where the machine itself was out of balance: its clap and rim are louder than its snare, and its shaker is hard to hear.

The knobs work on all of them. A closed hat cuts off an open one, as on a real kit. The whole kit then goes through its own drive, tone and small room.

## Effects

**Tape echo.** The read head's position moves with a slow wow and a faster flutter, so repeats waver. Each repeat passes through filters and soft saturation again, so the repeats get darker as they fade. Changing the time glides, and the pitch bends with it, as when a tape changes speed.

**Hall.** After a short pause, the sound is spread out in time so that it loses its sharp start, and then enters eight echoes of different lengths that feed each other. A few passes later there are thousands of reflections, as in a real hall. Half of the echoes slowly change length, so that the end of the reverb does not sound metallic. Each pass loses just enough for the sound to fall by 60 dB, to a thousandth of its size, within the decay time.

**Master.** A slow *compressor* turns the loud moments down a little, which makes the mix more even. Then the tape stage rounds off the peaks. **Age** imitates a worn tape, with a wavering pitch, softer high frequencies, and hiss that follows the level of the music. Last, a *limiter* keeps the output below the maximum level.

## Timing

The sequencer counts *ticks*, six to a row. Sound is made in blocks, but notes rarely start at the edge of one, so the engine cuts each block at the next tick:

```
block   |────────────────────────|────────────────────────|
ticks          ▲                        ▲
rendered |─────|─────────────────|──────|─────────────────|
```

Notes therefore start on the exact sample whatever the block size, and a WAV export matches the live sound. A [test](../tests/sequencer.test.ts) checks that a kick due at one second arrives within a millisecond of it.

## Mixing by measurement

The songs were written and mixed by an AI that cannot listen, so its decisions were based on measurements.

1. **Level by instrument.** `npm run measure-mix -- "Something Moves"` renders each instrument alone and prints its loudness in every section. It showed, for example, that a pad was covering the piano, and that the bass was more than 8 dB too quiet.
2. **Peaks and clipping.** Every render is checked for peaks that are too high and for broken samples. The tests repeat this for all songs and presets.
3. **A listening model.** Renders were scored with Meta's [Audiobox Aesthetics](https://github.com/facebookresearch/audiobox-aesthetics), a model trained on people's ratings of audio. Changes were compared one at a time. For the suite, a quieter pad with more chorus raised the score in every section, and a brighter pad always lowered it.

The scores are a rough guide. They notice an unbalanced mix, but react far more to the arrangement than to small changes in tone.
