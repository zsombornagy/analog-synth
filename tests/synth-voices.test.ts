import { describe, expect, it } from 'vitest';
import { PolySynth } from '../src/engine/instruments/synth/poly-synth';
import { defaultPatch, normalisePatch } from '../src/song/params';
import { SR, allFinite, pitchOf, plain, renderInstrument, rms } from './helpers';

describe('synth', () => {
  it('has voices that are each off in their own way, and stay that way', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), vintage: 1, aS: 0, aD: 0.1, aR: 0.02 }));
    const brightness = Array.from({ length: 32 }, (_, i) => {
      s.noteOn(0, 57, 1);
      const x = renderInstrument(s, 0.05);
      s.noteOff(0);
      renderInstrument(s, 0.15);
      const edges = x.map((v, k) => (k ? v - x[k - 1] : 0));
      return [i % 16, rms(edges) / rms(x)] as const;
    });
    const of = (voice: number) => brightness.filter(([v]) => v === voice).map(([, b]) => b);
    const all = brightness.map(([, b]) => b);
    const between = Math.max(...all) - Math.min(...all);
    const within = Array.from({ length: 16 }, (_, v) => Math.abs(of(v)[0] - of(v)[1])).reduce((a, b) => a + b) / 16;
    expect(within).toBeLessThan(between * 0.35);
    expect(within).toBeGreaterThan(0);
  });

  it('varies repeated notes of a single voice as much as those of many', () => {
    const spread = (voiceMode: number) => {
      const s = new PolySynth(SR, normalisePatch('synth', { ...plain(1), voiceMode, vintage: 1, aS: 0, aD: 0.1, aR: 0.02 }));
      const all = Array.from({ length: 48 }, () => {
        s.noteOn(0, 57, 1);
        const x = renderInstrument(s, 0.05);
        s.noteOff(0);
        renderInstrument(s, 0.15);
        return Math.log(rms(x.map((v, k) => (k ? v - x[k - 1] : 0))) / rms(x));
      });
      const mean = all.reduce((a, b) => a + b) / all.length;
      return Math.sqrt(all.reduce((a, b) => a + (b - mean) ** 2, 0) / all.length);
    };
    expect(spread(2)).toBeGreaterThan(spread(0) * 0.6);
  });

  it('releases to silence and frees its voices', () => {
    const s = new PolySynth(SR, defaultPatch('synth'));
    s.noteOn(0, 60, 1);
    s.noteOn(1, 64, 1);
    renderInstrument(s, 0.3);
    expect(s.activeVoices).toBe(2);
    s.noteOff(0);
    s.noteOff(1);
    renderInstrument(s, 3);
    expect(s.activeVoices).toBe(0);
  });

  it('a new note on the same channel releases the previous one', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { aR: 0.01 }));
    s.noteOn(0, 60, 1);
    renderInstrument(s, 0.1);
    s.noteOn(0, 67, 1);
    renderInstrument(s, 0.5);
    expect(s.activeVoices).toBe(1);
  });

  describe('Horizon in unison', () => {
    const synth = (more: Record<string, number> = {}) => new PolySynth(SR, normalisePatch('synth', { ...plain(4), voiceMode: 1, unison: 4, aS: 1, aR: 0.05, ...more }));
    const voicesOn = (s: PolySynth) => {
      const all = (s as unknown as { voices: { all: { gated: boolean; target: number }[] } }).voices.all.filter((v) => v.gated);
      return Object.fromEntries([...new Set(all.map((v) => v.target))].map((n) => [n, all.filter((v) => v.target === n).length]));
    };

    it('shares its voices out as keys are added', () => {
      const s = synth();
      s.noteOn(0, 48, 1);
      expect(voicesOn(s)).toEqual({ 48: 8 });
      s.noteOn(1, 55, 1);
      expect(voicesOn(s)).toEqual({ 48: 4, 55: 4 });
      s.noteOn(2, 60, 1);
      s.noteOn(3, 64, 1);
      expect(voicesOn(s)).toEqual({ 48: 2, 55: 2, 60: 2, 64: 2 });
      expect(s.held.map((h) => h.note).sort()).toEqual([48, 55, 60, 64]);
      for (let i = 4; i < 14; i++) s.noteOn(i, 70 + i, 1);
      expect(Object.values(voicesOn(s)).every((n) => n === 1)).toBe(true);
    });

    type Inside = { gated: boolean; target: number; pitch: number; offset: number; pan: number };
    const inside = (s: PolySynth) => (s as unknown as { voices: { all: Inside[] } }).voices.all.filter((v) => v.gated);

    it('keeps every note of a chord in tune and in balance', () => {
      for (const unison of [1, 2, 4]) {
        const s = synth({ unison, spread: 1 });
        for (let i = 0; i < 10; i++) {
          s.noteOn(i, 48 + i, 1);
          renderInstrument(s, 0.15);
          for (const note of new Set(inside(s).map((v) => v.target))) {
            const crowd = inside(s).filter((v) => v.target === note);
            for (const side of ['offset', 'pan'] as const) expect(crowd.reduce((sum, v) => sum + v[side], 0)).toBeCloseTo(0, 4);
          }
        }
      }
    });

    it('gives a melody its voices back after a chord, and as many as the stack says', () => {
      const s = synth();
      [48, 55, 60, 64].forEach((note, ch) => s.noteOn(ch, note, 1));
      for (const ch of [1, 2, 3]) s.noteOff(ch);
      s.noteOn(0, 50, 1);
      expect(voicesOn(s)).toEqual({ 50: 8 });
      const small = { ...plain(4), voiceMode: 1, aS: 1, aR: 0.05 };
      s.setPatch(normalisePatch('synth', { ...small, unison: 1 }));
      expect(voicesOn(s)).toEqual({ 50: 4 });
      s.setPatch(normalisePatch('synth', { ...small, unison: 4 }));
      s.noteOn(0, 52, 1);
      expect(voicesOn(s)).toEqual({ 52: 8 });
    });

    it('slides from key to key, but not between the notes of a chord', () => {
      const s = synth({ glide: 1 });
      s.noteOn(0, 48, 1);
      s.noteOn(1, 60, 1);
      for (const v of inside(s)) expect(v.pitch).toBe(v.target);
      renderInstrument(s, 0.1);
      s.noteOn(2, 72, 1);
      const last = inside(s).filter((v) => v.target === 72);
      expect(last.length).toBe(2);
      for (const v of last) expect(v.pitch).toBe(60);
      renderInstrument(s, 3);
      for (const v of last) expect(v.pitch).toBeCloseTo(72, 1);
    });

    it('leaves nothing hanging, in any order', () => {
      const s = synth();
      for (let i = 0; i < 400; i++) {
        const ch = (i * 7) % 5;
        if (i % 3) s.noteOn(ch, 40 + ((i * 11) % 30), 1);
        else s.noteOff(ch);
        renderInstrument(s, 0.004);
        expect(s.activeVoices).toBeLessThanOrEqual(16);
      }
      for (let ch = 0; ch < 5; ch++) s.noteOff(ch);
      renderInstrument(s, 0.5);
      expect(s.activeVoices).toBe(0);
    });

    it('slides a melody on one track, with all its voices', () => {
      const s = synth({ glide: 0.05 });
      s.noteOn(0, 48, 1);
      renderInstrument(s, 0.2);
      s.noteOn(0, 60, 1);
      expect(voicesOn(s)).toEqual({ 60: 8 });
    });

    it('lets go of voices when the stack gets smaller, or when the mode changes', () => {
      const s = synth();
      s.noteOn(0, 48, 1);
      s.noteOn(1, 55, 1);
      s.setPatch(normalisePatch('synth', { ...plain(4), voiceMode: 1, unison: 2, aS: 1, aR: 0.05 }));
      expect(voicesOn(s)).toEqual({ 48: 2, 55: 2 });
      s.setPatch(normalisePatch('synth', { ...plain(4), voiceMode: 2, aS: 1 }));
      expect(s.activeVoices).toBe(0);
    });
  });

  it('stacks voices in unison mode and glides in mono mode', () => {
    const uni = new PolySynth(SR, normalisePatch('synth', { voiceMode: 1, unison: 3 }));
    uni.noteOn(0, 48, 1);
    renderInstrument(uni, 0.05);
    expect(uni.activeVoices).toBe(6);

    const mono = new PolySynth(SR, { ...plain(5), voiceMode: 2, glide: 0.3 });
    mono.noteOn(0, 45, 1); // 110 Hz
    renderInstrument(mono, 0.3);
    mono.noteOn(1, 57, 1); // legato to 220 Hz: still one voice, and it slides
    const early = renderInstrument(mono, 0.05);
    const late = renderInstrument(mono, 1.5).subarray(SR);
    expect(mono.activeVoices).toBe(1);
    expect(pitchOf(early, 60, 400)).toBeLessThan(200);
    expect(pitchOf(late, 60, 400)).toBeCloseTo(220, -0.5);
  });

  it('lets go of every voice of a stack that shrank under a held note', () => {
    const s = new PolySynth(SR, normalisePatch('synth', { voiceMode: 1, unison: 4, aR: 0.05 }));
    s.noteOn(0, 48, 1);
    renderInstrument(s, 0.1);
    expect(s.activeVoices).toBe(8);
    s.setPatch(normalisePatch('synth', { voiceMode: 1, unison: 1, aR: 0.05 }));
    s.noteOff(0);
    renderInstrument(s, 1);
    expect(s.activeVoices).toBe(0);
  });

  it('comes back to the pitch it glided to when a second note ends', () => {
    const s = new PolySynth(SR, { ...plain(5), voiceMode: 2, glide: 0.001 });
    s.noteOn(0, 45, 1);
    renderInstrument(s, 0.1);
    s.glideTo(0, 57, 0.01, 1); // up to 220 Hz
    renderInstrument(s, 0.1);
    s.noteOn(1, 64, 1);
    renderInstrument(s, 0.1);
    s.noteOff(1);
    expect(pitchOf(renderInstrument(s, 0.8).subarray(SR * 0.3), 60, 400)).toBeCloseTo(220, -0.5);
  });

  it('bends the note that is held, not the one fading before it', () => {
    const patch = { ...plain(0), aR: 4, aS: 1 };
    const fading = (bend: number) => {
      const s = new PolySynth(SR, patch);
      s.noteOn(0, 57, 1);
      renderInstrument(s, 0.2);
      s.noteOff(0);
      s.setBend(0, bend);
      s.setVelocity(0, 0.1);
      return renderInstrument(s, 0.2);
    };
    expect(fading(7)).toEqual(fading(0));
  });

  it('never runs out of voices: the oldest is stolen', () => {
    const s = new PolySynth(SR, defaultPatch('synth'));
    for (let i = 0; i < 40; i++) s.noteOn(i, 40 + i, 1);
    const x = renderInstrument(s, 0.2);
    expect(s.activeVoices).toBeLessThanOrEqual(16);
    expect(allFinite(x)).toBe(true);
  });
});
