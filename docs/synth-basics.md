# Synths, from the beginning

For anyone who plays an acoustic instrument, or none, and wonders what all the knobs are for. If you know what a filter envelope is, skip to [writing music](writing-music.md).

- [A synth is an instrument in pieces](#a-synth-is-an-instrument-in-pieces)
- [Hear it in five minutes](#hear-it-in-five-minutes)
- [The parts, one by one](#the-parts-one-by-one)
- [Think of a drum](#think-of-a-drum)
- [The room and the tape](#the-room-and-the-tape)
- [Reading the numbers](#reading-the-numbers)
- [Word list](#word-list)

## A synth is an instrument in pieces

On an acoustic instrument, everything happens at once. You hit a drum, and the skin, the shell and your hand together decide how it sounds. A synth pulls that apart and gives each part its own knobs:

```mermaid
flowchart LR
  O[Oscillator<br>what vibrates] --> F[Filter<br>how bright it is] --> A[Amplifier<br>how loud it is] --> R[Echo and hall<br>where it stands]
  E[Envelopes<br>how it changes after you strike it] --> F & A
```

| On an acoustic instrument | On a synth |
|---|---|
| The string, reed or skin that vibrates | **Oscillator** |
| The body, or a hand or cloth that muffles it | **Filter** |
| How it starts, rings and dies away | **Envelope** |
| A player's vibrato | **LFO** |
| How hard you play | **Velocity** |
| The room | **Reverb** |

A saved setting of all the knobs is a **preset**, also called a *patch*, because the first synths were set up by patching their parts together with cables.

## Hear it in five minutes

1. Open [Afterglow](https://zsombornagy.github.io/analog-synth/), click **Power on**, then **Synth** at the top. Choose **Heirloom** in the row of machines and click **Init**, which gives the plainest sound there is.
2. Hold `Z` on the computer keyboard, or a key on the piano at the bottom. That buzz is the raw material.
3. Under **Filter**, turn **Cutoff** down slowly while you hold the note. It gets duller, as if someone laid a blanket over it. You are taking away the high part of the sound.
4. Turn **Reso** up to about 70 and move Cutoff again. Now it says "wow". Resonance makes the sound ring at the point where the filter cuts.
5. Put **Reso** back down. Under **Amp envelope**, turn **A** up to about one second. The note no longer starts at once; it swells, like a cymbal played with soft mallets.
6. Turn **R** up to about two seconds and let the key go. The note rings on, like a drum without damping.
7. Under **Voices**, turn **Vintage** all the way up and play three keys together. Every note is now slightly off in its own way, and the chord starts to move.

That is most of it. The rest is variations on those moves, and **⌘/Ctrl + Z** undoes every one.

## The parts, one by one

Each machine has its own front panel and shows what it is best at. The rest is at the bottom, under **More knobs**. The headings here are the usual names, and some panels have their own: *Tone I* is oscillator 1, and *Wobble* is an LFO.

### Oscillator 1 and 2

An oscillator makes a tone by repeating one shape very quickly. The shape decides the colour:

| Wave | Sounds | Reminds of |
|---|---|---|
| **Saw** | Bright and buzzing | Bowed strings, brass |
| **Pulse** | Hollow, reedy | A clarinet, old video games |
| **Tri** (triangle) | Soft | A flute |
| **Sine** | Pure, nothing but the note | A tuning fork |

There are two because two are more than twice as good as one. Bedrock has a third. Put them slightly out of tune with **Detune**, and they drift in and out of step. You hear a slow swimming, the same *beating* you get from a drum head whose lugs are not quite even. Musicians spend hours tuning it out of drums. Synth players put it in on purpose, because it makes a sound feel wide and alive.

**Width** changes the shape of the pulse wave, from hollow to thin and nasal. **Pulse**, on Reverie, adds that wave to the one you chose, from the same oscillator. **Sync** and **Cross mod** let one oscillator disturb the other, for tearing and bell-like sounds. Heirloom has a whole section for this, *Bending A*, where the second oscillator and an envelope can bend the pitch, width and filter.

### Source

**Sub** adds a tone an octave lower, for weight. **Noise** is a hiss with no pitch at all: breath, wind, or the wires under a snare.

### Filter

The filter takes part of the sound away. It is the most important knob on a synth.

- **Cutoff** is where it starts cutting. Everything above that point gets quieter, so lower means duller. This is a **low-pass** filter: the lows pass.
- **Reso** (resonance) makes it ring at that point, from a slight edge to a whistle.
- **HPF**, a **high-pass** filter, does the opposite and thins out the lows.
- **Env amt** (envelope amount) is how far the filter envelope, below, opens the filter on each note.
- **Drive** overloads it a little, which adds warmth, then grit.

The number after a filter's name is how firmly it cuts. **12** is a gentle slope, like a towel on the drum. **24** is steep, like a pillow inside it.

### Filter envelope and Amp envelope

An envelope is the life story of one note, in four parts, called **ADSR**:

```
 loud │   ╱╲
      │  ╱  ╲______________
      │ ╱                  ╲
      │╱                    ╲
      └──A──D──────S─────────R──► time
       press            let go
```

| | | It sets |
|---|---|---|
| **A** | Attack | How long the note takes to arrive. Short is a stick, long is a bow |
| **D** | Decay | How long it takes to settle after that |
| **S** | Sustain | How loud it stays while you hold the key. This one is a level, not a time |
| **R** | Release | How long it takes to fade when you let go |

The **amp envelope** does this to the loudness. The **filter envelope** does it to the brightness, which is where the "pow" of a synth bass or the "waah" of synth brass comes from.

### LFO

A *low-frequency oscillator* is one that is too slow to hear as a note. Instead of making sound, it moves something, like a hand gently turning a knob back and forth. Moving the pitch is **Vibrato**, moving the loudness is **Tremolo**, moving the filter is **Wah**. **PWM** moves the width of the pulse wave, for a slow, silky shimmer. The **S&H** shape (*sample and hold*) jumps to a new random value each time.

### Voice

A **voice** is everything needed to play one note.

- **Poly** gives each key its own voice, so you can play chords: *polyphonic*, hence **polysynth**.
- **Mono** plays one note at a time, like a trumpet. Best for basses and solos.
- **Unison** is mono with a crowd of voices on that one note. On Horizon the crowd divides itself up when you add keys, like a choir that splits into parts.
- **Glide** slides from note to note, like a trombone.
- **Vintage** makes every voice drift a little in pitch and brightness. Old analog parts changed with temperature and age, and no two were the same. That unevenness is a large part of why those instruments are loved.

### Chorus

It adds a copy of the sound with a slightly wavering pitch, so one instrument sounds like a small section playing together.

## Think of a drum

A drum has a surprisingly complete synth inside it:

- The skin's **tone**: a sine whose pitch falls quickly just after the hit. That fall is the *thump*, and **Punch** on the kick sets how far it goes.
- The **stick and wires**: a short burst of noise. **Snappy** on the snare sets how much of it there is.
- The **envelope**: instant attack, no sustain, only decay. A drum has nothing to hold. **Decay** is your damping: short is a pillow in the kick, long is an open tom.
- **Velocity**: a soft hit is not only quieter, it is darker as well.

The drum machine here, **Heartbeat**, is built from the same parts. Every drum has several sounds to choose from. **Machine** is the classic electronic one, where a soft hit is only quieter, as it was on the old boxes. Most of the others copy real objects being struck, and those do get darker.

## The room and the tape

These are in the mixer, and all the instruments share them.

- **Echo** is a distinct repeat. This one copies a machine that recorded sound on a loop of tape and played it back a moment later, so each repeat is duller than the last.
- **Hall** is **reverb**: thousands of reflections, too close together to tell apart. **Decay** is how long it rings, and **Damping** how much curtain and carpet there is.
- A sound with neither is called **dry**. With them it is **wet**. A **send** is how much of an instrument goes into the echo or the hall.
- **Wow** and **flutter** are a tape running unevenly, slowly or quickly, so the pitch wavers. **Age** adds both to the whole song, with some hiss.
- **Tape** is **saturation**: recorded a little too loud, tape rounds off the peaks instead of cracking. It sounds thicker and warmer.

## Reading the numbers

**Hz** (hertz) is how many times per second something repeats. For a tone, that is its pitch: an orchestra tunes to an A at 440 Hz, and a kick drum sits around 50. Twice the number is one octave up.

**dB** (decibel) is a difference in level. In the app 0 dB is the loudest a file can hold, so real levels are below it, with a minus. 1 dB less you barely notice, and 10 dB less sounds about half as loud.

**ms** is a thousandth of a second.

The big **oscilloscope** in the mixer draws the sound itself: time goes from left to right, and the height is how far the speaker cone moves. Its whole width is only 20 ms. Slow, wide waves are bass, and tight ones are treble. If a shape repeats every 10 ms it repeats 100 times a second, so its pitch is 100 Hz. That is why the lines are marked in milliseconds and not in hertz. The lines above and below the middle are both −6 dB, half of full height: a speaker moves out and in, and both ways are equally loud. The corner shows the loudest tone in hertz, already worked out for you.

## Word list

| Word | Meaning |
|---|---|
| **Analog** | Made with electricity flowing through parts, not with numbers. Afterglow is digital and imitates it |
| **Arpeggio** | A chord played one note after another. An *arpeggiator* does it for you while you hold the chord |
| **Bar, beat** | As in any music. Here a bar is 16 rows and a beat is 4 |
| **BPM** | Beats per minute, the tempo |
| **Detune** | To put slightly out of tune, on purpose |
| **Drone** | One long note under everything |
| **Lead** | The instrument with the melody |
| **MIDI** | How electronic keyboards tell each other which key was pressed, and how hard |
| **Pad** | A soft, slow, sustained sound that fills the background |
| **Pan** | The place between left and right |
| **Pluck** | A short sound that dies away by itself, like a guitar string |
| **Semitone** | The smallest step on a piano, from one key to the very next |
| **Sequencer** | A machine that plays notes for you, in time |
| **Tracker** | A sequencer that looks like a table, with time running downwards |
| **Transpose** | To move notes up or down together |
| **Velocity** | How hard a note is played |
