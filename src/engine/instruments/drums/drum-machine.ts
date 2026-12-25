import { HAT, OPEN_HAT } from '../../../song/drum-map';
import { DRUM_SOUNDS } from '../../../song/drum-sounds';
import type { Patch } from '../../../song/params';
import { OnePole } from '../../dsp/filter';
import { Rng, warm } from '../../dsp/util';
import { Room } from '../../fx/room';
import type { InstrumentEngine } from '../instrument';
import { DrumVoice } from './drum-voice';
import { RECIPES } from './recipes';
import { StruckVoice } from './struck-voice';

// Fixed stereo placement, like a mixed drum machine.
const PAN = [0, 0.1, 0, -0.05, 0.25, -0.35, 0.25, 0.05, -0.3, 0.4, 0.15, -0.2];

/** Which choice of sound each drum follows, by pitch class. */
const CHOICE = PAN.map((_, kind) => DRUM_SOUNDS.find((s) => s.drums.includes(kind))!.id);
const VOICES = 14;

/** A drum machine: every sound is calculated, either like the classic boxes or from a recipe of something struck. */
export class DrumMachine implements InstrumentEngine {
  private classic: DrumVoice[] = [];
  private struck: StruckVoice[] = [];
  private voices: (DrumVoice | StruckVoice)[];
  private P: Patch;
  private rng = new Rng(0xd2a3);
  private bufL: Float32Array;
  private bufR: Float32Array;
  private toneL = new OnePole();
  private toneR = new OnePole();
  private room: Room;
  private live = 0;
  mods = { cutoff: 0, reso: 0, mod: 0 };
  onStrike: InstrumentEngine['onStrike'] = null;

  constructor(
    private sr: number,
    patch: Patch,
  ) {
    for (let i = 0; i < VOICES; i++) {
      this.classic.push(new DrumVoice(sr, this.rng));
      this.struck.push(new StruckVoice(sr, this.rng));
    }
    this.voices = [...this.classic, ...this.struck];
    this.P = patch;
    this.bufL = new Float32Array(1024);
    this.bufR = new Float32Array(1024);
    this.room = new Room(sr);
    this.setPatch(patch);
  }

  setPatch(patch: Patch) {
    this.P = patch;
  }

  noteOn(ch: number, note: number, vel: number) {
    this.onStrike?.(ch, note);
    const kind = ((note % 12) + 12) % 12;
    // The octave nudges the tuning: C-4 is as set, each octave a few semitones away.
    const shift = Math.pow(2, (Math.floor(note / 12) - 5) * (3 / 12));
    if (kind === HAT || kind === OPEN_HAT) {
      for (const v of this.voices) if (!v.done && v.kind === OPEN_HAT) v.chokeIt();
    }
    const id = CHOICE[kind];
    const recipe = RECIPES[id][this.P[id] - 1];
    const loud = Math.max(0.05, vel);
    if (recipe) freeOrOldest(this.struck).start(recipe, kind, loud, ch, this.P, shift);
    else freeOrOldest(this.classic).start(kind, loud, ch, this.P, shift);
  }

  noteOff() {
    // Drums are one-shots: they ring out on their own.
  }
  glideTo(ch: number, note: number, _seconds: number, vel: number) {
    this.noteOn(ch, note, vel);
  }
  setBend() {}
  setVelocity() {}
  allOff(hard = false) {
    if (hard) for (const v of this.voices) v.done = true;
  }

  songOver() {}

  get ringing() {
    return this.activeVoices > 0;
  }

  cut() {
    this.allOff(true);
    this.room.clear();
  }

  /** Drums ring out on their own, so there is nothing to hand on. */
  readonly held = [];

  get activeVoices() {
    return this.voices.reduce((a, v) => a + (v.done ? 0 : 1), 0);
  }

  render(L: Float32Array, R: Float32Array, off: number, n: number) {
    const any = this.voices.some((v) => !v.done);
    if (any) this.live = this.sr * 1.5;
    else if (this.live <= 0) return;
    this.live -= n;
    if (this.bufL.length < n) {
      this.bufL = new Float32Array(n);
      this.bufR = new Float32Array(n);
    }
    const bl = this.bufL;
    const br = this.bufR;
    bl.fill(0, 0, n);
    br.fill(0, 0, n);
    for (const v of this.voices) if (!v.done) v.render(bl, br, 0, n, PAN[v.kind] ?? 0);
    const P = this.P;
    this.toneL.set(2500 * Math.pow(8, P.drumTone), this.sr);
    this.toneR.set(2500 * Math.pow(8, P.drumTone), this.sr);
    const drive = P.drumDrive;
    this.room.process(bl, br, 0, n, P.drumRoom);
    for (let i = 0; i < n; i++) {
      L[off + i] += warm(this.toneL.lp(bl[i]), drive) * 0.8;
      R[off + i] += warm(this.toneR.lp(br[i]), drive) * 0.8;
    }
  }
}

function freeOrOldest<V extends { done: boolean; t: number }>(voices: V[]): V {
  return voices.find((v) => v.done) ?? voices.reduce((a, b) => (a.t > b.t ? a : b));
}
