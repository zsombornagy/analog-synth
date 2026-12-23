# How the sound works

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

The echo also feeds the hall a little, so repeats dissolve instead of stopping. See [`engine.ts`](../src/engine/engine.ts).

## A voice

Each note gets a [`Voice`](../src/engine/instruments/synth/voice.ts):

```
 OSC 1 ─┬─(sync, cross-mod)─ OSC 2
 SUB ───┤                              filter envelope
 NOISE ─┴─► mixer ─► FILTER ─► HIGH-PASS ─► AMP ◄─ amp envelope
                       ▲                     ▲
             keyboard, LFO, velocity,    velocity, tremolo
             filter envelope, drift
```

**Oscillators.** A saw drawn naively has perfectly sharp edges, and sharp edges contain frequencies too high for digital sound to hold. They fold back down as harsh, out-of-tune whistles (aliasing). PolyBLEP rounds each edge over a sample or two, which removes most of that for very little work.

**Filters.** There are four, because the filter is most of an analog synth's identity:

| Filter | Used by | Behaviour |
|---|---|---|
| Ladder 24 | Heirloom, Bedrock | Saturates at every stage, and thins out in the bass as resonance rises |
| OTA 24 | Reverie, Horizon | Saturates only at its input, and keeps a rounder resonance |
| SVF 12 | Colossus | Gentler slope, and sweeps from low-pass through band-pass to high-pass |
| Twin 12 | Cinema | A low-pass and a resonant high-pass together, for a vocal, hollow sound |

All are *zero-delay feedback* designs. A simple digital filter feeds back its previous sample, and that tiny delay puts it out of tune and lets it blow up when moved quickly. These solve the loop exactly for each sample, so they stay in tune and stable however fast the cutoff moves.

**Envelopes.** The attack aims at a level above full and stops when it gets there, as a charging capacitor does. That gives the curved, slightly eager shape of old envelopes. A note struck again starts from wherever the envelope is, so there is no click.

**Speed.** Pitch, cutoff and LFO are worked out every 16 samples. Oscillators, filters and the amp envelope run on every one.

## Why it sounds old

Old instruments sounded alive because they were never quite right twice. Three things copy that:

1. **Every note rolls small errors** in pitch, cutoff and envelope time, and keeps them until it ends.
2. **Every voice wanders.** Three slow random movements bend its two oscillators and its cutoff while it sounds.
3. **Models differ.** Heirloom wanders most. Reverie least, as its original had digitally controlled oscillators.

The **Vintage** knob scales the first two together. On top of that, **Chorus** runs the sound through a delay whose length is swept by an LFO, left and right moving in opposite directions. It copies the bucket-brigade chips of the time, including their dull top end.

## Drums

Each of the twelve drums has several sounds, listed in [`drum-sounds.ts`](../src/song/drum-sounds.ts).

**Machine** is the first of each, in [`drum-voice.ts`](../src/engine/instruments/drums/drum-voice.ts), built like the classic boxes. The kick is a sine that falls quickly in pitch. The snare is two tones and a burst of noise. Hats and the cymbal are clashing square waves through a high-pass. The clap is several bursts of noise in quick succession.

**The others** describe an object being struck, as short [recipes](../src/engine/instruments/drums/recipes.ts) that [`struck-voice.ts`](../src/engine/instruments/drums/struck-voice.ts) plays:

- **The body** is up to eight tones that ring and fade, each at its own speed. Their spacing is what tells the ear the material. The tones of a drum skin are 1, 1.59, 2.14 and 2.3 times the lowest. A steel bar's are 1, 2.76 and 5.4, which is why *Rail* and *Pipe* sound like metal.
- **The noise** is up to two layers, for the stick, the wires or the air. A layer can darken as it fades, strike several times (*Hands*), or fall apart into single grains (*Seeds*, *Embers*).
- **Every hit differs** a little in the balance of its tones, as if struck in a slightly different place. A soft hit is also darker, not just quieter.

The new sounds were set to equal loudness by measurement, except where the machine itself was out of balance: its clap and rim are louder than its snare, and its shaker is hard to hear.

The knobs work on all of them. A closed hat cuts off an open one, as on a real kit. The whole kit then goes through its own drive, tone and small room.

## Effects

**Tape echo.** The read head's position moves with a slow wow and a faster flutter, so repeats waver. Each repeat passes through filters and soft saturation again, so they get darker and rounder until they are gone. Changing the time glides, and the pitch bends with it, as when a tape changes speed.

**Hall.** After a short pause, the sound is smeared by four all-pass filters, then enters eight delay lines of different lengths that feed each other. Half of them slowly change length, so the tail becomes a cloud rather than a metallic ring. Each line loses just enough on every pass to fall by 60 dB in the decay time you set.

**Master.** A slow compressor glues the mix, then tape saturation rounds the peaks. **Age** plays the result back off a worn tape: wow, flutter, softer highs, and hiss that follows the music. A soft limiter catches what is left.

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
2. **Peaks and clipping.** Every render is checked for peaks, stray DC offset and broken samples. The tests repeat this for all songs and presets.
3. **A second opinion.** Renders were scored with Meta's [Audiobox Aesthetics](https://github.com/facebookresearch/audiobox-aesthetics), a model trained on people's ratings of audio. Changes were compared one at a time. For the suite, a quieter pad with more chorus raised the score in every section, and a brighter pad always lowered it.

The scores are a rough guide. They notice an unbalanced mix, but react far more to the arrangement than to small changes in tone.
