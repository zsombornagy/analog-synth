import { describe, expect, it } from 'vitest';
import { Envelope } from '../src/engine/dsp/envelope';
import { LADDER, OTA, ROUND, SVF, SVF24, TWIN, VoiceFilter } from '../src/engine/dsp/voice-filter';
import { Osc, PULSE, SAW, SINE, TRI } from '../src/engine/dsp/osc';
import { tanh, warm } from '../src/engine/dsp/util';
import { SR, allFinite, pitchOf, rms } from './helpers';

describe('oscillators', () => {
  it.each([SAW, PULSE, TRI, SINE])('wave %i stays in range and plays the right pitch', (wave) => {
    const o = new Osc();
    const f = 220;
    const x = new Float32Array(SR / 2);
    for (let i = 0; i < x.length; i++) x[i] = o.process(wave, f / SR, 0.5);
    expect(Math.max(...x)).toBeLessThan(1.3);
    expect(Math.min(...x)).toBeGreaterThan(-1.3);
    expect(pitchOf(x)).toBeCloseTo(f, -0.5);
  });

  it('has no DC offset on a narrow pulse', () => {
    const o = new Osc();
    let s = 0;
    const n = SR;
    for (let i = 0; i < n; i++) s += o.process(PULSE, 100 / SR, 0.1);
    expect(Math.abs(s / n)).toBeLessThan(0.01);
  });

  // False tones: everything up to 12 kHz that is not a harmonic of f, in dB. All frequencies here repeat after a second.
  const dirt = (x: Float32Array, f: number) => {
    const w = x.map((v, i) => v * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / SR)));
    let [all, off] = [0, 0];
    for (let hz = 31; hz < 12000; hz += 3) {
      const c = 2 * Math.cos((2 * Math.PI * hz) / SR);
      let [a, b] = [0, 0];
      for (const v of w) [a, b] = [v + c * a - b, a];
      const e = a * a + b * b - c * a * b;
      all += e;
      if (Math.abs(hz - Math.round(hz / f) * f) > 4) off += e;
    }
    return 10 * Math.log10(off / all);
  };

  it.each([SAW, PULSE])('wave %i has clean edges when another oscillator restarts it', (wave) => {
    const [lead, o] = [new Osc(), new Osc()];
    const [f, dt] = [523, (523 * 1.37) / SR];
    const x = new Float32Array(SR).map(() => {
      lead.process(SAW, f / SR, 0.5);
      const v = o.process(wave, dt, 0.3) + o.takeTail();
      return lead.wrapped ? v + o.sync(wave, dt, 0.3, lead.wrapFrac) : v;
    });
    expect(dirt(x, f)).toBeLessThan(-45);
  });

  it('has clean edges on a pulse whose width moves faster than the wave', () => {
    const o = new Osc();
    const f = 261;
    const width = (i: number) => 0.5 + 0.22 * Math.sin((2 * Math.PI * f * 4 * i) / SR);
    const x = new Float32Array(SR).map((_, i) => {
      o.widthMoved = width(i) - width(i - 1);
      o.widthMoves = width(i + 1) - width(i);
      return o.process(PULSE, f / SR, width(i));
    });
    expect(dirt(x, f)).toBeLessThan(-38);
  });
});

describe('filters', () => {
  const noise = () => {
    let seed = 1;
    return () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 1073741823.5 - 1;
    };
  };

  it.each([LADDER, OTA, SVF, TWIN, ROUND, SVF24])('type %i stays stable at full resonance across the whole range', (type) => {
    const f = new VoiceFilter();
    f.type = type;
    const rnd = noise();
    const out = new Float32Array(SR);
    for (let i = 0; i < SR; i++) {
      if (i % 16 === 0) f.set(20 * Math.pow(1000, i / SR), 1, 1, 0, SR);
      out[i] = f.process(rnd());
    }
    expect(allFinite(out)).toBe(true);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(4);
  });

  it.each([LADDER, OTA, SVF, ROUND])('type %i low-passes: a closed filter removes high frequencies', (type) => {
    const f = new VoiceFilter();
    f.type = type;
    f.set(200, 0, 0, 0, SR);
    const x = new Float32Array(SR / 4);
    for (let i = 0; i < x.length; i++) x[i] = f.process(Math.sin((2 * Math.PI * 5000 * i) / SR) * 0.5);
    expect(rms(x, 2000)).toBeLessThan(0.02);
  });

  it.each([LADDER, OTA, SVF, TWIN, ROUND, SVF24])('type %i stays stable while its cutoff is shaken on every sample', (type) => {
    const f = new VoiceFilter();
    f.type = type;
    f.set(6000, 1, 1, 0, SR);
    const rnd = noise();
    const out = new Float32Array(SR).map(() => {
      f.shake(Math.pow(2, 2.5 * rnd()));
      return f.process(rnd());
    });
    expect(allFinite(out)).toBe(true);
    expect(Math.max(...out.map(Math.abs))).toBeLessThan(4);
  });

  it.each([LADDER, OTA, ROUND, SVF24])('type %i cuts half as steeply on the gentle slope', (type) => {
    // How much is lost, in dB, over one octave well above the cutoff.
    const cut = (gentle: boolean) => {
      const level = (hz: number) => {
        const f = new VoiceFilter();
        f.type = type;
        f.gentle = gentle;
        f.set(250, 0, 0, 0, SR);
        const x = new Float32Array(SR / 2).map((_, i) => f.process(0.05 * Math.sin((2 * Math.PI * hz * i) / SR)));
        return 20 * Math.log10(rms(x, SR / 4));
      };
      return level(2000) - level(4000);
    };
    expect(cut(false)).toBeCloseTo(24, -0.6);
    expect(cut(true)).toBeCloseTo(12, -0.6);
  });

  it('SVF 24 is the SVF 12 on the gentle slope, and still turns into a high-pass on the steep one', () => {
    const rnd = noise();
    const [a, b, high] = [SVF, SVF24, SVF24].map((type) => Object.assign(new VoiceFilter(), { type }));
    b.gentle = true;
    for (const f of [a, b]) f.set(700, 0.5, 0.3, 0.3, SR);
    for (let i = 0; i < 2000; i++) {
      const x = rnd();
      expect(b.process(x)).toBe(a.process(x));
    }
    high.set(2000, 0, 0, 1, SR);
    const level = (hz: number) => rms(new Float32Array(SR / 4).map((_, i) => high.process(0.05 * Math.sin((2 * Math.PI * hz * i) / SR))), SR / 8);
    expect(level(250)).toBeLessThan(level(12000) * 0.01);
  });

  it('shaking by nothing changes nothing', () => {
    const [a, b] = [new VoiceFilter(), new VoiceFilter()];
    a.set(900, 0.5, 0.2, 0, SR);
    b.set(900, 0.5, 0.2, 0, SR);
    const rnd = noise();
    for (let i = 0; i < 2000; i++) {
      const x = rnd();
      b.shake(1);
      expect(b.process(x)).toBeCloseTo(a.process(x), 10);
    }
  });

  it.each([LADDER, ROUND])('type %i self-oscillates near full resonance', (type) => {
    const f = new VoiceFilter();
    f.type = type;
    f.set(440, 1, 0, 0, SR);
    const x = new Float32Array(SR);
    x[0] = f.process(0.5);
    for (let i = 1; i < SR; i++) x[i] = f.process(0);
    expect(rms(x, SR / 2)).toBeGreaterThan(0.01);
  });
});

describe('envelope', () => {
  it('reaches full scale in about the attack time, sustains, then releases to idle', () => {
    const e = new Envelope();
    e.set(0.1, 0.2, 0.5, 0.3, SR);
    e.gateOn();
    let t = 0;
    while (e.value < 1 && t < SR) {
      e.process();
      t++;
    }
    expect(t / SR).toBeGreaterThan(0.08);
    expect(t / SR).toBeLessThan(0.12);
    for (let i = 0; i < SR; i++) e.process();
    expect(e.value).toBeCloseTo(0.5, 2);
    e.gateOff();
    for (let i = 0; i < SR; i++) e.process();
    expect(e.active).toBe(false);
  });
});

describe('saturation', () => {
  it('tanh approximation is close to Math.tanh', () => {
    for (let x = -6; x <= 6; x += 0.01) expect(Math.abs(tanh(x) - Math.tanh(x))).toBeLessThan(2e-3);
  });

  it('warm() keeps unity gain for quiet signals and stays bounded', () => {
    expect(warm(0.01, 0.5) / 0.01).toBeCloseTo(1, 1);
    expect(warm(0, 0.8)).toBeCloseTo(0, 6);
    expect(Math.abs(warm(3, 1))).toBeLessThan(3);
  });
});

describe('master bus', () => {
  it('Age adds no hiss to silence, and keeps the level of the music', async () => {
    const { Master } = await import('../src/engine/fx/master');
    const m = new Master(SR);
    const L = new Float32Array(SR);
    const R = new Float32Array(SR);
    m.process(L, R, SR, 0.3, 0.8, 1);
    expect(rms(L)).toBe(0);
    const tone = new Float32Array(SR).map((_, i) => 0.2 * Math.sin((2 * Math.PI * 220 * i) / SR));
    const L2 = tone.slice();
    const R2 = tone.slice();
    m.process(L2, R2, SR, 0, 1, 1);
    expect(rms(L2, SR / 2) / rms(tone, SR / 2)).toBeGreaterThan(0.8);
    expect(rms(L2, SR / 2) / rms(tone, SR / 2)).toBeLessThan(1.6);
  });
});
