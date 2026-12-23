import {
  DRUM_NAMES,
  DRUM_PARAMS,
  MODELS,
  MODEL_FILTER,
  SYNTH_PARAMS,
  defaultPatch,
  normalisePatch,
  type ParamSpec,
  type Patch,
} from '../song/params';
import { PRESETS, PRESET_CATEGORIES, type Preset } from '../song/presets';
import type { Instrument } from '../song/types';
import { clear, h } from './dom';
import { control, knob, type Control } from './knob';
import { store } from './store';

const spec = (list: ParamSpec[], id: string) => {
  const s = list.find((x) => x.id === id);
  if (!s) throw new Error(`No param ${id}`);
  return s;
};

const MIX_SPECS: Record<string, ParamSpec> = {
  volume: { id: 'volume', label: 'Volume', min: 0, max: 1, def: 0.7, curve: 'lin' },
  pan: { id: 'pan', label: 'Pan', min: -1, max: 1, def: 0, curve: 'lin', unit: 'bi' },
  delaySend: { id: 'delaySend', label: 'Echo', min: 0, max: 1, def: 0, curve: 'lin' },
  reverbSend: { id: 'reverbSend', label: 'Reverb', min: 0, max: 1, def: 0.2, curve: 'lin' },
};

const SYNTH_SECTIONS: { title: string; ids: string[]; wide?: boolean }[] = [
  { title: 'Oscillator 1', ids: ['osc1Wave', 'osc1Oct', 'osc1PW', 'osc1Level'] },
  { title: 'Oscillator 2', ids: ['osc2Wave', 'osc2Oct', 'osc2Semi', 'osc2Detune', 'osc2PW', 'osc2Level', 'osc2Sync', 'xmod'], wide: true },
  { title: 'Source', ids: ['subLevel', 'noiseLevel'] },
  { title: 'Filter', ids: ['filterType', 'cutoff', 'resonance', 'filterEnv', 'keyTrack', 'filterMode', 'hpf', 'drive'], wide: true },
  { title: 'Filter envelope', ids: ['fA', 'fD', 'fS', 'fR'] },
  { title: 'Amp envelope', ids: ['aA', 'aD', 'aS', 'aR'] },
  { title: 'LFO', ids: ['lfoShape', 'lfoRate', 'lfoDelay', 'lfoPitch', 'lfoCutoff', 'lfoPW', 'lfoAmp'], wide: true },
  { title: 'Voice', ids: ['voiceMode', 'unison', 'spread', 'glide', 'vintage', 'velCutoff', 'velAmp', 'brilliance'], wide: true },
  { title: 'Chorus', ids: ['chorus', 'chorusMix'] },
];

const DRUM_SECTIONS: { title: string; ids: string[] }[] = [
  { title: 'Kick', ids: ['kickTune', 'kickDecay', 'kickPunch', 'kickLevel'] },
  { title: 'Snare', ids: ['snareTune', 'snareSnappy', 'snareDecay', 'snareLevel'] },
  { title: 'Hats', ids: ['hatTone', 'hatDecay', 'openDecay', 'hatLevel'] },
  { title: 'Toms & percussion', ids: ['tomTune', 'tomDecay', 'percLevel'] },
  { title: 'Kit', ids: ['drumDrive', 'drumTone', 'drumRoom'] },
];

// ── Your own presets, kept in the browser ───────────────────────────────
const USER_KEY = 'afterglow.presets.v1';

function userPresets(): Preset[] {
  try {
    const list = JSON.parse(localStorage.getItem(USER_KEY) ?? '[]') as Preset[];
    return list.map((p) => ({ ...p, category: 'Yours', patch: normalisePatch(p.kind, p.patch) }));
  } catch {
    return [];
  }
}

function saveUserPreset(p: Preset) {
  const list = userPresets().filter((x) => x.name !== p.name);
  list.push(p);
  localStorage.setItem(USER_KEY, JSON.stringify(list));
}

function allPresets(kind: Instrument['kind']) {
  return [...PRESETS, ...userPresets()].filter((p) => p.kind === kind);
}

/** A patch rolled at random, but within ranges that tend to sound good. */
export function surprisePatch(): Patch {
  const r = Math.random;
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const model = Math.floor(r() * 6);
  const pad = r() < 0.45;
  const pluck = !pad && r() < 0.5;
  return normalisePatch('synth', {
    model,
    filterType: MODEL_FILTER[model],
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
  });
}

export class SynthPanel {
  readonly el = h('div', { class: 'synth-view' });
  private controls = new Map<string, Control>();

  constructor() {
    store.on('inst', () => this.render());
    store.on('song', () => this.render());
    store.on('view', () => store.view === 'synth' && this.render());
    this.render();
  }

  private get inst(): Instrument {
    return store.song.instruments[store.inst];
  }

  render() {
    if (store.view !== 'synth') return;
    clear(this.el);
    this.controls.clear();
    const inst = this.inst;
    if (!inst) return;
    const panel = h('div', { class: `panel ${inst.kind}` });
    const color = inst.kind === 'drums' ? '#d9534f' : MODELS[inst.patch.model].color;
    panel.style.setProperty('--model', color);
    panel.append(this.header(inst));
    const body = h('div', { class: 'panel-body' });
    if (inst.kind === 'drums') {
      body.append(this.pads());
      for (const sec of DRUM_SECTIONS) body.append(this.section(sec.title, sec.ids.map((id) => spec(DRUM_PARAMS, id))));
    } else {
      body.append(this.models(inst));
      for (const sec of SYNTH_SECTIONS) {
        const s = this.section(sec.title, sec.ids.map((id) => spec(SYNTH_PARAMS, id)), sec.wide);
        if (sec.title.endsWith('envelope')) s.append(this.envGraph(sec.ids));
        body.append(s);
      }
    }
    body.append(this.mixSection(inst));
    panel.append(body);
    this.el.append(h('div', { class: 'cheek left' }), panel, h('div', { class: 'cheek right' }));
  }

  private header(inst: Instrument) {
    const index = store.inst;
    const name = h('input', {
      class: 'inst-name',
      value: inst.name,
      maxLength: 40,
      spellcheck: false,
      title: 'Instrument name',
      on: {
        change: () => store.mutate((s) => (s.instruments[index].name = name.value.trim() || inst.name), '', true),
        keydown: (e: KeyboardEvent) => {
          e.stopPropagation();
          if (e.key === 'Enter') name.blur();
        },
      },
    });

    const presets = allPresets(inst.kind);
    const select = h('select', { class: 'preset-select', title: 'Load a preset' });
    select.append(h('option', { value: '' }, 'Presets…'));
    const cats = [...PRESET_CATEGORIES, 'Yours'];
    for (const cat of cats) {
      const items = presets.filter((p) => p.category === cat);
      if (!items.length) continue;
      const g = h('optgroup', { label: cat });
      for (const p of items) g.append(h('option', { value: p.name }, p.name));
      select.append(g);
    }
    select.addEventListener('change', () => {
      const p = presets.find((x) => x.name === select.value);
      if (p) this.loadPreset(p);
    });
    select.addEventListener('keydown', (e) => e.stopPropagation());

    const step = (dir: number) => {
      const i = presets.findIndex((p) => p.name === inst.name);
      const p = presets[(i + dir + presets.length) % presets.length];
      this.loadPreset(p);
    };

    const model = inst.kind === 'drums' ? null : MODELS[inst.patch.model];
    return h(
      'div',
      { class: 'panel-head' },
      h(
        'div',
        { class: 'brand' },
        h('span', { class: 'brand-name' }, 'AFTERGLOW'),
        h('span', { class: 'brand-model' }, inst.kind === 'drums' ? 'RHYTHM COMPOSER' : `${model!.name.toUpperCase()} VOICE`),
      ),
      h('span', { class: 'inst-num' }, index.toString(16).toUpperCase().padStart(2, '0')),
      name,
      h('div', { class: 'preset-nav' },
        h('button', { class: 'btn', title: 'Previous preset', on: { click: () => step(-1) } }, '◀'),
        select,
        h('button', { class: 'btn', title: 'Next preset', on: { click: () => step(1) } }, '▶'),
        inst.kind === 'synth' ? h('button', { class: 'btn', title: 'Roll a random patch', on: { click: () => this.loadPatch(surprisePatch(), 'Surprise') } }, 'Surprise') : null,
        h('button', { class: 'btn', title: 'Back to a plain starting patch', on: { click: () => this.loadPatch(defaultPatch(inst.kind), inst.kind === 'drums' ? 'Kit' : 'Init') } }, 'Init'),
        h('button', { class: 'btn', title: 'Save this sound as your own preset (kept in this browser)', on: { click: () => this.saveAsPreset() } }, 'Save'),
      ),
      model ? h('div', { class: 'model-blurb' }, `${model.mood}. After the ${model.after}.`) : h('div', { class: 'model-blurb' }, 'Analog drum sounds. C kick, D snare, D# clap, E hat, F# open hat, F/G/A toms, C# rim, G# shaker, A# cowbell, B cymbal.'),
    );
  }

  private loadPreset(p: Preset) {
    const index = store.inst;
    store.mutate((s) => {
      const i = s.instruments[index];
      i.kind = p.kind;
      i.patch = { ...p.patch };
      i.name = p.name;
    }, '', true);
    store.status(`Loaded ${p.name}`);
  }

  private loadPatch(patch: Patch, name: string) {
    const index = store.inst;
    store.mutate((s) => {
      s.instruments[index].patch = patch;
      s.instruments[index].name = name;
    }, '', true);
  }

  private saveAsPreset() {
    const inst = this.inst;
    const name = prompt('Name for this preset', inst.name);
    if (!name) return;
    saveUserPreset({ name: name.slice(0, 40), category: 'Yours', kind: inst.kind, patch: { ...inst.patch } });
    store.mutate((s) => (s.instruments[store.inst].name = name.slice(0, 40)), '', true);
    store.status(`Saved preset ${name}`);
  }

  private models(inst: Instrument) {
    const row = h('div', { class: 'models' });
    MODELS.forEach((m, i) => {
      const b = h(
        'button',
        {
          class: `model-btn${inst.patch.model === i ? ' on' : ''}`,
          title: `${m.name}: ${m.mood}. After the ${m.after}.`,
          on: {
            click: () => {
              const index = store.inst;
              store.mutate((s) => {
                const p = s.instruments[index].patch;
                s.instruments[index].patch = { ...p, model: i, filterType: MODEL_FILTER[i] };
              }, '', true);
            },
          },
        },
        h('span', { class: 'model-name' }, m.name),
        h('span', { class: 'model-after' }, m.after),
      );
      b.style.setProperty('--c', m.color);
      row.append(b);
    });
    return row;
  }

  private section(title: string, specs: ParamSpec[], wide = false) {
    const sec = h('section', { class: `psec${wide ? ' wide' : ''}` }, h('h3', null, title));
    const grid = h('div', { class: 'pgrid' });
    const index = store.inst;
    for (const s of specs) {
      const c = control(s, this.inst.patch[s.id], (v, gesture) => {
        store.setParam(index, s.id, v, gesture);
        if (s.id.startsWith('f') || s.id.startsWith('a')) this.updateEnvGraphs();
      });
      this.controls.set(s.id, c);
      grid.append(c.el);
    }
    sec.append(grid);
    return sec;
  }

  private mixSection(inst: Instrument) {
    const index = store.inst;
    const sec = h('section', { class: 'psec mix' }, h('h3', null, 'Output'));
    const grid = h('div', { class: 'pgrid' });
    for (const key of ['volume', 'pan', 'delaySend', 'reverbSend'] as const) {
      const c = knob(MIX_SPECS[key], inst[key], (v, gesture) => store.tweak((s) => (s.instruments[index][key] = v), gesture));
      grid.append(c.el);
    }
    sec.append(grid);
    return sec;
  }

  private envGraphs: { el: SVGSVGElement; ids: string[] }[] = [];

  private envGraph(ids: string[]) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('class', 'env-graph');
    svg.setAttribute('viewBox', '0 0 160 44');
    svg.setAttribute('preserveAspectRatio', 'none');
    this.envGraphs.push({ el: svg, ids });
    this.drawEnv(svg, ids);
    return svg;
  }

  private updateEnvGraphs() {
    this.envGraphs = this.envGraphs.filter((g) => g.el.isConnected);
    for (const g of this.envGraphs) this.drawEnv(g.el, g.ids);
  }

  private drawEnv(svg: SVGSVGElement, ids: string[]) {
    const p = this.inst.patch;
    const [a, d, s, r] = ids.map((id) => p[id]);
    // Times on a soft log scale so short and long envelopes both read.
    const w = (t: number) => 8 + 30 * Math.log10(1 + t * 9);
    const xa = w(a);
    const xd = xa + w(d);
    const xs = xd + 24;
    const xr = xs + w(r);
    const total = xr;
    const sx = (x: number) => (x / total) * 156 + 2;
    const y = (v: number) => 41 - v * 37;
    const pts: string[] = [`M ${sx(0)} ${y(0)}`];
    pts.push(`C ${sx(xa * 0.3)} ${y(0.6)}, ${sx(xa * 0.7)} ${y(0.95)}, ${sx(xa)} ${y(1)}`);
    pts.push(`C ${sx(xa + (xd - xa) * 0.2)} ${y(s + (1 - s) * 0.2)}, ${sx(xa + (xd - xa) * 0.5)} ${y(s)}, ${sx(xd)} ${y(s)}`);
    pts.push(`L ${sx(xs)} ${y(s)}`);
    pts.push(`C ${sx(xs + (xr - xs) * 0.2)} ${y(s * 0.2)}, ${sx(xs + (xr - xs) * 0.5)} ${y(0)}, ${sx(xr)} ${y(0)}`);
    svg.innerHTML = `<path class="env-fill" d="${pts.join(' ')} L ${sx(xr)} ${y(0)} Z"/><path class="env-line" d="${pts.join(' ')}"/>`;
  }

  private pads() {
    const sec = h('section', { class: 'psec wide pads-sec' }, h('h3', null, 'Pads'));
    const grid = h('div', { class: 'drum-pads' });
    DRUM_NAMES.forEach((name, i) => {
      const note = 60 + i;
      const pad = h('button', {
        class: 'drum-pad',
        title: `${name}: plays note ${['C-', 'C#', 'D-', 'D#', 'E-', 'F-', 'F#', 'G-', 'G#', 'A-', 'A#', 'B-'][i]}4`,
        on: {
          pointerdown: () => {
            void store.noteOn(note, 0.9);
            pad.classList.add('hit');
            setTimeout(() => pad.classList.remove('hit'), 120);
            setTimeout(() => store.noteOff(note), 50);
          },
        },
      }, name);
      grid.append(pad);
    });
    sec.append(grid);
    return sec;
  }
}
