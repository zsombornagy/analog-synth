// Writes a whole song from a number. The choices are random, but only between things that work together:
// they all follow the same plan. Start reading at plan.ts.

import { EMPTY, defaultFx, emptyCell, emptyPattern, type Pattern, type Song } from '../../song/types';
import { off, put } from '../compose';
import { Dice } from './dice';
import { chooseGroove, drums, kickRows } from './drums';
import { farewell, fit, hint, makeTheme, type Note } from './melody';
import { alike } from './names';
import { answers, arp, bass, bells, chooseArp, counter, drone, leftHand, pad, sweep, tune, voiceBelow } from './parts';
import { chooseBeat, percussion } from './percussion';
import { BAR, ROWS, makePlan, newRecipe, styleFor, type Level, type Part, type Plan, type Section } from './plan';
import { ROLES, instruments } from './sounds';
import type { Style } from './styles';
import { applyTwists, hasOtherGroove } from './twists';
import { T_AIR, T_ARP, T_BASS, T_BELLS, T_DRONE, T_KEYS, T_LEAD, T_LEFT, T_PAD, TRACKS } from './tracks';

const [PAD, BASS, ARP, LEAD, KEYS, BELLS, DRONE, AIR, KIT] = ROLES.keys();

/** The middle of the melody's range, just above the A that orchestras tune to. Deep sounds play it an octave lower. */
const CENTRE = 70;

/** Where the filters go in a section, from start to end, by how much is going on. */
const OPENING: Record<Level, [number, number]> = { 0: [0x80, 0x80], 1: [0x64, 0x78], 2: [0x7c, 0x86], 3: [0x86, 0x94] };

export const generateSong = (seed: number): Song => writeSong(makePlan(newRecipe(seed)));

/** The number of a new song in a style that `suits`, with a title that is not like those the listener has just seen. */
export function newSeed(seen: string[], suits: (style: Style) => boolean = () => true): number {
  const roll = () => {
    let seed = 0;
    for (let tries = 0; tries < 200; tries++) {
      seed = Math.floor(Math.random() * 2 ** 31);
      if (suits(styleFor(seed))) break;
    }
    return seed;
  };
  for (let tries = 0; tries < 50; tries++) {
    const seed = roll();
    const { title } = makePlan(newRecipe(seed));
    if (!seen.some((other) => alike(title, other))) return seed;
  }
  return roll();
}

export function writeSong(plan: Plan): Song {
  const { harmony, mood, tonic, band, style, recipe: { seed } } = plan;
  const names = [...TRACKS, ...style.drumTracks];
  const groove = chooseGroove(plan.bpm, plan.dice('drums', 'groove'));
  const otherGroove = chooseGroove(plan.bpm, plan.dice('drums', 'other groove'), groove);
  const lightBeat = style.beats && chooseBeat(style.beats, plan.dice('drums', 'beat'));
  const melodyDice = plan.dice('tune', 'melody');
  const themes = { main: makeTheme(melodyDice), other: makeTheme(melodyDice, 3) };
  const bassStyle = plan.dice('bass', 'bass').pick(style.basses);
  const arpStyle = chooseArp(plan.dice('arp', 'arp'), style.arps);

  const write = (section: Section, index: number): Pattern => {
    const p: Pattern = { ...emptyPattern(names.length, ROWS, section.name), section: index };
    const dice = (part: Part) => plan.dice(part, `${part} ${index}`);
    const h = harmony[section.chords];
    const ending = section.chords === 'ending';
    const beat = hasOtherGroove(plan, section) ? otherGroove : groove;
    const theme = section.chords === 'other' ? themes.other : themes.main;
    const told = ending ? farewell(theme) : section.keys === 'hint' ? hint(theme) : theme;
    const notes: Note[] = fit(told, h, mood.five, tonic, CENTRE);

    if (section.pad) pad(p, h, section.pad, PAD);
    if (section.bass) bass(p, plan, section, bassStyle, (b) => kickRows(beat, b), BASS, dice('bass'));
    if (section.arp) arp(p, h, section.arp, arpStyle, !!section.late?.includes('arp'), ARP);
    if (section.lead) {
      tune(p, notes, T_LEAD, LEAD, section.lead === 'double' ? 0x70 : 0x68, band.lead.octave);
      if (section.lead === 'double' && style.second === 'voice') {
        tune(p, voiceBelow(h, notes), T_BELLS, BELLS, 0x54);
      } else if (section.lead === 'double') {
        // An octave up, unless that would be shrill.
        const octave = Math.max(...notes.map((n) => n.note)) + 12 > 88 ? 0 : 1;
        tune(p, notes.filter((n) => n.len >= 6), T_BELLS, BELLS, 0x48, octave);
      }
    }
    if (section.keys === 'melody' || section.keys === 'hint') {
      // Alone, the tune is played lower and softer, with only a left hand under it.
      tune(p, notes, T_KEYS, KEYS, 0x5a, -1);
      leftHand(p, h, KEYS);
    }
    if (section.keys === 'answer') answers(p, h, notes, KEYS, dice('answers'));
    if (section.bells && style.bells === 'sequence') counter(p, h, BELLS, dice('bells'));
    else if (section.bells) bells(p, h, BELLS, 0x44, dice('bells'));
    if (section.drone) drone(p, plan, DRONE);
    if (section.air) put(p, 0, T_AIR, 'C-4', AIR, 0x4c);
    const next = plan.sections[index + 1];
    if (lightBeat) percussion(p, section, next, lightBeat, KIT, dice('drums'));
    else if (style.drumTracks.length) drums(p, section, next, beat, KIT, dice('drums'));
    if (ending) finish(p);

    if (section.pad) sweep(p, T_PAD, PAD, ending ? [0x80, 0x60] : OPENING[section.pad]);
    if (section.arp) sweep(p, T_ARP, ARP, ending ? [0x74, 0x50] : OPENING[section.arp]);
    return p;
  };

  const patterns = plan.sections.map(write);
  applyTwists(patterns, plan, KIT);
  patterns.forEach((p, i) => {
    release(p);
    names.forEach((_, t) => loosen(p, t, new Dice(seed, `hands ${i} ${t}`)));
  });
  if (plan.swing) patterns.forEach((p) => swing(p, plan.swing));

  const fxDice = new Dice(seed, 'room');
  const echoes = plan.twists.has('echoes');
  return {
    version: 1,
    title: plan.title,
    bpm: plan.bpm,
    lpb: 4,
    tpr: 6,
    tracks: names.map((name) => ({ name, mute: false, solo: false })),
    instruments: instruments(band, style.drumTracks.length > 0, plan.dice('band', 'knobs')),
    patterns,
    order: patterns.map((_, i) => i),
    recipe: plan.recipe,
    fx: {
      ...defaultFx(),
      delayTime: echoes ? fxDice.pick([0.75, 1.5]) : fxDice.pick([0.75, 0.75, 1.5, 0.5]),
      delayFeedback: echoes ? fxDice.between(0.6, 0.72) : fxDice.between(0.32, 0.44),
      delayTone: fxDice.between(0.3, 0.45),
      reverbSize: 0.82,
      reverbDecay: fxDice.between(...(style.hall ?? [3.2, 6.5])),
      reverbDamp: fxDice.between(0.45, 0.6),
      tape: 0.37,
      age: plan.twists.has('worn') ? fxDice.between(0.6, 0.75) : fxDice.between(0.2, 0.42),
    },
  };
}

/** The last chord: the machines stop, it rings under the end of the tune, and then the hall has it. */
function finish(p: Pattern) {
  const stop = (track: number, at: number) => {
    for (let r = at; r < ROWS; r++) p.cells[r][track] = emptyCell();
    off(p, at, track);
  };
  stop(T_ARP, ROWS - 2 * BAR);
  for (const t of [T_BASS, T_DRONE]) stop(t, ROWS - BAR);
  for (const t of [T_PAD, T_PAD + 1, T_PAD + 2]) stop(t, ROWS - BAR / 2);
}

/** Stops what is still sounding from the pattern before, on tracks that start this one empty. */
function release(p: Pattern) {
  for (const t of TRACKS.keys()) {
    if (p.cells[0][t].note === EMPTY) off(p, 0, t);
  }
}

/** Small unevenness, as from hands: in how hard every note is played, and in when some of the melodic ones start. */
function loosen(p: Pattern, track: number, dice: Dice) {
  const loose = [T_KEYS, T_LEFT, T_LEAD].includes(track);
  for (const row of p.cells) {
    const c = row[track];
    if (c.note < 0) continue;
    c.vol = Math.max(8, Math.min(127, Math.round(c.vol + dice.between(-6, 6))));
    if (loose && !c.fx && dice.chance(0.35)) [c.fx, c.param] = ['D', 1];
  }
}

/** Plays every second sixteenth a little late. */
function swing(p: Pattern, ticks: number) {
  p.cells.forEach((row, r) => {
    if (r % 2) for (const c of row) if (c.note >= 0 && !c.fx) [c.fx, c.param] = ['D', ticks];
  });
}
