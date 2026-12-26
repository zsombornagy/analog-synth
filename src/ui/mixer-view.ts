import { DELAY_BEATS, FX_PARAMS, FX_SECTIONS, STRIP_PARAMS, type StripParam } from '../song/mix-params';
import { METERS, meterOf, type MeterId } from '../song/meter';
import { hex2, keyName } from '../song/notes';
import { isInstrumentAudible } from '../song/song';
import { TUNINGS, tuningKind } from '../song/tuning';
import type { GlobalFx, Instrument } from '../song/types';
import { store } from '../state/store';
import { bandButton, partDie } from './by-chance-controls';
import { control, knob } from './controls';
import { h, numberField, textField } from './dom';
import { instrumentLook, tintClass } from './instrument-look';
import { muteAndSolo } from './mute-solo';
import { createBigScope } from './scope';

const meter = () => h('div', { class: 'meter-fill' });
const setMeter = (el: HTMLElement | undefined, level: number) => el && (el.style.height = `${Math.min(100, level * 100)}%`);

/** The scope, a strip per instrument, then the song's settings and shared effects. */
export class MixerView {
  readonly el = h('div', { class: 'mixer-view' });
  private meters: HTMLElement[] = [];
  private readonly master = [meter(), meter()];
  private readonly scope = createBigScope();

  constructor() {
    store.on('song', (scope) => scope === 'all' && this.render());
    store.on('instrument', () => this.render());
    store.on('view', () => this.render());
    store.on('meters', ({ peaks, master }) => {
      if (store.view !== 'mixer') return;
      peaks.forEach((peak, i) => setMeter(this.meters[i], Math.sqrt(peak)));
      this.master.forEach((el, side) => setMeter(el, master[side]));
    });
    this.render();
  }

  private render() {
    if (store.view !== 'mixer') return;
    const { instruments } = store.song;
    this.meters = instruments.map(meter);
    const scrolled = this.el.querySelector('.strips')?.scrollLeft ?? 0;
    this.el.replaceChildren(
      this.scope,
      h('div', { class: 'strips' }, ...instruments.map((inst, i) => strip(inst, i, this.meters[i]))),
      h('div', { class: 'fx-panel' }, songSection(), ...FX_SECTIONS.map(fxSection)),
    );
    this.el.querySelector('.strips')!.scrollLeft = scrolled;
    this.el.querySelector('.fx-panel > :last-child .pgrid')!.append(
      h('div', { class: 'master-meter' }, ...this.master.map((fill) => h('div', { class: 'meter' }, fill))),
    );
  }
}

function strip(inst: Instrument, index: number, fill: HTMLElement) {
  const set = (id: StripParam) => (value: number, gesture: string) => store.tweak((s) => (s.instruments[index][id] = value), gesture);
  const setVolume = () => set('volume')(Number(fader.value), `fader${index}`);
  const fader: HTMLInputElement = h('input', {
    class: 'fader',
    type: 'range',
    min: '0',
    max: '1',
    step: '0.001',
    title: 'Volume',
    attrs: { 'aria-label': `${inst.name} volume` },
    on: {
      input: setVolume,
      dblclick: () => {
        fader.value = String(STRIP_PARAMS.volume.def);
        setVolume();
      },
    },
  });
  fader.value = String(inst.volume);
  const silent = !isInstrumentAudible(store.song, index);
  return h('div', { class: `strip${index === store.instrumentIndex ? ' on' : ''}${silent ? ' silent' : ''}`, vars: { '--c': instrumentLook(inst).color } },
    h('div', { class: 'strip-head', on: { click: () => store.selectInstrument(index) } },
      h('span', { class: `inst-idx ${tintClass(index)}` }, hex2(index)),
      h('span', { class: 'strip-name', title: inst.name }, inst.name),
    ),
    h('div', { class: 'strip-switches' }, ...muteAndSolo(inst, (s) => s.instruments[index]), partDie(index)),
    ...(['pan', 'delaySend', 'reverbSend'] as const).map((id) => knob(STRIP_PARAMS[id], inst[id], set(id), 'sm')),
    h('div', { class: 'fader-wrap' }, fader, h('div', { class: 'meter' }, fill)),
  );
}

function songSection() {
  const { title, lpb } = store.song;
  return h('section', { class: 'psec song-sec' }, h('h3', null, 'Song'),
    h('label', { class: 'field' }, h('span', null, 'Title'),
      textField(title, (text) => store.change((s) => (s.title = text || 'Untitled')), { class: 'song-title', maxLength: 60 }),
    ),
    h('label', { class: 'field' }, h('span', null, 'Rows per beat'),
      numberField(lpb, 1, 16, (n) => store.change((s) => (s.lpb = n)), { class: 'num-input', title: 'Rows per beat: 4 makes each row a sixteenth note' }),
    ),
    h('label', { class: 'field' }, h('span', null, 'Time signature'), meterSelect()),
    h('label', { class: 'field' }, h('span', null, 'Tuning'), ...tuningSelects()),
    bandButton('btn'),
  );
}

/** Where the tracker draws its lines. The sound stays the same. */
function meterSelect() {
  const el = h('select', { title: 'Where the tracker draws the lines for bars and beats. It does not change the sound', on: { change: () => store.change((s) => {
    if (el.value === METERS[0].id) delete s.meter;
    else s.meter = el.value as MeterId;
  }) } }, ...METERS.map(({ id }) => h('option', { value: id }, id)));
  el.value = meterOf(store.song).id;
  return el;
}

/** The tuning, and the key it is built on. */
function tuningSelects() {
  const { tuning } = store.song;
  const kind = h('select', { title: tuningKind(tuning)?.about ?? 'How the twelve keys are tuned. Drums stay as they are', on: { change: () => store.change((s) => {
    if (kind.value) s.tuning = { id: kind.value, key: s.tuning?.key ?? 0 };
    else delete s.tuning;
  }) } },
    h('option', { value: '' }, 'Piano'),
    ...TUNINGS.map(({ id, name, about }) => h('option', { value: id, title: about }, name)));
  kind.value = tuning?.id ?? '';
  if (!tuning) return [kind];
  const key = h('select', { title: 'The key that the tuning is built on', attrs: { 'aria-label': 'Key of the tuning' }, on: { change: () => store.change((s) => (s.tuning = { id: tuning.id, key: Number(key.value) })) } },
    ...Array.from({ length: 12 }, (_, i) => h('option', { value: String(i) }, `on ${keyName(i)}`)));
  key.value = String(tuning.key);
  return [kind, key];
}

function fxSection({ title, ids }: (typeof FX_SECTIONS)[number]) {
  return h('section', { class: 'psec' }, h('h3', null, title), h('div', { class: 'pgrid' }, ...ids.map(fxControl)));
}

function fxControl(id: keyof GlobalFx) {
  const value = store.song.fx[id];
  // The song stores the echo time in beats; the switch picks one from a list.
  const isTime = id === 'delayTime';
  const shown = isTime ? DELAY_BEATS.indexOf(value) : value;
  return control(FX_PARAMS[id], shown, (v, gesture) => store.tweak((s) => (s.fx[id] = isTime ? DELAY_BEATS[v] : v), gesture));
}
