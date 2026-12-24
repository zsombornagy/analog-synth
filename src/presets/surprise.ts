import { DRUM_SOUNDS } from '../song/drum-sounds';
import { MODELS, MODEL_START, defaultPatch, normalisePatch, type Patch } from '../song/params';

/** A patch for one of the synths, rolled at random but within ranges that tend to sound good. */
export function surprisePatch(model: number): Patch {
  const r = Math.random;
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const name = MODELS[model].id;
  const pad = name !== 'bedrock' && r() < 0.45;
  const pluck = !pad && r() < 0.5;
  // The second layer, near the first or going its own way.
  const second = {
    cutoff2: 300 * Math.pow(12, r()),
    resonance2: r() * 0.4,
    filterEnv2: r() * 0.5,
    f2A: pad ? 0.3 + r() * 3 : 0.002 + r() * 0.2,
    f2S: r() * 0.7,
    a2A: pad ? 0.3 + r() * 2.5 : 0.001 + r() * 0.05,
    a2S: pluck ? 0 : 0.6 + r() * 0.4,
    a2R: pad ? 1.5 + r() * 3 : 0.2 + r() * 0.8,
  };
  return normalisePatch('synth', {
    ...defaultPatch('synth'),
    model,
    osc1Wave: pick([0, 0, 1, 2]),
    osc2Wave: pick([0, 1, 1, 2, 3]),
    osc2Oct: pick([0, 0, 0, -1, 1]),
    osc2Semi: pick([0, 0, 0, 0, 7, 5, 12]),
    osc2Detune: (r() * 2 - 1) * 14,
    osc1PW: 0.2 + r() * 0.3,
    osc2PW: 0.2 + r() * 0.3,
    osc2Level: 0.3 + r() * 0.6,
    subLevel: r() < 0.4 ? r() * 0.5 : 0,
    xmod: r() < 0.15 ? r() * 0.4 : 0,
    cutoff: 300 * Math.pow(12, r()),
    resonance: r() * 0.55,
    filterEnv: 0.1 + r() * 0.5,
    fA: pad ? 0.3 + r() * 2 : 0.002 + r() * 0.05,
    fD: pluck ? 0.1 + r() * 0.4 : 0.4 + r() * 2,
    fS: pluck ? 0 : r() * 0.7,
    fR: pad ? 1 + r() * 3 : 0.2 + r() * 0.6,
    aA: pad ? 0.3 + r() * 1.5 : 0.001 + r() * 0.02,
    aD: pluck ? 0.3 + r() * 1 : 1,
    aS: pluck ? 0 : 0.7 + r() * 0.3,
    aR: pad ? 1.5 + r() * 3 : 0.2 + r() * 0.8,
    lfoRate: pick([0.2, 0.5, 4.5, 5.5]),
    lfoPitch: r() * 0.06,
    lfoPW: r() < 0.4 ? r() * 0.6 : 0,
    lfoCutoff: r() < 0.3 ? r() * 0.3 : 0,
    unison: pad && r() < 0.5 ? 2 : 1,
    spread: 0.2 + r() * 0.5,
    vintage: 0.2 + r() * 0.6,
    chorus: r() < 0.5 ? pick([1, 2]) : 0,
    chorusMix: 0.3 + r() * 0.4,
    ...MODEL_START[model],
    // Always two layers, and now and then the ring modulator.
    ...(name === 'cinema' && {
      ...second,
      hpf: 20 * Math.pow(15, r()),
      hpf2: 20 * Math.pow(25, r()),
      hpfReso: r() * 0.5,
      hpfReso2: r() * 0.5,
      sine1: r() < 0.3 ? r() * 0.5 : 0,
      ringMix: r() < 0.2 ? 0.2 + r() * 0.6 : 0,
      ringSpeed: 2 * Math.pow(300, r()),
      ringEnv: r() * 2 - 1,
    }),
    // Gentle or steep, sometimes with two sounds on a key.
    ...(name === 'colossus' && { slope: pick([0, 1, 1]), ...(r() < 0.4 && { ...second, layers: 1 }) }),
    // Three oscillators, often with one an octave down.
    ...(name === 'bedrock' && { osc3Oct: pick([0, 0, -1, -1, 1]), osc3Detune: -3 - r() * 9, feedback: r() < 0.4 ? r() : 0 }),
    // One oscillator, made rich by its second wave and the chorus.
    ...(name === 'reverie' && { ...pick([{ osc1Wave: 0, osc1Pulse: 0.4 }, { osc1Wave: 0, osc1Pulse: 0.8 }, { osc1Wave: 2, osc1Pulse: 0.4 }, { osc1Pulse: 0 }]), xmod: 0, chorus: pick([1, 1, 2, 2, 3]) }),
  });
}

/** A kit with a random sound for every drum. The knobs stay where they are. */
export function surpriseKit(patch: Patch): Patch {
  return { ...patch, ...Object.fromEntries(DRUM_SOUNDS.map((s) => [s.id, Math.floor(Math.random() * s.names.length)])) };
}
