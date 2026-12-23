import { hex2 } from '../song/notes';
import { MODELS, type ParamSpec } from '../song/params';
import type { GlobalFx } from '../song/types';
import { clear, h } from './dom';
import { knob, switches } from './knob';
import { store } from './store';

const lin = (id: string, label: string, min: number, max: number, def: number, extra: Partial<ParamSpec> = {}): ParamSpec => ({
  id,
  label,
  min,
  max,
  def,
  curve: 'lin',
  ...extra,
});

const DELAY_TIMES = [0.25, 0.5, 0.75, 1, 1.5, 2];
const DELAY_NAMES = ['1/16', '1/8', '1/8.', '1/4', '1/4.', '1/2'];

const FX_SPECS: Record<keyof GlobalFx, ParamSpec> = {
  delayTime: lin('delayTime', 'Time', 0, 5, 2, { curve: 'int', options: DELAY_NAMES }),
  delayFeedback: lin('delayFeedback', 'Repeats', 0, 0.95, 0.38),
  delayTone: lin('delayTone', 'Tone', 0, 1, 0.45),
  delayWow: lin('delayWow', 'Wow', 0, 1, 0.35, { help: 'Wow and flutter of the tape' }),
  delayPingPong: lin('delayPingPong', 'Ping-pong', 0, 1, 1, { curve: 'int', options: ['Off', 'On'] }),
  reverbSize: lin('reverbSize', 'Size', 0, 1, 0.75),
  reverbDecay: lin('reverbDecay', 'Decay', 0.3, 20, 4.5, { curve: 'log', unit: 's' }),
  reverbDamp: lin('reverbDamp', 'Damping', 0, 1, 0.45),
  reverbMod: lin('reverbMod', 'Shimmer', 0, 1, 0.5, { help: 'How much the reverb tail drifts and chorus-smears' }),
  tape: lin('tape', 'Tape', 0, 1, 0.35, { help: 'Master tape saturation' }),
  age: lin('age', 'Age', 0, 1, 0.25, { help: 'Plays the mix off an old tape: wow, flutter, softer highs and a little hiss' }),
  master: lin('master', 'Master', 0, 1, 0.8),
};

const MIX = {
  volume: lin('volume', 'Volume', 0, 1, 0.7),
  pan: lin('pan', 'Pan', -1, 1, 0, { unit: 'bi' }),
  delaySend: lin('delaySend', 'Echo', 0, 1, 0),
  reverbSend: lin('reverbSend', 'Reverb', 0, 1, 0.2),
};

export class Mixer {
  readonly el = h('div', { class: 'mixer-view' });
  private meters: HTMLElement[] = [];
  private masterL = h('div', { class: 'meter-fill' });
  private masterR = h('div', { class: 'meter-fill' });

  constructor() {
    store.on('song', () => this.render());
    store.on('view', () => this.render());
    store.on('meters', (m) => {
      if (store.view !== 'mixer') return;
      m.peaks.forEach((p, i) => {
        const el = this.meters[i];
        if (el) el.style.height = `${Math.min(100, Math.sqrt(p) * 100)}%`;
      });
      this.masterL.style.height = `${Math.min(100, m.master[0] * 100)}%`;
      this.masterR.style.height = `${Math.min(100, m.master[1] * 100)}%`;
    });
  }

  render() {
    if (store.view !== 'mixer') return;
    clear(this.el);
    this.meters = [];
    const strips = h('div', { class: 'strips' });
    store.song.instruments.forEach((inst, i) => {
      const color = inst.kind === 'drums' ? '#d9534f' : MODELS[inst.patch.model].color;
      const fill = h('div', { class: 'meter-fill' });
      this.meters.push(fill);
      const fader = h('input', {
        class: 'fader',
        type: 'range',
        min: '0',
        max: '1',
        step: '0.001',
        value: String(inst.volume),
        title: 'Volume',
        attrs: { orient: 'vertical', 'aria-label': `${inst.name} volume` },
        on: {
          input: () => store.tweak((s) => (s.instruments[i].volume = Number(fader.value)), `fader${i}`),
          dblclick: () => {
            fader.value = '0.7';
            store.tweak((s) => (s.instruments[i].volume = 0.7), `fader${i}`);
          },
          keydown: (e: KeyboardEvent) => e.stopPropagation(),
        },
      });
      const strip = h(
        'div',
        { class: `strip${i === store.inst ? ' on' : ''}` },
        h('div', { class: 'strip-head', on: { click: () => store.selectInst(i) } },
          h('span', { class: `inst-idx ic${i % 8}` }, hex2(i)),
          h('span', { class: 'strip-name', title: inst.name }, inst.name),
        ),
        knob(MIX.pan, inst.pan, (v, g) => store.tweak((s) => (s.instruments[i].pan = v), g), { size: 'sm' }).el,
        knob(MIX.delaySend, inst.delaySend, (v, g) => store.tweak((s) => (s.instruments[i].delaySend = v), g), { size: 'sm' }).el,
        knob(MIX.reverbSend, inst.reverbSend, (v, g) => store.tweak((s) => (s.instruments[i].reverbSend = v), g), { size: 'sm' }).el,
        h('div', { class: 'fader-wrap' }, fader, h('div', { class: 'meter' }, fill)),
      );
      strip.style.setProperty('--c', color);
      strips.append(strip);
    });

    const fx = store.song.fx;
    const fxKnob = (k: keyof GlobalFx) => {
      const spec = FX_SPECS[k];
      if (k === 'delayTime') {
        const idx = Math.max(0, DELAY_TIMES.indexOf(fx.delayTime));
        return switches(spec, idx, (v, g) => store.tweak((s) => (s.fx.delayTime = DELAY_TIMES[v]), g)).el;
      }
      if (spec.options) return switches(spec, fx[k], (v, g) => store.tweak((s) => (s.fx[k] = v), g)).el;
      return knob(spec, fx[k], (v, g) => store.tweak((s) => (s.fx[k] = v), g)).el;
    };

    const s = store.song;
    const title = h('input', {
      class: 'song-title',
      value: s.title,
      maxLength: 60,
      spellcheck: false,
      on: {
        change: () => store.mutate((x) => (x.title = title.value.trim() || 'Untitled'), '', true),
        keydown: (e: KeyboardEvent) => e.stopPropagation(),
      },
    });
    const lpb = h('input', {
      class: 'num-input',
      type: 'number',
      min: '1',
      max: '16',
      value: String(s.lpb),
      title: 'Rows per beat: 4 makes each row a sixteenth note',
      on: {
        change: () => store.mutate((x) => (x.lpb = Math.max(1, Math.min(16, Math.round(Number(lpb.value)) || 4))), '', true),
        keydown: (e: KeyboardEvent) => e.stopPropagation(),
      },
    });

    const fxPanel = h(
      'div',
      { class: 'fx-panel' },
      h('section', { class: 'psec song-sec' }, h('h3', null, 'Song'),
        h('label', { class: 'field' }, h('span', null, 'Title'), title),
        h('label', { class: 'field' }, h('span', null, 'Rows per beat'), lpb),
      ),
      h('section', { class: 'psec' }, h('h3', null, 'Tape echo'), h('div', { class: 'pgrid' }, ...(['delayTime', 'delayFeedback', 'delayTone', 'delayWow', 'delayPingPong'] as const).map(fxKnob))),
      h('section', { class: 'psec' }, h('h3', null, 'Hall'), h('div', { class: 'pgrid' }, ...(['reverbSize', 'reverbDecay', 'reverbDamp', 'reverbMod'] as const).map(fxKnob))),
      h('section', { class: 'psec' }, h('h3', null, 'Master'), h('div', { class: 'pgrid' }, ...(['tape', 'age', 'master'] as const).map(fxKnob),
        h('div', { class: 'master-meter' }, h('div', { class: 'meter' }, this.masterL), h('div', { class: 'meter' }, this.masterR)))),
    );
    this.el.append(strips, fxPanel);
  }
}
