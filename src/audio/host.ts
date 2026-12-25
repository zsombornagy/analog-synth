import workletUrl from '../engine/worklet.ts?worker&url';
import type { Settings } from '../engine/engine';
import type { FromWorklet, ToWorklet } from '../engine/protocol';
import { inNewPlaces, type Moved } from '../song/moved';
import type { Patch } from '../song/params';
import type { Song } from '../song/types';
import type { PlayMode } from '../engine/sequencer';
import { SilentTrack } from './silent-track';

/** Only Safari has this. */
const session = () => (navigator as Navigator & { audioSession?: { type: string } }).audioSession;

/** What is playing, to go on with if the sound has to be opened again. */
interface Playing {
  mode: PlayMode;
  order: number;
  pattern: number;
  row: number;
  settings?: Settings;
}

/** A tap checks where the sound goes, but not more often than this. */
const CHECK_MS = 3000;

/** After a pause, the sound is switched off once it has faded and the scope is empty. */
const REST_MS = 300;
/** The longest echoes are over by then. */
const UNUSED_MS = 12000;
/** A phone may refuse to switch the sound on again, for example during a call. */
const SWITCH_ON_MS = 2000;

/** If the phone pauses the silent track, it stops the sound as well, or it does so by mistake. This is how long that takes to show. */
const RETURN_MS = 700;
/** The silent track is brought back only once in this time. */
const AGAIN_MS = 20000;

/** More than any speakers are behind, in seconds. */
const MAX_BEHIND = 1;

/**
 * The main thread's side of the audio: owns the AudioContext and the worklet node,
 * and passes messages both ways. Browsers only allow sound after a click or key
 * press, so start() is called from the first one.
 */
export class AudioHost {
  ctx: AudioContext | null = null;
  analyser: AnalyserNode | null = null;
  private node: AudioWorkletNode | null = null;
  private starting: Promise<void> | null = null;
  private pendingSong: Song | null = null;
  private once = false;
  private playing: Playing | null = null;
  /** Another place was chosen in a pause, where the engine has not been told to go yet. */
  private isMoved = false;
  private readonly track = new SilentTrack();
  private resting = 0;
  private returning = 0;
  private returnedAt = -Infinity;
  /** The context has started since the silent track did, and so would get the buttons in Safari. */
  private isBehind = false;
  /** The context has yet to announce a start that is ours. The silent track follows that by itself. */
  private isStarting = false;
  /** Switched off by us. The context itself says so only a little later. */
  private isOff = false;
  /** The sound is being opened, and looks after itself until it is. */
  private isOpening = false;
  /** The song stands still. */
  paused = false;
  /** Live notes that are held, by key. */
  private held = new Map<number, { inst: number; note: number; vel: number }>();
  private lastCheck = -Infinity;
  /** Stops that the audio thread has not answered yet. */
  private stopping = 0;
  onMessage: (m: FromWorklet) => void = () => {};
  /** The sound had to be opened again, and could not be. */
  onLost: () => void = () => {};

  constructor() {
    // Phones pause the sound for a call or a locked screen, and leave it paused. Coming back or tapping restarts it.
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return this.wake();
      // The lock screen is about to show, and its buttons go to what started last.
      if (session()) this.isBehind = true;
      this.followSong();
    });
    // In Safari, the engine would play on alone and get the buttons, of which it knows only play and pause. Elsewhere,
    // another app has the sound.
    this.track.onStopped = () => {
      if (!session()) return;
      clearTimeout(this.returning);
      this.returning = window.setTimeout(() => {
        if (!this.running || !this.playing || this.paused || this.track.playing) return;
        this.returnedAt = performance.now();
        this.isBehind = true;
        this.followSong();
      }, Math.max(RETURN_MS, this.returnedAt + AGAIN_MS - performance.now()));
    };
    document.addEventListener('pointerup', () => {
      if (this.outputChanged()) this.reopen();
      else this.wake();
    });
  }

  /** Brings back a sound that the phone has stopped, unless the song is paused. */
  wake() {
    if (this.paused) return;
    if (this.ctx && !this.running) void this.switchOn();
    this.followSong();
  }

  /**
   * Lets the silent track play whenever the song does. In a pause the context is switched off, as Safari would otherwise
   * give the play button to that. The same goes for a stopped song on a locked phone, where nobody plays the piano.
   */
  private followSong() {
    clearTimeout(this.resting);
    if (this.playing && !this.paused) {
      // After a call, the phone may have brought back only the other sound.
      void (this.isBehind ? this.track.comeFirst() : this.track.play());
      this.isBehind = false;
      return;
    }
    this.resting = window.setTimeout(() => {
      this.track.pause();
      if (this.isOpening) return;
      if (this.paused) this.switchOff();
      else if (session()) this.resting = window.setTimeout(() => document.hidden && !this.held.size && this.switchOff(), UNUSED_MS);
    }, REST_MS);
  }

  private switchOff() {
    this.isOff = true;
    void this.ctx?.suspend().catch(() => {});
  }

  /** Waits until the sound is on, or will not be. */
  private async switchOn() {
    clearTimeout(this.resting);
    this.isOff = false;
    this.isStarting = this.ctx?.state !== 'running';
    await soon(this.ctx?.resume());
    // Before the song goes on, as starting this can interrupt what already sounds.
    if (this.running) await this.startTrack();
    else this.isStarting = false;
    // It stops again if no song does go on.
    this.followSong();
  }

  private async startTrack() {
    this.isBehind = false;
    await soon(this.track.comeFirst());
  }

  /**
   * Safari sets up its output for the sample rate the speakers have at that moment, and keeps it. When the sound later
   * goes to something with another rate, such as a car on a cable, it crackles. A new context has the rate of today.
   */
  private outputChanged(): boolean {
    const { ctx } = this;
    if (!session() || !ctx || !this.node || performance.now() - this.lastCheck < CHECK_MS) return false;
    this.lastCheck = performance.now();
    const probe = new AudioContext();
    void probe.close().catch(() => {});
    return probe.sampleRate !== ctx.sampleRate;
  }

  /** Starts the sound afresh and goes on where the song was. Safari allows this only during a click or tap. */
  private reopen() {
    const old = this.ctx;
    if (this.node) this.node.port.onmessage = null;
    this.analyser?.disconnect();
    this.ctx = this.node = this.analyser = this.starting = null;
    void old?.close().catch(() => {});
    this.start().catch(() => {
      this.playing = null;
      this.paused = false;
      this.followSong();
      this.onLost();
    });
  }

  /** Where the song is, in seconds, for the lock screen. */
  showPlace(seconds: number) {
    this.track.moveTo(seconds);
  }

  /** The clock of the sound, in seconds. */
  get now() {
    return this.ctx?.currentTime ?? 0;
  }

  get running() {
    return this.ctx?.state === 'running' && !this.isOff && !!this.node;
  }

  /** The moment that is coming out of the speakers now, on the clock of the sound. They are behind the engine, wireless ones by a lot. */
  get heardTime(): number {
    const { ctx } = this;
    if (!ctx) return 0;
    const behind = ctx.outputLatency || ctx.baseLatency || 0;
    const { contextTime = 0, performanceTime = 0 } = ctx.getOutputTimestamp?.() ?? {};
    const heard = contextTime + (performance.now() - performanceTime) / 1000;
    // Not every browser gets this right, and at the start none does.
    return contextTime > 0 && heard <= ctx.currentTime + 0.05 && heard > ctx.currentTime - MAX_BEHIND ? heard : ctx.currentTime - behind;
  }

  start(): Promise<void> {
    if (this.starting) {
      const on = this.switchOn();
      return this.starting.then(() => on);
    }
    // Now, as this is during a click. If no song follows, it stops again.
    void this.track.play();
    const starting = this.open().catch((err) => {
      // An older one that was closed is of no interest any more.
      if (this.starting !== starting) return;
      // Forget the attempt, so that the next click or key makes a new one.
      this.isOpening = false;
      void this.ctx?.close().catch(() => {});
      this.ctx = this.node = this.analyser = this.starting = null;
      throw err;
    });
    this.starting = starting;
    return starting;
  }

  private async open() {
    playWhenSilenced();
    // Phones get a little more time per block, so that a busy song does not crackle. Safari ignores this.
    const ctx = new AudioContext({ latencyHint: matchMedia('(pointer: coarse)').matches ? 'balanced' : 'interactive' });
    this.ctx = ctx;
    this.isOff = false;
    this.isOpening = this.isStarting = true;
    ctx.addEventListener('statechange', () => {
      if (ctx !== this.ctx || ctx.state !== 'running') return;
      const isOurs = this.isStarting;
      this.isStarting = false;
      if (isOurs) return;
      this.isBehind = true;
      if (this.playing && !this.paused) this.followSong();
    });
    await ctx.audioWorklet.addModule(workletUrl);
    const node = new AudioWorkletNode(ctx, 'afterglow', { numberOfInputs: 0, outputChannelCount: [2] });
    this.stopping = 0;
    node.port.onmessage = (e: MessageEvent<FromWorklet>) => this.receive(e.data);
    this.node = node;
    // The scope listens in between the engine and the speakers.
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 8192; // Long enough to tell bass notes apart.
    analyser.smoothingTimeConstant = 0;
    node.connect(analyser);
    analyser.connect(ctx.destination);
    this.analyser = analyser;
    if (this.pendingSong) this.post({ type: 'song', song: this.pendingSong });
    this.setOnce(this.once);
    if (this.playing) this.post({ type: 'play', ...this.playing });
    if (this.paused) this.post({ type: 'pause', paused: true });
    for (const [key, { inst, note, vel }] of this.held) {
      // A drum has sounded already.
      if (this.pendingSong?.instruments[inst]?.kind === 'synth') this.post({ type: 'noteOn', inst, key, note, vel });
    }
    await ctx.resume();
    if (ctx !== this.ctx) return;
    await this.startTrack();
    if (ctx !== this.ctx) return;
    this.isOpening = false;
    this.followSong();
  }

  /** Leaves out what was sent before a stop arrived there: it is about a song that may no longer be open. */
  private receive(m: FromWorklet) {
    if (this.stopping > 0) {
      if (m.type !== 'pos' || m.playing) return;
      if (--this.stopping > 0) return;
    }
    if (m.type === 'pos' && m.playing && this.playing) {
      Object.assign(this.playing, { order: m.order, pattern: m.pattern, row: m.row, settings: m.settings });
    }
    if (m.type === 'ended') {
      this.playing = null;
      this.followSong();
    }
    this.onMessage(m);
  }

  private post(m: ToWorklet) {
    this.node?.port.postMessage(m);
  }

  /** `moved` says where the slots of the song order and the instruments are now, if they have moved. */
  setSong(song: Song, moved: Moved = {}) {
    this.pendingSong = song;
    const { playing } = this;
    if (playing) playing.order = moved.slots?.[playing.order] ?? playing.order;
    if (playing?.settings && moved.instruments) {
      playing.settings = { ...playing.settings, mods: inNewPlaces(playing.settings.mods, moved.instruments) };
    }
    if (moved.instruments) {
      for (const [key, note] of this.held) {
        const inst = moved.instruments[note.inst];
        if (inst == null) this.held.delete(key);
        else note.inst = inst;
      }
    }
    if (this.node) this.post({ type: 'song', song, moved });
  }

  /** Whether a song stops at its end instead of starting again. */
  setOnce(once: boolean) {
    this.once = once;
    this.post({ type: 'once', once });
  }

  setPatch(inst: number, patch: Patch) {
    // For an engine that is still loading.
    const waiting = this.pendingSong?.instruments[inst];
    if (waiting) waiting.patch = patch;
    this.post({ type: 'patch', inst, patch });
  }

  setPaused(paused: boolean) {
    if (paused === this.paused) return;
    this.paused = paused;
    this.post({ type: 'pause', paused });
    if (!paused && this.isMoved && this.playing) this.post({ type: 'play', ...this.playing });
    this.isMoved = false;
    if (!paused && !this.running) void this.switchOn();
    this.followSong();
  }

  /** Where the song is that plays, stands still, or was just told to start. */
  get place(): Readonly<Pick<Playing, 'order' | 'pattern' | 'row'>> | null {
    return this.playing;
  }

  /** Chooses another place during a pause, for the song to go on from. */
  moveTo(order: number, pattern: number, row: number) {
    if (!this.playing || !this.paused) return;
    this.playing = { mode: this.playing.mode, order, pattern, row };
    this.isMoved = true;
  }

  /** Whether the song or only the pattern goes on, without starting afresh. */
  setMode(mode: PlayMode) {
    if (this.playing) this.playing.mode = mode;
    this.post({ type: 'mode', mode });
  }

  play(mode: PlayMode, order: number, pattern: number, row = 0) {
    this.isMoved = false;
    this.setPaused(false);
    this.post({ type: 'play', mode, order, pattern, row });
    // Without any sound the request is over. It should not come true at some later click.
    this.playing = this.starting && { mode, order, pattern, row };
    this.followSong();
  }

  stop() {
    this.isMoved = false;
    // Before the pause is over, so that what it silenced is not heard again.
    if (this.node) this.stopping++;
    this.post({ type: 'stop' });
    this.setPaused(false);
    this.playing = null;
    this.followSong();
  }

  noteOn(inst: number, key: number, note: number, vel: number) {
    this.held.set(key, { inst, note, vel });
    this.post({ type: 'noteOn', inst, key, note, vel });
  }

  noteOff(inst: number, key: number) {
    this.held.delete(key);
    this.post({ type: 'noteOff', inst, key });
  }
}

/** Waits for something that a phone may never do. */
const soon = (it?: Promise<unknown>) => Promise.race([it?.catch(() => {}), new Promise((done) => setTimeout(done, SWITCH_ON_MS))]);

/** Without this, an iPhone with its silent switch on plays nothing. */
function playWhenSilenced() {
  const audioSession = session();
  if (audioSession) audioSession.type = 'playback';
}
