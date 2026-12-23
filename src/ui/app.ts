import { DEMOS } from '../song/demos';
import { hex2 } from '../song/notes';
import { newSong, songSeconds } from '../song/song';
import { EFFECTS } from '../song/types';
import { h } from './dom';
import { exportWav, openSongFile, saveSongFile, shareLink, songFromLink } from './io';
import { Jam, Piano, connectMidi } from './keyboard';
import { Mixer } from './mixer';
import { Sidebar } from './sidebar';
import { store, type View } from './store';
import { SynthPanel } from './synthPanel';
import { Tracker } from './tracker';

import changelog from '../../CHANGELOG.md?raw';
import { COMMIT, VERSION, parseChangelog, releaseHtml } from '../version';

const SEEN_KEY = 'afterglow.seenVersion';

export class App {
  private tracker = new Tracker();
  private synth = new SynthPanel();
  private mixer = new Mixer();
  private sidebar = new Sidebar();
  private piano = new Piano();
  private jam = new Jam();
  private main = h('main', { class: 'main' });
  private tabs = new Map<View, HTMLElement>();
  private statusText = h('span', { class: 'status-text' });
  private statusInfo = h('span', { class: 'status-info' });
  private playBtn!: HTMLButtonElement;
  private posEl = h('span', { class: 'pos' });
  private bpmInput!: HTMLInputElement;
  private scope = h('canvas', { class: 'scope', width: 360, height: 64 });
  private voicesEl = h('span', { class: 'voices' });
  private statusTimer = 0;

  constructor(root: HTMLElement) {
    root.append(
      this.header(),
      h('div', { class: 'body' }, this.sidebar.el, this.main),
      h('footer', { class: 'footer' }, this.piano.el, h('div', { class: 'statusbar' }, this.statusText, this.statusInfo)),
    );
    this.main.append(this.tracker.el, this.synth.el, this.mixer.el);
    this.showView();

    store.on('view', () => this.showView());
    store.on('status', (t) => this.setStatus(t));
    store.on('play', () => this.updateTransport());
    store.on('cursor', () => this.updateInfo());
    store.on('inst', () => this.updateInfo());
    store.on('song', () => {
      this.bpmInput.value = String(store.song.bpm);
      this.updateInfo();
    });
    store.on('meters', (m) => {
      this.voicesEl.textContent = `${m.voices} voices`;
      if (store.play.playing && Number(this.bpmInput.value) !== m.bpm && document.activeElement !== this.bpmInput) this.bpmInput.value = String(m.bpm);
    });

    window.addEventListener('keydown', (e) => this.keydown(e));
    window.addEventListener('keyup', (e) => this.keyup(e));
    window.addEventListener('blur', () => this.jam.releaseAll());
    this.updateTransport();
    this.updateInfo();
    this.drawScope();
    this.powerOn(root);
  }

  // ── Header ─────────────────────────────────────────────────────────────
  private header() {
    this.playBtn = h('button', { class: 'tbtn play', title: 'Play / stop (Space)', on: { click: () => store.togglePlay() } }, '▶');
    const loop = h('button', {
      class: 'tbtn loop',
      title: 'Loop the current pattern instead of playing the song',
      on: {
        click: () => {
          store.loopPattern = !store.loopPattern;
          loop.classList.toggle('on', store.loopPattern);
          if (store.play.playing) void store.playSong();
        },
      },
    }, '⟲');
    const rec = h('button', {
      class: 'tbtn rec',
      title: 'Edit mode: keys write notes into the pattern (Esc)',
      on: {
        click: () => {
          store.edit = !store.edit;
          store.emit('cursor', undefined);
        },
      },
    }, '●');
    store.on('cursor', () => rec.classList.toggle('on', store.edit));

    this.bpmInput = h('input', {
      class: 'bpm',
      type: 'number',
      min: '32',
      max: '255',
      value: String(store.song.bpm),
      title: 'Tempo in beats per minute',
      on: {
        change: () => {
          const v = Math.max(32, Math.min(255, Math.round(Number(this.bpmInput.value)) || 100));
          store.mutate((s) => (s.bpm = v), 'bpm');
        },
        keydown: (e: KeyboardEvent) => e.stopPropagation(),
      },
    });

    const tab = (v: View, label: string, key: string) => {
      const b = h('button', { class: 'tab', title: `${label} (${key})`, on: { click: () => store.setView(v) } }, label);
      this.tabs.set(v, b);
      return b;
    };

    const menu = h('div', { class: 'menu' },
      h('button', { class: 'btn', title: 'Start a new, empty song', on: { click: () => confirm('Start a new song? The current one can still be brought back with Undo.') && store.replaceSong(newSong(), 'New song') } }, 'New'),
      h('button', { class: 'btn', title: 'Open a song file', on: { click: openSongFile } }, 'Open'),
      h('button', { class: 'btn', title: 'Save the song as a file', on: { click: saveSongFile } }, 'Save'),
      h('button', { class: 'btn', title: 'Render the song to a WAV file', on: { click: exportWav } }, 'Export WAV'),
      h('button', { class: 'btn', title: 'Copy a link that contains the whole song', on: { click: () => void shareLink() } }, 'Share'),
      h('button', { class: 'btn', title: 'Load one of the built-in songs', on: { click: () => this.demoPicker() } }, 'Demos'),
      h('button', { class: 'btn', title: 'Keys and effects (?)', on: { click: () => this.toggleHelp() } }, '?'),
    );

    return h('header', { class: 'header' },
      h('div', { class: 'logo' },
        h('span', { class: 'logo-row' }, h('span', { class: 'logo-word' }, 'Afterglow'), this.versionButton()),
        h('span', { class: 'logo-sub' }, 'analog polysynth & tracker'),
      ),
      h('div', { class: 'transport' }, this.playBtn, loop, rec,
        h('label', { class: 'bpm-wrap' }, this.bpmInput, h('span', null, 'BPM')),
        this.posEl,
      ),
      h('div', { class: 'tabs' }, tab('tracker', 'Tracker', 'F1'), tab('synth', 'Synth', 'F2'), tab('mixer', 'Mixer', 'F3')),
      h('div', { class: 'scope-wrap' }, this.scope, this.voicesEl),
      menu,
    );
  }

  private showView() {
    this.tracker.el.hidden = store.view !== 'tracker';
    this.synth.el.hidden = store.view !== 'synth';
    this.mixer.el.hidden = store.view !== 'mixer';
    for (const [v, b] of this.tabs) b.classList.toggle('on', v === store.view);
  }

  private updateTransport() {
    const p = store.play;
    this.playBtn.textContent = p.playing ? '■' : '▶';
    this.playBtn.classList.toggle('on', p.playing);
    this.posEl.textContent = p.playing ? `${hex2(p.order)} · ${hex2(p.pattern)} · ${hex2(p.row)}` : `${hex2(store.orderPos)} · ${hex2(store.pattern)} · ${hex2(store.cursor.row)}`;
  }

  private updateInfo() {
    const inst = store.song.instruments[store.inst];
    this.statusInfo.textContent = `Instrument ${hex2(store.inst)} ${inst?.name ?? ''}  ·  Octave ${store.octave}  ·  Step ${store.step}  ·  ${store.edit ? 'EDIT' : 'play'}`;
    if (!store.play.playing) this.updateTransport();
  }

  private setStatus(text: string) {
    this.statusText.textContent = text;
    this.statusText.classList.add('fresh');
    clearTimeout(this.statusTimer);
    this.statusTimer = window.setTimeout(() => this.statusText.classList.remove('fresh'), 2500);
  }

  // ── Oscilloscope ───────────────────────────────────────────────────────
  private drawScope() {
    const c = this.scope;
    const g = c.getContext('2d')!;
    const data = new Float32Array(2048);
    const frame = () => {
      requestAnimationFrame(frame);
      const w = c.width;
      const hh = c.height;
      g.fillStyle = 'rgba(16, 13, 10, 0.55)';
      g.fillRect(0, 0, w, hh);
      const a = store.audio.analyser;
      if (!a) return;
      a.getFloatTimeDomainData(data);
      // Trigger on a rising zero crossing so the trace stands still.
      let start = 0;
      for (let i = 1; i < 1024; i++) {
        if (data[i - 1] < 0 && data[i] >= 0) {
          start = i;
          break;
        }
      }
      g.beginPath();
      for (let x = 0; x < w; x++) {
        const v = data[start + Math.floor((x / w) * 1024)] ?? 0;
        const y = hh / 2 - v * hh * 0.45;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokeStyle = '#ffb454';
      g.lineWidth = 1.6;
      g.shadowColor = '#ff8a2a';
      g.shadowBlur = 8;
      g.stroke();
      g.shadowBlur = 0;
    };
    frame();
  }

  // ── Keys ───────────────────────────────────────────────────────────────
  private keydown(e: KeyboardEvent) {
    const t = e.target as HTMLElement;
    const modal = document.querySelector('.modal-back');
    if (modal && e.key === 'Escape') {
      e.preventDefault();
      if (this.help) this.toggleHelp();
      else modal.remove();
      return;
    }
    if (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA') return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) store.redo();
      else store.undo();
      return;
    }
    if (mod && e.code === 'KeyY') {
      e.preventDefault();
      store.redo();
      return;
    }
    if (mod && e.code === 'KeyS') {
      e.preventDefault();
      saveSongFile();
      return;
    }
    switch (e.code) {
      case 'F1':
        e.preventDefault();
        store.setView('tracker');
        return;
      case 'F2':
        e.preventDefault();
        store.setView('synth');
        return;
      case 'F3':
        e.preventDefault();
        store.setView('mixer');
        return;
      case 'Space':
        e.preventDefault();
        if (e.shiftKey) void store.playFromCursor();
        else store.togglePlay();
        return;
      case 'Enter':
        if (store.view === 'tracker') {
          e.preventDefault();
          void store.playFromCursor();
          return;
        }
        break;
      case 'BracketLeft':
      case 'BracketRight': {
        e.preventDefault();
        const d = e.code === 'BracketLeft' ? -1 : 1;
        if (e.shiftKey) store.step = Math.max(0, Math.min(16, store.step + d));
        else store.octave = Math.max(0, Math.min(8, store.octave + d));
        this.updateInfo();
        store.status(e.shiftKey ? `Step ${store.step}` : `Octave ${store.octave}`);
        return;
      }
      case 'Slash':
        if (e.shiftKey) {
          e.preventDefault();
          this.toggleHelp();
          return;
        }
        break;
    }
    // Instrument up/down with Alt + arrows, from any view.
    if (e.altKey && (e.code === 'ArrowUp' || e.code === 'ArrowDown')) {
      e.preventDefault();
      store.selectInst(store.inst + (e.code === 'ArrowUp' ? -1 : 1));
      return;
    }
    let used = false;
    if (store.view === 'tracker') used = this.tracker.keydown(e);
    else used = this.jam.keydown(e);
    if (used) e.preventDefault();
  }

  private keyup(e: KeyboardEvent) {
    this.tracker.keyup(e);
    this.jam.keyup(e);
  }

  // ── Help ───────────────────────────────────────────────────────────────
  private help: HTMLElement | null = null;

  private toggleHelp() {
    if (this.help) {
      this.help.remove();
      this.help = null;
      return;
    }
    const keys: [string, string][] = [
      ['Space', 'Play / stop (Shift: from the cursor row)'],
      ['Enter', 'Play the pattern from the cursor row'],
      ['Esc', 'Edit mode on / off (or clear the selection)'],
      ['Z S X D C … / Q 2 W 3 E …', 'Play notes, two octaves (writes them in edit mode)'],
      ['1 or `', 'Note off (===) in edit mode'],
      ['[ ]', 'Octave down / up'],
      ['Shift [ ]', 'Step size down / up (rows to move after typing)'],
      ['0-9 A-F', 'Type instrument, volume and effect values'],
      ['Arrows, Tab, PgUp/PgDn', 'Move around the pattern'],
      ['Shift + arrows or drag', 'Select a block'],
      ['⌘/Ctrl C X V', 'Copy, cut, paste'],
      ['⌘/Ctrl ↑ ↓', 'Transpose a semitone (with Shift: an octave)'],
      ['Delete / Backspace', 'Clear the field (Shift: whole cell)'],
      ['Insert', 'Insert a row in this track'],
      ['Alt ↑ ↓', 'Previous / next instrument'],
      ['⌘/Ctrl Z, Shift ⌘/Ctrl Z', 'Undo, redo'],
      ['F1 F2 F3', 'Tracker, synth panel, mixer'],
    ];
    this.help = h('div', { class: 'modal-back', on: { click: (e: MouseEvent) => e.target === this.help && this.toggleHelp() } },
      h('div', { class: 'modal help' },
        h('h3', null, 'Keys'),
        h('div', { class: 'help-grid' }, ...keys.flatMap(([k, v]) => [h('kbd', null, k), h('span', null, v)])),
        h('h3', null, 'Pattern columns'),
        h('p', null, 'Each cell reads NOTE · INSTRUMENT · VOLUME · EFFECT. A note without a volume plays at 64 (hex). A new note in a track releases the one before it; === releases it on its own. Use several tracks for chords.'),
        h('h3', null, 'Effects'),
        h('div', { class: 'help-grid' }, ...EFFECTS.flatMap((fx) => [h('kbd', null, fx.key), h('span', null, `${fx.name}. ${fx.text.replace(/^\w+: /, '')}`)])),
        h('p', { class: 'build' }, `Afterglow ${VERSION}${COMMIT ? ` (${COMMIT})` : ''}`),
        h('button', { class: 'btn', on: { click: () => this.toggleHelp() } }, 'Close'),
      ),
    );
    document.body.append(this.help);
  }

  // ── Version and what's new ─────────────────────────────────────────────
  private versionBtn: HTMLButtonElement | null = null;

  private versionButton() {
    const seen = localStorage.getItem(SEEN_KEY);
    this.versionBtn = h('button', {
      class: `version${seen !== VERSION ? ' unseen' : ''}`,
      title: `What's new in Afterglow${COMMIT ? ` (build ${COMMIT})` : ''}`,
      on: { click: () => this.whatsNew() },
    }, VERSION);
    return this.versionBtn;
  }

  private whatsNew() {
    localStorage.setItem(SEEN_KEY, VERSION);
    this.versionBtn?.classList.remove('unseen');
    const releases = parseChangelog(changelog);
    const back = h('div', { class: 'modal-back', on: { click: (e: MouseEvent) => e.target === back && back.remove() } });
    const list = h('div', { class: 'releases' });
    for (const r of releases) {
      const body = h('div', { class: 'release-body' });
      body.innerHTML = releaseHtml(r.body);
      list.append(h('section', { class: 'release' },
        h('h4', null, h('span', { class: 'rel-version' }, r.version), h('span', { class: 'rel-date' }, r.date)),
        body,
      ));
    }
    back.append(h('div', { class: 'modal whats-new' },
      h('h3', null, "What's new"),
      list,
      h('button', { class: 'btn', on: { click: () => back.remove() } }, 'Close'),
    ));
    document.body.append(back);
  }

  // ── Built-in songs ─────────────────────────────────────────────────────
  private demoPicker() {
    const back = h('div', { class: 'modal-back', on: { click: (e: MouseEvent) => e.target === back && back.remove() } });
    const list = h('div', { class: 'demo-list' });
    for (const d of DEMOS) {
      const song = d.make();
      const sec = Math.round(songSeconds(song));
      list.append(h('button', {
        class: 'demo',
        on: {
          click: () => {
            back.remove();
            store.replaceSong(song, `Loaded "${d.title}". Undo brings your song back.`);
          },
        },
      },
        h('b', null, d.title),
        h('span', { class: 'demo-meta' }, `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} · ${song.bpm} BPM · ${song.instruments.length} instruments`),
        h('span', { class: 'demo-mood' }, d.mood),
      ));
    }
    back.append(h('div', { class: 'modal demos' }, h('h3', null, 'Built-in songs'), list, h('button', { class: 'btn', on: { click: () => back.remove() } }, 'Close')));
    document.body.append(back);
  }

  // ── Power on ───────────────────────────────────────────────────────────
  private powerOn(root: HTMLElement) {
    const overlay = h('div', { class: 'power' },
      h('div', { class: 'power-inner' },
        h('div', { class: 'power-title' }, 'Afterglow'),
        h('div', { class: 'power-sub' }, 'A vintage analog polysynth and tracker'),
        h('div', { class: 'power-version' }, `Version ${VERSION}`),
        h('button', { class: 'power-btn', title: 'Start' }, h('span', { class: 'power-led' }), 'Power on'),
        h('div', { class: 'power-hint' }, 'Opens with "First Light". Press Space to play it; there are more songs under Demos.'),
      ),
    );
    root.append(overlay);
    const start = async () => {
      overlay.classList.add('gone');
      setTimeout(() => overlay.remove(), 700);
      await store.ensureAudio();
      void connectMidi((note, vel) => {
        if (vel > 0) {
          void store.noteOn(note, vel);
          if (store.edit && store.view === 'tracker') {
            const { row, track } = store.cursor;
            store.mutate((s) => {
              const c = s.patterns[store.pattern].cells[row][track];
              c.note = note;
              c.inst = store.inst;
              c.vol = Math.round(vel * 127);
            });
            store.cursor = { ...store.cursor, row: (row + store.step) % store.currentPattern.rows };
            store.emit('cursor', undefined);
          }
        } else store.noteOff(note);
      });
    };
    overlay.addEventListener('click', () => void start(), { once: true });
    window.addEventListener('keydown', function first(e) {
      if (!overlay.isConnected) return window.removeEventListener('keydown', first);
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        window.removeEventListener('keydown', first, true);
        void start();
      }
    }, true);
  }
}

export async function boot(root: HTMLElement) {
  new App(root);
  const linked = await songFromLink();
  if (linked) {
    store.replaceSong(linked, `Opened "${linked.title}" from the link`);
    history.replaceState(null, '', location.pathname);
  }
}
