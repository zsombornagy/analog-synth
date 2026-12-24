# Synths, from the beginning

This page explains what the parts of a synthesizer do. It assumes no knowledge of synths and compares them with acoustic instruments. [Writing music](writing-music.md) is about the notes.

- [The parts of a synth](#the-parts-of-a-synth)
- [An example](#an-example)
- [The controls](#the-controls)
- [A drum as a synth](#a-drum-as-a-synth)
- [Echo, reverb and tape](#echo-reverb-and-tape)
- [Units](#units)
- [Word list](#word-list)

## The parts of a synth

On an acoustic instrument, several things shape the sound at the same time. The sound of a drum depends on the skin, the shell and how it is hit. A synth has a separate part for each of these, with its own controls:

```mermaid
flowchart LR
  O[Oscillator<br>what vibrates] --> F[Filter<br>how bright it is] --> A[Amplifier<br>how loud it is] --> R[Echo and hall<br>the space around it]
  E[Envelopes<br>how it changes over time] --> F & A
```

| On an acoustic instrument | On a synth |
|---|---|
| The string, reed or skin that vibrates | **Oscillator** |
| The body, or a hand or cloth that muffles it | **Filter** |
| How it starts, rings and fades | **Envelope** |
| A player's vibrato | **LFO** |
| How hard you play | **Velocity** |
| The room | **Reverb** |

A saved setting of all the knobs is a **preset**, also called a *patch*, because the first synths were set up by patching their parts together with cables.

## An example

This is what happens to a plain sound as the main controls are changed. In [Afterglow](https://zsombornagy.github.io/analog-synth/), the **Init** button on the synth page gives such a sound. **Heirloom** is a good machine for it, because its panel shows all of these knobs.

1. The plain sound is a steady buzz. It contains many high frequencies.
2. Turning **Cutoff** down removes the high frequencies, and the sound gets duller, as if it came through a wall.
3. With **Reso** at about 70, the sound rings at the point where the filter cuts. Moving Cutoff then makes a "wow" sound.
4. With **A** under **Amp envelope** at about one second, the note fades in, like a cymbal played with soft mallets.
5. With **R** at about two seconds, the note keeps sounding after the key is released, like a drum without damping.
6. With **Vintage** at its maximum, the notes of a chord are slightly out of tune with each other, and the chord moves slowly.

Most synth sounds are combinations of these changes.

## The controls

Each machine shows its most important controls on its front panel. The others are at the bottom, under **More knobs**. The headings here are the usual names. Some panels use different ones: *Tone I* is oscillator 1, and *Wobble* is an LFO.

### Oscillator 1 and 2

An oscillator makes a tone by repeating one shape very quickly. The shape determines the character of the sound:

| Wave | Sound | Similar to |
|---|---|---|
| **Saw** | Bright and buzzing | Bowed strings, brass |
| **Pulse** | Hollow, reedy | A clarinet, old video games |
| **Tri** (triangle) | Soft | A flute |
| **Sine** | Pure, without overtones | A tuning fork |

Most synths have two oscillators, and Bedrock has three. **Detune** puts them slightly out of tune with each other. The combined sound then gets louder and softer in a slow, regular way. This is called *beating*, and it also happens on a drum head whose lugs are not evenly tuned. On drums it is usually unwanted. On synths it is used on purpose, because it makes a sound wider and less static.

**Width** changes the shape of the pulse wave, from hollow to thin and nasal. **Pulse**, on Reverie, adds that wave to the one you chose, from the same oscillator. With **Sync** and **Cross mod**, one oscillator affects the other, which gives harsh or bell-like sounds. Heirloom has a whole section for this, *Bending A*, where the second oscillator and an envelope can change the pitch, width and filter.

### Source

**Sub** adds a tone one octave lower. **Noise** is a hiss without a pitch. It is used for breath, wind, or the sound of snare wires.

### Filter

The filter removes part of the sound. It has more influence on the character of a synth than any other part.

- **Cutoff** is the frequency where it starts cutting. Everything above that point gets quieter, so a lower cutoff gives a duller sound. This type is called **low-pass**, because low frequencies pass through.
- **Reso** (resonance) emphasises the frequencies around the cutoff. At high settings this becomes a whistle.
- **HPF**, a **high-pass** filter, does the opposite and removes low frequencies.
- **Env amt** (envelope amount) is how far the filter envelope, below, opens the filter on each note.
- **Drive** overloads the filter, which adds distortion, from slight to strong.

The number after a filter's name says how steeply it cuts, in decibels per octave. **12** is a gentle slope and **24** a steep one, which removes the high frequencies more completely.

### Filter envelope and Amp envelope

An envelope describes how a note changes from start to end. It has four parts, called **ADSR**:

```
 loud │   ╱╲
      │  ╱  ╲______________
      │ ╱                  ╲
      │╱                    ╲
      └──A──D──────S─────────R──► time
       press            release
```

| | | It sets |
|---|---|---|
| **A** | Attack | How long the note takes to reach its full level. A drum hit has a short attack, a bowed string a long one |
| **D** | Decay | How long it takes to fall to the sustain level after that |
| **S** | Sustain | The level while the key is held. This is a level, not a time |
| **R** | Release | How long it takes to fade after the key is released |

The **amp envelope** controls the loudness and the **filter envelope** the brightness. The short, bright start of a synth bass and the slower opening of synth brass come from the filter envelope.

### LFO

A *low-frequency oscillator* is too slow to be heard as a note. It is used to change another setting up and down repeatedly. Applied to the pitch this is **Vibrato**, to the loudness **Tremolo**, and to the filter **Wah**. **PWM** changes the width of the pulse wave, which sounds similar to a slow chorus. The **S&H** shape (*sample and hold*) jumps to a new random value each time.

### Voice

A **voice** is everything needed to play one note.

- **Poly** gives each key its own voice, so chords are possible. A synth that can do this is called *polyphonic*, or a **polysynth**.
- **Mono** plays one note at a time, like a trumpet. It is common for basses and solos.
- **Unison** plays one note with several voices at once. On Horizon the voices are divided between the notes when more keys are pressed.
- **Glide** slides from note to note, like a trombone.
- **Vintage** makes every voice vary a little in pitch and brightness. The parts of old analog synths changed with temperature and age, and no two were exactly the same. This is part of their typical sound.

### Chorus

Chorus adds a copy of the sound with a slightly varying pitch, so that one instrument sounds like several playing together.

## A drum as a synth

The sound of a drum can be described with the same parts:

- The skin gives a **tone**, close to a sine, whose pitch falls quickly just after the hit. **Punch** on the kick sets how far it falls.
- The stick and the snare wires give a short burst of **noise**. **Snappy** on the snare sets how loud it is.
- The **envelope** has an immediate attack and no sustain, only a decay. **Decay** corresponds to damping: a short one is like a kick drum with a pillow inside, a long one like an open tom.
- **Velocity** is how hard the drum is hit. A soft hit is quieter and also darker.

The drum machine, **Heartbeat**, is built from these parts. Every drum has several sounds to choose from. **Machine** is the classic electronic one, where a soft hit is only quieter, as on early drum machines. Most of the others imitate real objects being struck, and with those a soft hit is darker too.

## Echo, reverb and tape

These effects are in the mixer and are shared by all instruments.

- **Echo** repeats the sound. This one imitates a tape echo, a machine that recorded sound on a loop of tape and played it back a moment later. Each repeat is duller than the one before.
- **Hall** is **reverb**: the many reflections of sound in a large room, too close together to be heard separately. **Decay** is how long they last. **Damping** is how quickly the high frequencies fade, as in a room with curtains and carpets.
- A sound without echo and reverb is called **dry**, and one with them **wet**. A **send** is how much of an instrument goes to the echo or the hall.
- **Wow** and **flutter** are slow and fast changes in the speed of a tape, which make the pitch waver. **Age** adds both to the whole song, with some hiss.
- **Tape** is **saturation**. When tape is recorded slightly too loud, the peaks of the sound are rounded off instead of cut off, which sounds denser and warmer.

## Units

**Hz** (hertz) is how many times per second something repeats. For a tone, that is its pitch: an orchestra tunes to an A at 440 Hz, and a kick drum sits around 50. Twice the number is one octave up.

**dB** (decibel) measures a difference in level. In the app 0 dB is the highest level a file can hold, so actual levels are negative. A difference of 1 dB is hardly noticeable, and 10 dB less sounds about half as loud.

**ms** is a thousandth of a second.

The big **oscilloscope** in the mixer draws the sound itself: time goes from left to right, and the height is how far the speaker cone moves. Its whole width is only 20 ms. Wide waves are low notes, and narrow ones are high notes. A shape that repeats every 10 ms repeats 100 times a second, so its pitch is 100 Hz. The lines above and below the middle are both at −6 dB, which is half of the full height, because the speaker moves equally far in both directions. The corner shows the loudest tone in hertz.

## Word list

| Word | Meaning |
|---|---|
| **Analog** | Made with electronic circuits, not calculated as numbers. Afterglow is digital and imitates analog sound |
| **Arpeggio** | A chord played one note after another. An *arpeggiator* does this automatically while a chord is held |
| **Bar, beat** | As in any music. Here a bar is 16 rows and a beat is 4 |
| **BPM** | Beats per minute, the tempo |
| **Detune** | To put slightly out of tune, on purpose |
| **Drone** | One long note that sounds under the other parts |
| **Lead** | The instrument with the melody |
| **MIDI** | How electronic keyboards tell each other which key was pressed, and how hard |
| **Pad** | A soft, slow, sustained sound that fills the background |
| **Pan** | The place between left and right |
| **Pluck** | A short sound that fades by itself, like a guitar string |
| **Semitone** | The smallest step on a piano, from one key to the very next |
| **Sequencer** | A device or program that plays stored notes in time |
| **Tracker** | A sequencer that looks like a table, with time running downwards |
| **Transpose** | To move notes up or down together |
| **Velocity** | How hard a note is played |
