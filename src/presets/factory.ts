// The sounds that come with Afterglow, by category.

import { drumSounds } from '../song/drum-sounds';
import { MODEL_START, defaultPatch, normalisePatch, type Patch } from '../song/params';
import type { Machine } from '../song/machines';
import type { Preset } from './preset';

const CINEMA = 0;
const HEIRLOOM = 1;
const COLOSSUS = 2;
const REVERIE = 3;
const HORIZON = 4;
const BEDROCK = 5;

function synth(
  name: string,
  category: string,
  model: number,
  values: Partial<Patch>,
  mix?: Preset['mix'],
): Preset {
  return {
    name,
    category,
    kind: 'synth',
    patch: normalisePatch('synth', { ...defaultPatch('synth'), model, ...MODEL_START[model], ...values }),
    mix,
  };
}

function drums(name: string, values: Partial<Patch>, mix?: Preset['mix']): Preset {
  return { name, category: 'Drums', kind: 'drums', patch: normalisePatch('drums', values), mix };
}

export const PRESETS: Preset[] = [
  // ── Pads ───────────────────────────────────────────────────────────────
  synth('Haven Pad', 'Pads', COLOSSUS, {
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 11, osc1Level: 0.8, osc2Level: 0.75, subLevel: 0.15,
    cutoff: 1500, resonance: 0.28, filterEnv: 0.3, keyTrack: 0.4,
    fA: 1.4, fD: 3, fS: 0.55, fR: 3, aA: 1.1, aD: 2, aS: 0.9, aR: 3.2,
    lfoRate: 0.35, lfoShape: 1, lfoDelay: 0, lfoPitch: 0.02, lfoCutoff: 0.08,
    unison: 2, spread: 0.55, vintage: 0.5, velCutoff: 0.2, drive: 0.2,
  }, { volume: 0.62, delaySend: 0.08, reverbSend: 0.5 }),
  synth('Slow Avalanche', 'Pads', COLOSSUS, {
    // Dark and steep, with a bright layer that takes four seconds to roll in.
    osc1Wave: 0, osc3Wave: 1, osc3Oct: -1, osc3Detune: 5, osc3Level: 0.4, osc2Wave: 0, osc2Detune: 9, osc2Level: 0.6, slope: 0, layers: 1,
    cutoff: 480, resonance: 0.2, filterEnv: 0.15, keyTrack: 0.4, fA: 1.5, fD: 3, fS: 0.6, fR: 3, aA: 0.9, aD: 2, aS: 0.9, aR: 3.5,
    cutoff2: 600, resonance2: 0.3, filterEnv2: 0.5, f2A: 5, f2D: 4, f2S: 0.6, f2R: 4, a2A: 4, a2D: 3, a2S: 0.9, a2R: 4,
    lfoRate: 0.11, lfoShape: 1, lfoDelay: 0, lfoCutoff: 0.1, lfoPitch: 0, unison: 2, spread: 0.65, vintage: 0.6, velCutoff: 0.2,
  }, { volume: 0.5, delaySend: 0.08, reverbSend: 0.55 }),
  synth('Melancholy Strings', 'Pads', REVERIE, {
    osc1Wave: 0, osc1Pulse: 0.35, osc1PW: 0.3, subLevel: 0.3,
    cutoff: 2200, resonance: 0.12, filterEnv: 0.15, hpf: 160,
    fA: 0.7, fD: 2, fS: 0.7, fR: 2, aA: 0.65, aD: 1.5, aS: 0.9, aR: 2.2,
    lfoRate: 0.6, lfoPW: 0.45, lfoPitch: 0.015, lfoDelay: 0.6,
    chorus: 2, chorusMix: 0.65, vintage: 0.3,
  }, { volume: 0.56, reverbSend: 0.45 }),
  synth('Dust Choir', 'Pads', REVERIE, {
    osc1Wave: 0, osc1Level: 0.45, osc1Pulse: 0.8, osc1PW: 0.22,
    filterType: 2, filterMode: 0.36, cutoff: 1050, resonance: 0.42, filterEnv: 0.08, keyTrack: 0.7,
    aA: 0.9, aD: 1, aS: 1, aR: 2.6, fA: 0.9, fS: 0.8,
    lfoRate: 5.2, lfoShape: 1, lfoPitch: 0.03, lfoDelay: 1.2, lfoPW: 0.2,
    chorus: 2, chorusMix: 0.7, vintage: 0.35,
  }, { volume: 0.66, reverbSend: 0.55 }),
  synth('Horizon Glow', 'Pads', HORIZON, {
    osc1Wave: 0, osc2Wave: 1, osc2Oct: 1, osc2Level: 0.4, osc2PW: 0.4, osc2Detune: 6,
    cutoff: 2800, resonance: 0.2, filterEnv: 0.2,
    fA: 2, fD: 3, fS: 0.6, fR: 3, aA: 1.6, aS: 0.95, aR: 3.5,
    lfoRate: 0.25, lfoPW: 0.5, lfoCutoff: 0.12, lfoShape: 1, lfoDelay: 0,
    unison: 2, spread: 0.45, chorus: 1, chorusMix: 0.4, vintage: 0.35,
  }, { volume: 0.55, delaySend: 0.15, reverbSend: 0.55 }),
  synth('Silver Strings', 'Pads', HORIZON, {
    // The gentle slope leaves the bows their edge.
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 10, osc2Level: 0.7, slope: 1,
    cutoff: 1500, resonance: 0.12, filterEnv: 0.15, keyTrack: 0.6, hpf: 190, fA: 0.9, fD: 2.5, fS: 0.7, fR: 2,
    aA: 0.45, aD: 2, aS: 0.9, aR: 1.8, lfoRate: 5.2, lfoShape: 1, lfoPitch: 0.03, lfoDelay: 1.2, velCutoff: 0.4,
    unison: 2, spread: 0.5, chorus: 1, chorusMix: 0.35, vintage: 0.4,
  }, { volume: 0.5, delaySend: 0.1, reverbSend: 0.5 }),
  synth('Cinema Strings', 'Pads', CINEMA, {
    // The bows first, then a thinner, brighter section that comes in over them.
    osc1Wave: 0, osc2Wave: 1, osc2PW: 0.35, osc2Level: 0.65, osc2Detune: 9,
    cutoff: 2200, resonance: 0.1, filterEnv: 0.12, hpf: 160, hpfReso: 0.15,
    aA: 0.8, aD: 2, aS: 0.9, aR: 2.8, fA: 0.8,
    cutoff2: 3000, resonance2: 0.12, filterEnv2: 0.18, hpf2: 420, hpfReso2: 0.3, f2A: 2.4, f2D: 3, f2S: 0.6, f2R: 3, a2A: 1.9, a2D: 3, a2S: 0.85, a2R: 3.4,
    lfoRate: 5.5, lfoPitch: 0.035, lfoDelay: 1.5, velCutoff: 0.5,
    chorus: 1, chorusMix: 0.45, vintage: 0.45,
  }, { volume: 0.58, reverbSend: 0.5 }),
  synth('Night Pad', 'Pads', COLOSSUS, {
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 8, osc2Level: 0.75, subLevel: 0.12,
    cutoff: 820, resonance: 0.18, filterEnv: 0.18, keyTrack: 0.35,
    fA: 2.2, fD: 4, fS: 0.6, fR: 4, aA: 1.8, aD: 2, aS: 0.92, aR: 4.5,
    lfoRate: 0.09, lfoShape: 1, lfoDelay: 0, lfoCutoff: 0.14, lfoPitch: 0,
    unison: 2, spread: 0.5, vintage: 0.6, velCutoff: 0.25, drive: 0.25,
    chorus: 2, chorusMix: 0.5,
  }, { volume: 0.55, reverbSend: 0.55 }),
  // The presets with "After a record" were set up after descriptions of sounds on known records.
  // docs/originals tells which record, where the settings come from, and what is a guess.
  synth('Dark Hours', 'Pads', HEIRLOOM, {
    // After a record. Two thin pulses in a half-closed filter that closes a little over six seconds.
    osc1Wave: 1, osc1PW: 0.25, osc2Wave: 1, osc2PW: 0.4, osc2Detune: 6, osc2Level: 0.7, envPW: 0.12,
    cutoff: 560, resonance: 0.4, filterEnv: 0.16, keyTrack: 0.4, fA: 0.09, fD: 5.9, fS: 0.35, fR: 0.6,
    aA: 0.04, aD: 8, aS: 0.75, aR: 0.6, lfoPitch: 0, chorus: 1, chorusMix: 0.5, vintage: 0.5,
  }, { volume: 0.6, delaySend: 0.2, reverbSend: 0.35 }),

  // ── Brass ──────────────────────────────────────────────────────────────
  synth('Rain City Brass', 'Brass', CINEMA, {
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 9, osc2Level: 0.7,
    cutoff: 850, resonance: 0.18, filterEnv: 0.55, keyTrack: 0.5, hpf: 90,
    fA: 0.16, fD: 1.4, fS: 0.45, fR: 1.5, aA: 0.07, aD: 1.2, aS: 0.85, aR: 1.6, sine1: 0.12,
    // The second layer opens later and further, so the chord swells after it has started.
    cutoff2: 620, resonance2: 0.22, filterEnv2: 0.6, hpf2: 140, hpfReso2: 0.25, f2A: 0.55, f2D: 2.2, f2S: 0.5, f2R: 1.8, a2A: 0.16, a2D: 1.8, a2S: 0.85, a2R: 2,
    lfoRate: 5.3, lfoShape: 1, lfoPitch: 0.06, lfoDelay: 0.7,
    velCutoff: 0.65, velAmp: 0.4, brilliance: 0.1, vintage: 0.55,
    chorus: 1, chorusMix: 0.3,
  }, { volume: 0.6, delaySend: 0.2, reverbSend: 0.5 }),
  synth('Big Sky Brass', 'Brass', COLOSSUS, {
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 8,
    cutoff: 700, resonance: 0.2, filterEnv: 0.58, fA: 0.03, fD: 0.4, fS: 0.5, fR: 0.5,
    aA: 0.01, aD: 0.6, aS: 0.85, aR: 0.45,
    unison: 2, spread: 0.4, vintage: 0.45, velCutoff: 0.4,
  }, { volume: 0.6, reverbSend: 0.3 }),
  synth('Double Wide', 'Brass', COLOSSUS, {
    // Two low saws hit first, and a third an octave up opens after them.
    osc1Wave: 0, osc3Wave: 0, osc3Detune: -9, osc3Level: 0.6, osc2Wave: 0, osc2Oct: 1, osc2Detune: 6, osc2Level: 0.5, slope: 0, layers: 1,
    cutoff: 620, resonance: 0.15, filterEnv: 0.52, fA: 0.02, fD: 0.5, fS: 0.4, fR: 0.5, aA: 0.006, aD: 0.8, aS: 0.8, aR: 0.4,
    cutoff2: 700, resonance2: 0.2, filterEnv2: 0.5, f2A: 0.5, f2D: 1.5, f2S: 0.6, f2R: 0.8, a2A: 0.25, a2D: 1, a2S: 0.85, a2R: 0.8,
    unison: 2, spread: 0.5, vintage: 0.45, velCutoff: 0.4, lfoPitch: 0,
  }, { volume: 0.55, reverbSend: 0.35 }),
  synth('Heirloom Horns', 'Brass', HEIRLOOM, {
    osc1Wave: 0, osc2Wave: 1, osc2PW: 0.42, osc2Detune: 5,
    cutoff: 950, resonance: 0.22, filterEnv: 0.5, fA: 0.08, fD: 0.8, fS: 0.5,
    aA: 0.04, aS: 0.9, aR: 0.5, vintage: 0.6, lfoPitch: 0.03, lfoDelay: 0.5,
  }, { volume: 0.6, reverbSend: 0.35 }),
  synth('Arena Brass', 'Brass', COLOSSUS, {
    // After a record. Saws slightly apart and an octave above them, in an open filter.
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 10, osc2Level: 0.75, osc3Wave: 0, osc3Oct: 1, osc3Detune: 4, osc3Level: 0.3,
    cutoff: 3300, resonance: 0.22, filterEnv: 0.22, keyTrack: 0.4, fA: 0.03, fD: 0.7, fS: 0.7, fR: 0.2,
    aA: 0.004, aD: 1, aS: 0.85, aR: 0.12, lfoPitch: 0, velCutoff: 0.1, velAmp: 0.25,
    unison: 2, spread: 0.3, vintage: 0.45,
  }, { volume: 0.5, reverbSend: 0.35 }),
  synth('Neon Brass', 'Brass', CINEMA, {
    // After a record. Pulses an octave apart, whose width keeps moving, and a filter that opens over half a second.
    osc1Wave: 1, osc1PW: 0.35, osc1Level: 0.8, osc2Wave: 1, osc2PW: 0.35, osc2Oct: 1, osc2Detune: -6, osc2Level: 0.5,
    cutoff: 1500, resonance: 0.15, filterEnv: 0.24, keyTrack: 0.5, hpf: 70, fA: 0.65, fD: 6, fS: 0.3, fR: 3,
    aA: 0.25, aD: 1.9, aS: 0.6, aR: 0.9,
    cutoff2: 1800, resonance2: 0.15, filterEnv2: 0.24, hpf2: 160, f2A: 0.8, f2D: 6, f2S: 0.3, f2R: 3, a2A: 0.3, a2D: 1.9, a2S: 0.6, a2R: 1,
    lfoRate: 3.2, lfoPW: 0.45, lfoPitch: 0.02, lfoDelay: 0.3, velCutoff: 0.6, velAmp: 0.4, vintage: 0.55,
  }, { volume: 0.6, delaySend: 0.12, reverbSend: 0.65 }),
  synth('Slow Motion', 'Brass', CINEMA, {
    // After a record. Saws in three octaves behind a filter that is opened almost only by its envelope.
    osc1Wave: 0, osc3Wave: 0, osc3Oct: 1, osc3Detune: 4, osc3Level: 0.35, osc2Wave: 0, osc2Oct: -1, osc2Detune: -5, osc2Level: 0.55,
    cutoff: 420, resonance: 0.12, filterEnv: 0.5, keyTrack: 0.5, hpf: 60, fA: 0.09, fD: 0.6, fS: 0.65, fR: 0.8,
    aA: 0.06, aD: 1.5, aS: 0.8, aR: 0.9,
    cutoff2: 420, resonance2: 0.12, filterEnv2: 0.45, hpf2: 50, f2A: 0.14, f2D: 0.8, f2S: 0.6, f2R: 0.8, a2A: 0.08, a2D: 1.5, a2S: 0.8, a2R: 0.9,
    lfoRate: 4.9, lfoShape: 1, lfoPitch: 0.05, lfoDelay: 0.4, velCutoff: 0.5, chorus: 1, chorusMix: 0.35, vintage: 0.5,
  }, { volume: 0.6, delaySend: 0.1, reverbSend: 0.6 }),

  // ── Keys ───────────────────────────────────────────────────────────────
  synth('Hearth Keys', 'Keys', HEIRLOOM, {
    osc1Wave: 1, osc1PW: 0.3, osc2Wave: 0, osc2Level: 0.35, osc2Detune: 4,
    cutoff: 800, resonance: 0.15, filterEnv: 0.5, fA: 0.002, fD: 0.9, fS: 0.12, fR: 0.6,
    aA: 0.002, aD: 2.2, aS: 0.3, aR: 0.7, velCutoff: 0.6, vintage: 0.6,
  }, { volume: 0.62, reverbSend: 0.3 }),
  synth('Solar Keys', 'Keys', HORIZON, {
    osc1Wave: 2, osc2Wave: 3, osc2Oct: 1, osc2Level: 0.35, xmod: 0.22,
    cutoff: 3200, resonance: 0.05, filterEnv: 0.25, fD: 1.2, fS: 0.2,
    aA: 0.002, aD: 2.6, aS: 0.2, aR: 1.0, lfoRate: 4.8, lfoAmp: 0.15, lfoDelay: 0,
    chorus: 1, chorusMix: 0.45, velCutoff: 0.5,
  }, { volume: 0.62, delaySend: 0.2, reverbSend: 0.35 }),
  synth('Glass Cathedral', 'Keys', CINEMA, {
    layers: 0, osc1Wave: 3, osc2Wave: 2, osc2Oct: 1, osc2Semi: 7, osc2Level: 0.4, osc2Detune: 3, xmod: 0.38,
    cutoff: 5200, resonance: 0.05, filterEnv: 0.2, fD: 2, fS: 0.1, hpf: 220,
    aA: 0.002, aD: 3.2, aS: 0, aR: 3.2, chorus: 1, chorusMix: 0.5, vintage: 0.25,
  }, { volume: 0.5, delaySend: 0.4, reverbSend: 0.65 }),
  synth('Felt Piano', 'Keys', REVERIE, {
    osc1Wave: 2, osc1Pulse: 0.35, osc1PW: 0.25, noiseLevel: 0.025, chorusMix: 0.35,
    cutoff: 620, resonance: 0.06, filterEnv: 0.42, keyTrack: 0.6, fA: 0.004, fD: 0.5, fS: 0.08, fR: 0.5,
    aA: 0.005, aD: 3.4, aS: 0, aR: 0.9, velCutoff: 0.75, velAmp: 0.7, lfoPitch: 0, vintage: 0.45, drive: 0.2,
  }, { volume: 0.65, delaySend: 0.06, reverbSend: 0.32 }),
  synth('Tin Bells', 'Keys', HEIRLOOM, {
    osc1Wave: 3, osc2Wave: 3, osc2Oct: 1, osc2Semi: 7, osc2Level: 0.12, osc2Detune: 4, xmod: 0.42, xmodCut: 0.2, envPitch: 0.06,
    cutoff: 2400, resonance: 0.25, filterEnv: 0.3, keyTrack: 0.6, fA: 0.001, fD: 0.9, fS: 0, fR: 0.9, hpf: 140,
    aA: 0.001, aD: 2.4, aS: 0, aR: 1.8, velCutoff: 0.6, vintage: 0.6, lfoPitch: 0,
  }, { volume: 0.62, delaySend: 0.3, reverbSend: 0.5 }),
  synth('Rust Reed', 'Keys', HEIRLOOM, {
    osc1Wave: 1, osc1PW: 0.2, osc2Wave: 1, osc2PW: 0.34, osc2Detune: 11, osc2Level: 0.6, noiseLevel: 0.03,
    cutoff: 1250, resonance: 0.16, filterEnv: 0.08, keyTrack: 0.5, hpf: 130,
    aA: 0.22, aD: 1, aS: 0.92, aR: 0.8, fA: 0.3, fS: 0.8,
    lfoRate: 4.1, lfoShape: 1, lfoAmp: 0.14, lfoPitch: 0.015, lfoDelay: 0.3, vintage: 0.75,
  }, { volume: 0.5, reverbSend: 0.4 }),
  synth('Muted Keys', 'Keys', HEIRLOOM, {
    // After a record. One saw, a nearly closed filter that follows the keyboard, and a short push at the start.
    osc1Wave: 0, osc2Level: 0,
    cutoff: 270, resonance: 0.14, filterEnv: 0.33, keyTrack: 1, fA: 0.002, fD: 0.55, fS: 0.2, fR: 0.4,
    aA: 0.002, aD: 1.6, aS: 0.55, aR: 0.35, lfoPitch: 0, velCutoff: 0.2, vintage: 0.2,
  }, { volume: 0.7, reverbSend: 0.18 }),

  // ── Leads ──────────────────────────────────────────────────────────────
  synth('Sunset Lead', 'Leads', CINEMA, {
    osc1Wave: 0, osc2Wave: 1, osc2PW: 0.45, osc2Level: 0.5, osc2Detune: 6,
    voiceMode: 2, glide: 0.09,
    cutoff: 1500, resonance: 0.25, filterEnv: 0.35, fA: 0.05, fD: 1, fS: 0.6,
    aA: 0.02, aS: 0.9, aR: 0.6, sine1: 0.15,
    cutoff2: 1300, resonance2: 0.2, filterEnv2: 0.45, hpf2: 220, hpfReso2: 0.35, f2A: 0.3, f2D: 1.6, f2S: 0.55, a2A: 0.12, a2S: 0.9, a2R: 0.7,
    lfoRate: 5.4, lfoShape: 1, lfoPitch: 0.08, lfoDelay: 0.5, brilliance: 0.15, vintage: 0.45,
  }, { volume: 0.55, delaySend: 0.35, reverbSend: 0.4 }),
  synth('All Hands', 'Leads', HORIZON, {
    // Eight voices on one note. Add keys, and they share them.
    osc1Wave: 0, osc2Wave: 1, osc2PW: 0.42, osc2Detune: 8, osc2Level: 0.7, voiceMode: 1, unison: 4, spread: 0.55, glide: 0.06,
    cutoff: 1700, resonance: 0.18, filterEnv: 0.35, fA: 0.02, fD: 0.9, fS: 0.5, fR: 0.5,
    aA: 0.008, aD: 1, aS: 0.85, aR: 0.5, lfoPitch: 0.03, lfoDelay: 0.8, velCutoff: 0.4, vintage: 0.4,
  }, { volume: 0.4, delaySend: 0.3, reverbSend: 0.35 }),
  synth('Sync Signal', 'Leads', HEIRLOOM, {
    // The envelope pushes A upwards, but B keeps calling it back, so the sweep is heard as colour.
    osc1Wave: 0, osc1Oct: 1, osc1Level: 0.9, osc2Wave: 0, osc2Level: 0.25, osc2Detune: 0, osc2Sync: 2, envPitch: 0.62,
    voiceMode: 2, glide: 0.06,
    cutoff: 2600, resonance: 0.15, filterEnv: 0.3, fA: 0.01, fD: 1.1, fS: 0.35,
    aA: 0.005, aS: 0.85, aR: 0.35, lfoPitch: 0.05, lfoDelay: 0.6, vintage: 0.5,
  }, { volume: 0.68, delaySend: 0.35, reverbSend: 0.3 }),
  synth('Bedrock Lead', 'Leads', BEDROCK, {
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 7, osc2Level: 0.7, osc3Wave: 1, osc3Oct: -1, osc3Detune: -5, osc3Level: 0.55, feedback: 0.4,
    voiceMode: 2, glide: 0.12,
    cutoff: 1300, resonance: 0.45, filterEnv: 0.4, fA: 0.01, fD: 0.7, fS: 0.55, drive: 0.4,
    aA: 0.005, aS: 0.95, aR: 0.25, lfoRate: 5.6, lfoPitch: 0.06, lfoDelay: 0.8, vintage: 0.4,
  }, { volume: 0.66, delaySend: 0.3, reverbSend: 0.25 }),
  synth('Colossus Unison', 'Leads', COLOSSUS, {
    osc1Wave: 0, osc2Wave: 0, osc2Detune: 12, voiceMode: 1, unison: 3, spread: 0.6, glide: 0.05,
    cutoff: 1300, resonance: 0.25, filterEnv: 0.4, fD: 0.6, fS: 0.5, aA: 0.01, aS: 0.9, aR: 0.4,
    vintage: 0.5,
  }, { volume: 0.48, reverbSend: 0.3 }),
  synth('Low Reed', 'Leads', CINEMA, {
    osc1Wave: 1, osc1PW: 0.46, osc2Wave: 0, osc2Level: 0.45, osc2Detune: 6, noiseLevel: 0.05,
    cutoff2: 640, resonance2: 0.15, filterEnv2: 0.35, hpf2: 160, hpfReso2: 0.4, f2A: 0.6, f2D: 2, f2S: 0.55, f2R: 0.9, a2A: 0.3, a2D: 1.5, a2S: 0.85, a2R: 1,
    voiceMode: 2, glide: 0.05,
    cutoff: 720, resonance: 0.14, filterEnv: 0.28, keyTrack: 0.5, hpf: 70, fA: 0.25, fD: 1.6, fS: 0.6, fR: 0.8,
    aA: 0.14, aD: 1.5, aS: 0.85, aR: 0.9, lfoRate: 4.7, lfoShape: 1, lfoPitch: 0.05, lfoDelay: 0.9,
    velCutoff: 0.6, velAmp: 0.5, vintage: 0.65, drive: 0.3,
  }, { volume: 0.55, delaySend: 0.12, reverbSend: 0.45 }),
  synth('Summer Sync', 'Leads', HEIRLOOM, {
    // After a record. The same circuit as Sync Signal with a square wave, an envelope that takes seconds, and no B in the mix.
    osc1Wave: 1, osc1PW: 0.5, osc1Level: 0.9, osc2Level: 0, osc2Detune: 0, osc2Sync: 2, envPitch: 0.88,
    voiceMode: 2, glide: 0,
    cutoff: 900, resonance: 0, filterEnv: 0.5, keyTrack: 1, fA: 0.01, fD: 3.9, fS: 0.32, fR: 0.3,
    aA: 0.002, aD: 8, aS: 0.9, aR: 0.02, lfoRate: 5.5, lfoPitch: 0, velCutoff: 0, velAmp: 0.3, vintage: 0.3,
  }, { volume: 0.55, delaySend: 0.1, reverbSend: 0.2 }),
  synth('Fjord Lead', 'Leads', REVERIE, {
    // After a record. A pulse with the square of the sub an octave below it, which is the note that is played.
    osc1Wave: 1, osc1Oct: 1, osc1PW: 0.25, osc1Level: 0.8, subLevel: 0.55,
    cutoff: 3600, resonance: 0.15, filterEnv: 0.14, keyTrack: 0.8, hpf: 90, fA: 0.001, fD: 0.8, fS: 0.2, fR: 0.4,
    aA: 0.001, aD: 1.4, aS: 0.45, aR: 0.25, lfoPitch: 0, velCutoff: 0.2, chorus: 1, chorusMix: 0.4, vintage: 0.25,
  }, { volume: 0.72, reverbSend: 0.25 }),

  // ── Bass ───────────────────────────────────────────────────────────────
  synth('Bedrock Bass', 'Bass', BEDROCK, {
    osc1Wave: 0, osc2Wave: 1, osc2Oct: -1, osc2Level: 0.6, osc2PW: 0.4, osc2Detune: 4, osc3Wave: 0, osc3Detune: -7, osc3Level: 0.5,
    voiceMode: 2, glide: 0.025,
    cutoff: 300, resonance: 0.25, filterEnv: 0.5, keyTrack: 0.3, fA: 0.002, fD: 0.32, fS: 0.28, fR: 0.2,
    aA: 0.002, aD: 0.4, aS: 0.9, aR: 0.14, drive: 0.5, velCutoff: 0.45, vintage: 0.35, lfoPitch: 0,
  }, { volume: 0.72, reverbSend: 0.05 }),
  synth('Earth Sub', 'Bass', BEDROCK, {
    osc1Wave: 2, osc2Wave: 3, osc2Oct: -1, osc2Level: 0.7, osc2Detune: 0, osc3Level: 0,
    voiceMode: 2, cutoff: 420, resonance: 0.1, filterEnv: 0.15, aA: 0.004, aS: 1, aR: 0.2, drive: 0.35, lfoPitch: 0,
  }, { volume: 0.72 }),
  synth('Mudslide', 'Bass', BEDROCK, {
    osc1Wave: 0, osc2Wave: 0, osc2Level: 0.7, osc2Detune: 9, osc3Wave: 1, osc3Oct: -1, osc3Detune: -8, osc3Level: 0.7, noiseLevel: 0.03, feedback: 0.9,
    voiceMode: 2, glide: 0.05,
    cutoff: 210, resonance: 0.3, filterEnv: 0.42, keyTrack: 0.35, fA: 0.012, fD: 0.7, fS: 0.25, fR: 0.3,
    aA: 0.004, aD: 0.8, aS: 0.85, aR: 0.2, drive: 0.6, velCutoff: 0.55, vintage: 0.5, lfoPitch: 0,
  }, { volume: 0.62, reverbSend: 0.08 }),
  synth('Reverie Bass', 'Bass', REVERIE, {
    osc1Wave: 0, subLevel: 0.7, chorus: 0, cutoff: 380, resonance: 0.38, filterEnv: 0.5,
    fD: 0.28, fS: 0.15, aA: 0.002, aD: 0.6, aS: 0.7, aR: 0.15, vintage: 0.2, lfoPitch: 0,
  }, { volume: 0.7 }),
  synth('Raider Pulse', 'Bass', HEIRLOOM, {
    osc1Wave: 1, osc1PW: 0.38, osc2Wave: 0, osc2Oct: -1, osc2Level: 0.5,
    cutoff: 300, resonance: 0.4, filterEnv: 0.6, fA: 0.001, fD: 0.16, fS: 0.05, fR: 0.1,
    aA: 0.001, aD: 0.3, aS: 0.4, aR: 0.1, drive: 0.35, velCutoff: 0.6, lfoPitch: 0,
  }, { volume: 0.66, delaySend: 0.1 }),
  synth('Rubber Bass', 'Bass', BEDROCK, {
    // After a record. A saw and a square, a little noise, and a ringing filter with a short push. Both waves come from
    // one oscillator: from two, a saw and a square cancel each other's lowest tone on some notes and not on others.
    osc1Wave: 0, osc1Level: 0.8, osc1Pulse: 0.55, osc1PW: 0.5, osc2Level: 0, osc3Level: 0, noiseLevel: 0.04,
    voiceMode: 2, glide: 0.03,
    cutoff: 450, resonance: 0.42, filterEnv: 0.24, keyTrack: 0.35, fA: 0.001, fD: 0.4, fS: 0, fR: 0.2,
    aA: 0.001, aD: 1, aS: 1, aR: 0.03, drive: 0.45, lfoPitch: 0, velCutoff: 0.3, vintage: 0.4,
  }, { volume: 0.7 }),

  // ── Plucks & arps ──────────────────────────────────────────────────────
  synth('Horizon Arp', 'Plucks', HORIZON, {
    osc1Wave: 0, osc2Wave: 1, osc2PW: 0.35, osc2Detune: 5, osc2Level: 0.5,
    cutoff: 1500, resonance: 0.42, filterEnv: 0.45, fA: 0.001, fD: 0.22, fS: 0.12, fR: 0.25,
    aA: 0.001, aD: 0.45, aS: 0.2, aR: 0.3, velCutoff: 0.5, vintage: 0.3, lfoPitch: 0,
  }, { volume: 0.5, delaySend: 0.45, reverbSend: 0.35 }),
  synth('Night Train', 'Plucks', HORIZON, {
    // Hold a chord.
    arpMode: 3, arpRate: 3, arpRange: 2, arpGate: 0.45,
    osc1Wave: 0, osc2Wave: 1, osc2PW: 0.3, osc2Detune: 7, osc2Level: 0.6, slope: 1,
    cutoff: 900, resonance: 0.3, filterEnv: 0.4, keyTrack: 0.6, fA: 0.001, fD: 0.28, fS: 0.1, fR: 0.3, hpf: 90,
    aA: 0.001, aD: 0.6, aS: 0.25, aR: 0.35, velCutoff: 0.4, vintage: 0.35, lfoPitch: 0, chorus: 1, chorusMix: 0.25,
  }, { volume: 0.55, delaySend: 0.4, reverbSend: 0.35 }),
  synth('Dream Pluck', 'Plucks', REVERIE, {
    osc1Wave: 1, osc1PW: 0.32, subLevel: 0.2, cutoff: 900, resonance: 0.3, filterEnv: 0.55,
    fD: 0.3, fS: 0, aA: 0.001, aD: 1.1, aS: 0, aR: 0.9, chorus: 2, chorusMix: 0.6, lfoPitch: 0,
  }, { volume: 0.55, delaySend: 0.4, reverbSend: 0.4 }),
  synth('Copper Pluck', 'Plucks', BEDROCK, {
    voiceMode: 0, osc1Wave: 0, osc2Wave: 0, osc2Oct: 1, osc2Detune: 3, osc2Level: 0.35, osc3Level: 0.4, osc3Detune: -8,
    cutoff: 500, resonance: 0.55, filterEnv: 0.6, fD: 0.18, fS: 0, aD: 0.5, aS: 0, aR: 0.4, drive: 0.35, lfoPitch: 0,
  }, { volume: 0.55, delaySend: 0.35, reverbSend: 0.25 }),
  synth('Clockwork', 'Plucks', HEIRLOOM, {
    osc1Wave: 1, osc1PW: 0.36, osc2Wave: 0, osc2Level: 0.3, osc2Detune: 6,
    cutoff: 760, resonance: 0.32, filterEnv: 0.42, keyTrack: 0.45, fA: 0.001, fD: 0.19, fS: 0.08, fR: 0.18,
    aA: 0.002, aD: 0.42, aS: 0.16, aR: 0.22, velCutoff: 0.6, lfoRate: 0.05, lfoShape: 1, lfoDelay: 0, lfoCutoff: 0.18, lfoPitch: 0,
    vintage: 0.5,
  }, { volume: 0.55, delaySend: 0.4, reverbSend: 0.25 }),
  synth('Stadium Pluck', 'Plucks', HORIZON, {
    // After a record. Two saws, and both envelopes fall to nothing.
    osc1Wave: 0, osc1Level: 0.8, osc2Wave: 0, osc2Detune: 8, osc2Level: 0.8,
    cutoff: 2600, resonance: 0.18, filterEnv: 0.24, keyTrack: 0.4, fA: 0.001, fD: 0.7, fS: 0, fR: 0.7,
    aA: 0.001, aD: 1.5, aS: 0, aR: 1, lfoPitch: 0, velCutoff: 0.25, vintage: 0.4,
  }, { volume: 0.5, delaySend: 0.12, reverbSend: 0.3 }),
  synth('Island Sequence', 'Plucks', HORIZON, {
    // After a record. Two squares two octaves apart, with the filter open.
    osc1Wave: 1, osc1PW: 0.5, osc1Level: 0.7, osc2Wave: 1, osc2PW: 0.5, osc2Oct: 2, osc2Detune: 3, osc2Level: 0.4,
    cutoff: 9000, resonance: 0.05, filterEnv: 0, keyTrack: 0.3, aA: 0.002, aD: 0.6, aS: 0.4, aR: 0.2,
    lfoPitch: 0, velCutoff: 0.1, chorus: 1, chorusMix: 0.4, vintage: 0.3,
  }, { volume: 0.45, delaySend: 0.35, reverbSend: 0.25 }),
  synth('Jungle Pluck', 'Plucks', HORIZON, {
    // After a record. A square through a band-pass, which leaves only a narrow part of it.
    osc1Wave: 1, osc1PW: 0.5, osc2Level: 0, filterType: 2, filterMode: 0.5,
    cutoff: 240, resonance: 0.3, filterEnv: 0.5, keyTrack: 0.5, fA: 0.001, fD: 0.1, fS: 0, fR: 0.1,
    aA: 0.001, aD: 0.23, aS: 0, aR: 0.05, lfoPitch: 0, velCutoff: 0.2, velAmp: 0.8, vintage: 0.3,
  }, { volume: 0.7, delaySend: 0.25, reverbSend: 0.25 }),

  // ── Atmosphere ─────────────────────────────────────────────────────────
  synth('Arc Drone', 'Atmosphere', COLOSSUS, {
    osc1Wave: 0, osc2Wave: 0, osc2Oct: -1, osc2Detune: 18, osc2Level: 0.8, noiseLevel: 0.08,
    cutoff: 520, resonance: 0.55, filterEnv: 0.1, keyTrack: 0.2,
    aA: 3, aD: 4, aS: 1, aR: 6, fA: 3, fS: 0.8,
    lfoRate: 0.07, lfoShape: 0, lfoDelay: 0, lfoCutoff: 0.4, lfoPitch: 0,
    unison: 2, spread: 0.7, vintage: 0.8,
  }, { volume: 0.5, delaySend: 0.1, reverbSend: 0.6 }),
  synth('Second Sunrise', 'Atmosphere', CINEMA, {
    // A low, round tone at once, and five seconds later a bright one an octave up.
    osc1Wave: 2, osc1Level: 0.7, sine1: 0.35, osc2Wave: 0, osc2Oct: 1, osc2Level: 0.6, osc2Detune: 6,
    cutoff: 700, resonance: 0.1, filterEnv: 0.1, hpf: 40, fA: 1, aA: 0.5, aD: 5, aS: 0.7, aR: 4,
    cutoff2: 500, resonance2: 0.3, filterEnv2: 0.55, hpf2: 350, hpfReso2: 0.5, f2A: 6, f2D: 5, f2S: 0.5, f2R: 5, a2A: 5, a2D: 4, a2S: 0.9, a2R: 5,
    lfoRate: 0.3, lfoCutoff: 0.08, lfoDelay: 2, lfoPitch: 0, vintage: 0.6, chorus: 1, chorusMix: 0.4,
  }, { volume: 0.55, delaySend: 0.2, reverbSend: 0.65 }),
  synth('Broken Beacon', 'Atmosphere', CINEMA, {
    // The ring modulator starts high and falls, and every note clangs differently.
    osc1Wave: 2, osc1Level: 0.8, osc2Wave: 3, osc2Oct: 1, osc2Level: 0.5, osc2Detune: -8,
    cutoff: 3200, resonance: 0.15, filterEnv: 0.2, hpf: 150, hpfReso: 0.3, aA: 0.003, aD: 2.6, aS: 0, aR: 2.4,
    cutoff2: 5000, hpf2: 300, a2A: 0.4, a2D: 3, a2S: 0, a2R: 3,
    ringMix: 0.8, ringSpeed: 210, ringEnv: 0.35, ringA: 0.002, ringD: 1.6, lfoPitch: 0, vintage: 0.6,
  }, { volume: 0.55, delaySend: 0.4, reverbSend: 0.6 }),
  synth('Rust Wind', 'Atmosphere', CINEMA, {
    layers: 0, osc1Level: 0, osc2Level: 0, noiseLevel: 1,
    filterType: 2, filterMode: 0.5, cutoff: 900, resonance: 0.8, filterEnv: 0, keyTrack: 1,
    aA: 2.5, aS: 1, aR: 4, lfoRate: 0.11, lfoShape: 4, lfoCutoff: 0.45, lfoDelay: 0, lfoPitch: 0,
    vintage: 0.6,
  }, { volume: 0.45, reverbSend: 0.6 }),
  synth('Signal Beacon', 'Atmosphere', HORIZON, {
    osc1Wave: 3, osc2Wave: 3, osc2Oct: 2, osc2Semi: 3, osc2Level: 0.3, xmod: 0.6,
    cutoff: 6000, filterEnv: 0, aA: 0.003, aD: 4, aS: 0, aR: 4, lfoRate: 7, lfoAmp: 0.3, lfoDelay: 0, lfoPitch: 0,
  }, { volume: 0.42, delaySend: 0.55, reverbSend: 0.6 }),
  synth('Night Creatures', 'Atmosphere', HEIRLOOM, {
    osc1Wave: 1, osc1PW: 0.3, osc1Level: 0.55, osc2Wave: 2, osc2Oct: 2, osc2Semi: 1, osc2Level: 0, xmodPW: 0.5, xmodCut: 0.55, envPitch: -0.12,
    cutoff: 700, resonance: 0.62, filterEnv: 0.25, keyTrack: 0.6, fA: 0.4, fD: 1.6, fS: 0.3, fR: 2, hpf: 180,
    aA: 0.25, aD: 2, aS: 0.7, aR: 2.8, lfoRate: 6.3, lfoShape: 4, lfoCutoff: 0.35, lfoDelay: 0.3, lfoPitch: 0.03,
    vintage: 0.85,
  }, { volume: 0.56, delaySend: 0.35, reverbSend: 0.6 }),
  synth('Low Orbit', 'Atmosphere', REVERIE, {
    osc1Wave: 1, osc1PW: 0.5, subLevel: 0.5,
    cutoff: 350, resonance: 0.7, filterEnv: 0.3, fA: 4, fD: 5, fS: 0.2,
    aA: 2, aS: 1, aR: 5, lfoRate: 0.15, lfoPW: 0.8, lfoCutoff: 0.2, lfoDelay: 0, lfoPitch: 0,
    chorus: 1, chorusMix: 0.6,
  }, { volume: 0.5, reverbSend: 0.6 }),
  synth('Bowed Metal', 'Atmosphere', CINEMA, {
    layers: 0, osc1Wave: 3, osc2Wave: 3, osc2Oct: 1, osc2Semi: 7, osc2Detune: 7, osc2Level: 0.12, xmod: 0.3, noiseLevel: 0.03,
    cutoff: 2300, resonance: 0.22, filterEnv: 0.25, keyTrack: 0.5, hpf: 180, fA: 1.4, fD: 3, fS: 0.5, fR: 2.5,
    aA: 0.7, aD: 2, aS: 0.85, aR: 3, lfoRate: 3.6, lfoShape: 1, lfoAmp: 0.2, lfoPitch: 0.03, lfoDelay: 0.8,
    vintage: 0.7, velCutoff: 0.4,
  }, { volume: 0.5, delaySend: 0.25, reverbSend: 0.65 }),
  synth('Scrap Metal', 'Atmosphere', CINEMA, {
    layers: 0, osc1Wave: 3, osc2Wave: 3, osc2Oct: 1, osc2Semi: 6, osc2Detune: 31, osc2Level: 0.3, xmod: 0.72, noiseLevel: 0.12,
    cutoff: 1900, resonance: 0.25, filterEnv: 0.3, fA: 0.001, fD: 0.3, fS: 0.1, fR: 0.6, hpf: 150,
    aA: 0.001, aD: 0.9, aS: 0, aR: 0.9, lfoPitch: 0, vintage: 0.8, velCutoff: 0.7, velAmp: 0.7,
  }, { volume: 0.5, delaySend: 0.15, reverbSend: 0.6 }),
  // A station lost between two others: thin hiss from a small speaker, fading slowly. Two voices, one on each side,
  // each with noise of its own. It keeps clear of the piano's range.
  synth('Radio Static', 'Atmosphere', HORIZON, {
    osc1Level: 0, osc2Level: 0, noiseLevel: 1,
    filterType: 2, filterMode: 0.5, cutoff: 2400, resonance: 0.35, filterEnv: 0, keyTrack: 0, hpf: 700, drive: 0,
    aA: 2.5, aS: 1, aR: 3.5, lfoRate: 0.13, lfoShape: 1, lfoAmp: 0.75, lfoCutoff: 0.04, lfoDelay: 0, lfoPitch: 0,
    unison: 2, spread: 0.8, vintage: 0.9,
  }, { volume: 0.45, reverbSend: 0.35 }),

  // ── Drums ──────────────────────────────────────────────────────────────
  drums('Rhythm 78', {}, { volume: 0.7, reverbSend: 0.12 }),
  drums('Deep Machine', {
    kickTune: 42, kickDecay: 1.1, kickPunch: 0.35, snareTune: 160, snareSnappy: 0.7, snareDecay: 0.3,
    hatTone: 0.6, hatDecay: 0.05, hatLevel: 0.35, drumDrive: 0.2, drumTone: 0.75, drumRoom: 0.15,
  }, { volume: 0.7, reverbSend: 0.1 }),
  drums('Dusty Tape Kit', {
    kickTune: 52, kickDecay: 0.4, kickPunch: 0.7, snareTune: 210, snareSnappy: 0.45, snareDecay: 0.18,
    hatTone: 0.35, drumDrive: 0.55, drumTone: 0.3, drumRoom: 0.35,
  }, { volume: 0.72, reverbSend: 0.08 }),
  drums('Tunnel Kit', {
    kickTune: 44, kickDecay: 0.55, kickPunch: 0.3, snareTune: 140, snareSnappy: 0.35, snareDecay: 0.2, snareLevel: 0.6,
    hatTone: 0.25, hatDecay: 0.03, hatLevel: 0.3, tomTune: 84, tomDecay: 0.5, drumDrive: 0.4, drumTone: 0.22, drumRoom: 0.12,
  }, { volume: 0.75, reverbSend: 0 }),
  // Kits of things that are not machines. They keep the machine's kick unless it would stand out.
  drums('Felt Room', {
    ...drumSounds({ snareSound: 'Brush', clapSound: 'Hands', rimSound: 'Knuckle', hatSound: 'Dust', tomSound: 'Skin', shakerSound: 'Sand', bellSound: 'Bottle', cymbalSound: 'Wash' }),
    kickTune: 46, kickPunch: 0.35, drumDrive: 0.2, drumTone: 0.5, drumRoom: 0.3,
  }, { volume: 0.72, reverbSend: 0.14 }),
  drums('Dust Road', {
    ...drumSounds({ kickSound: 'Felt', snareSound: 'Dust', clapSound: 'Slap', rimSound: 'Stick', hatSound: 'Paper', tomSound: 'Carton', shakerSound: 'Seeds', bellSound: 'Plank', cymbalSound: 'Steam' }),
    drumDrive: 0.4, drumTone: 0.4, drumRoom: 0.15,
  }, { volume: 0.72, reverbSend: 0.08 }),
  drums('The Cellar', {
    ...drumSounds({ snareSound: 'Cellar', clapSound: 'Hall', rimSound: 'Pipe', hatSound: 'Breath', tomSound: 'Depth', shakerSound: 'Tide', bellSound: 'Bowl', cymbalSound: 'Gong' }),
    kickTune: 42, kickDecay: 0.8, drumDrive: 0.3, drumTone: 0.35, drumRoom: 0.35,
  }, { volume: 0.72, reverbSend: 0.2 }),
  drums('Rust Yard', {
    ...drumSounds({ kickSound: 'Boulder', snareSound: 'Scrap', clapSound: 'Boards', rimSound: 'Pipe', hatSound: 'Rust', tomSound: 'Barrel', shakerSound: 'Chain', bellSound: 'Rail', cymbalSound: 'Sheet' }),
    drumDrive: 0.35, drumTone: 0.45, drumRoom: 0.25,
  }, { volume: 0.72, reverbSend: 0.15 }),
  drums('Night Broadcast', {
    ...drumSounds({ snareSound: 'Gate', clapSound: 'Hall', rimSound: 'Stick', hatSound: 'Tick', tomSound: 'Skin', shakerSound: 'Sand', bellSound: 'Can', cymbalSound: 'Wash' }),
    kickTune: 46, tomDecay: 0.7, tomTune: 95, drumDrive: 0.3, drumTone: 0.6, drumRoom: 0.25,
  }, { volume: 0.72, reverbSend: 0.15 }),
  drums('Dry Leaves', {
    ...drumSounds({ kickSound: 'Door', snareSound: 'Canvas', clapSound: 'Embers', rimSound: 'Pebble', hatSound: 'Dust', tomSound: 'Log', shakerSound: 'Leaves', bellSound: 'Plank', cymbalSound: 'Swell' }),
    drumDrive: 0.15, drumTone: 0.55, drumRoom: 0.3,
  }, { volume: 0.72, reverbSend: 0.14 }),
];

export const PRESET_CATEGORIES = [...new Set(PRESETS.map((p) => p.category))];

export function findPreset(name: string): Preset {
  const p = PRESETS.find((x) => x.name === name);
  if (!p) throw new Error(`No preset called ${name}`);
  return p;
}

/** What each machine starts with when you switch to it: a sound that shows what it is for. */
const FIRST: Record<string, string> = {
  cinema: 'Rain City Brass',
  heirloom: 'Hearth Keys',
  colossus: 'Haven Pad',
  reverie: 'Felt Piano',
  horizon: 'Horizon Arp',
  bedrock: 'Bedrock Bass',
  heartbeat: 'Deep Machine',
};

export const firstSound = (machine: Machine): Preset => findPreset(FIRST[machine.id]);
