import { KEY_TO_SEMI, MAX_NOTE, MIN_NOTE, hex2, noteName } from '../song/notes';
import {
  EFFECTS,
  EFFECT_KEYS,
  EMPTY,
  MAX_PATTERNS,
  MAX_ROWS,
  MAX_TRACKS,
  NOTE_OFF,
  emptyCell,
  emptyPattern,
  type Cell,
} from '../song/types';
import { clear, h } from './dom';
import { store, type Selection } from './store';

const ROW_H = 20;
const COLS = 8;

let clipboard: Cell[][] | null = null;

function cellHtml(c: Cell, t: number): string {
  const note = c.note === EMPTY ? '<b class="dim">···</b>' : c.note === NOTE_OFF ? '<b class="off">===</b>' : noteName(c.note);
  const inst = hex2(c.inst);
  const vol = hex2(c.vol);
  const fx = c.fx || '·';
  const prm = c.fx ? hex2(c.param) : '··';
  const ic = c.inst >= 0 ? ` ic${c.inst % 8}` : '';
  return (
    `<span class="cell${ic}" data-t="${t}">` +
    `<span class="n${c.note === EMPTY ? ' e' : ''}" data-c="0">${note}</span>` +
    `<span class="i${c.inst < 0 ? ' e' : ''}" data-c="1">${inst[0]}</span><span class="i${c.inst < 0 ? ' e' : ''}" data-c="2">${inst[1]}</span>` +
    `<span class="v${c.vol < 0 ? ' e' : ''}" data-c="3">${vol[0]}</span><span class="v${c.vol < 0 ? ' e' : ''}" data-c="4">${vol[1]}</span>` +
    `<span class="f${c.fx ? '' : ' e'}" data-c="5">${fx}</span>` +
    `<span class="p${c.fx ? '' : ' e'}" data-c="6">${prm[0]}</span><span class="p${c.fx ? '' : ' e'}" data-c="7">${prm[1]}</span>` +
    `</span>`
  );
}

const normSel = (s: Selection): Selection => ({
  r0: Math.min(s.r0, s.r1),
  r1: Math.max(s.r0, s.r1),
  t0: Math.min(s.t0, s.t1),
  t1: Math.max(s.t0, s.t1),
});

export class Tracker {
  readonly el = h('div', { class: 'tracker-view' });
  private bar = h('div', { class: 'pattern-bar' });
  private scroller = h('div', { class: 'grid-scroll', tabIndex: -1 });
  private heads = h('div', { class: 'track-heads' });
  private rowsEl = h('div', { class: 'rows' });
  private rowEls: HTMLElement[] = [];
  private playRow = -1;
  private auditioning = new Map<string, number>();

  constructor() {
    this.scroller.append(this.heads, this.rowsEl);
    this.el.append(this.bar, this.scroller, this.effectHelp());
    store.on('song', ({ structural }) => {
      if (store.view !== 'tracker') return;
      if (structural || this.rowEls.length !== store.currentPattern.rows) this.build();
      else this.refreshRows();
    });
    store.on('cursor', () => this.drawCursor(true));
    store.on('play', (p) => this.onPlay(p));
    store.on('view', () => store.view === 'tracker' && this.build());
    this.rowsEl.addEventListener('pointerdown', (e) => this.onPointer(e));
    this.build();
  }

  // ── Building ───────────────────────────────────────────────────────────
  build() {
    if (store.view !== 'tracker') return;
    this.buildBar();
    this.buildHeads();
    const pat = store.currentPattern;
    const lpb = store.song.lpb;
    const frag = document.createDocumentFragment();
    this.rowEls = [];
    for (let r = 0; r < pat.rows; r++) {
      const row = document.createElement('div');
      row.className = `row${r % (lpb * 4) === 0 ? ' bar' : r % lpb === 0 ? ' beat' : ''}`;
      row.dataset.r = String(r);
      row.innerHTML = this.rowHtml(r);
      this.rowEls.push(row);
      frag.append(row);
    }
    clear(this.rowsEl);
    this.rowsEl.append(frag);
    this.playRow = -1;
    if (store.play.playing && store.play.pattern === store.pattern) this.markPlay(store.play.row);
    this.drawCursor(false);
  }

  private rowHtml(r: number) {
    const cells = store.currentPattern.cells[r];
    let html = `<span class="rn">${r.toString(16).toUpperCase().padStart(2, '0')}</span>`;
    for (let t = 0; t < store.song.tracks.length; t++) html += cellHtml(cells[t], t);
    return html;
  }

  private redrawRow(r: number) {
    const el = this.rowEls[r];
    if (el) el.innerHTML = this.rowHtml(r);
  }

  private buildBar() {
    clear(this.bar);
    const s = store.song;
    const patSel = h('select', { class: 'pat-select', title: 'Pattern to edit' });
    s.patterns.forEach((p, i) => patSel.append(h('option', { value: String(i), selected: i === store.pattern }, `${hex2(i)} ${p.name || ''}`)));
    patSel.addEventListener('change', () => store.selectPattern(Number(patSel.value)));
    patSel.addEventListener('keydown', (e) => e.stopPropagation());

    const name = h('input', {
      class: 'pat-name',
      value: store.currentPattern.name,
      placeholder: 'Name',
      maxLength: 24,
      spellcheck: false,
      on: {
        change: () => store.mutate((x) => (x.patterns[store.pattern].name = name.value.trim()), '', true),
        keydown: (e: KeyboardEvent) => {
          e.stopPropagation();
          if (e.key === 'Enter') name.blur();
        },
      },
    });

    const rows = h('input', {
      class: 'pat-rows',
      type: 'number',
      min: '1',
      max: String(MAX_ROWS),
      value: String(store.currentPattern.rows),
      title: 'Rows in this pattern',
      on: {
        change: () => this.setRows(Number(rows.value)),
        keydown: (e: KeyboardEvent) => e.stopPropagation(),
      },
    });

    this.bar.append(
      h('label', { class: 'bar-label' }, 'Pattern'),
      patSel,
      name,
      h('label', { class: 'bar-label' }, 'Rows'),
      rows,
      h('button', { class: 'btn', title: 'New empty pattern', on: { click: () => this.newPattern(false) } }, 'New'),
      h('button', { class: 'btn', title: 'Copy this pattern into a new one', on: { click: () => this.newPattern(true) } }, 'Clone'),
      h('button', { class: 'btn', title: 'Delete this pattern (and its slots in the song order)', on: { click: () => this.deletePattern() } }, 'Delete'),
      h('span', { class: 'bar-gap' }),
      h('label', { class: 'bar-label' }, 'Tracks'),
      h('button', { class: 'btn sm', title: 'Remove the last track', on: { click: () => this.setTracks(s.tracks.length - 1) } }, '−'),
      h('span', { class: 'bar-val' }, String(s.tracks.length)),
      h('button', { class: 'btn sm', title: 'Add a track', on: { click: () => this.setTracks(s.tracks.length + 1) } }, '+'),
      h('span', { class: 'bar-gap' }),
      h('button', {
        class: `btn toggle${store.follow ? ' on' : ''}`,
        title: 'Follow the playhead',
        on: {
          click: (e: MouseEvent) => {
            store.follow = !store.follow;
            (e.currentTarget as HTMLElement).classList.toggle('on', store.follow);
          },
        },
      }, 'Follow'),
      h('button', { class: 'btn', title: 'Effect commands', on: { click: () => this.el.classList.toggle('show-fx') } }, 'Effects'),
    );
  }

  private buildHeads() {
    clear(this.heads);
    this.heads.append(h('span', { class: 'rn' }));
    store.song.tracks.forEach((tr, t) => {
      const name = h('input', {
        class: 'th-name',
        value: tr.name,
        maxLength: 24,
        spellcheck: false,
        on: {
          change: () => store.mutate((s) => (s.tracks[t].name = name.value.trim() || `Track ${t + 1}`), '', true),
          keydown: (e: KeyboardEvent) => {
            e.stopPropagation();
            if (e.key === 'Enter') name.blur();
          },
        },
      });
      const mute = h('button', { class: `th-btn m${tr.mute ? ' on' : ''}`, title: 'Mute', on: { click: () => store.mutate((s) => (s.tracks[t].mute = !s.tracks[t].mute), '', true) } }, 'M');
      const solo = h('button', { class: `th-btn s${tr.solo ? ' on' : ''}`, title: 'Solo', on: { click: () => store.mutate((s) => (s.tracks[t].solo = !s.tracks[t].solo), '', true) } }, 'S');
      this.heads.append(h('span', { class: `th${tr.mute ? ' muted' : ''}` }, name, mute, solo));
    });
  }

  private effectHelp() {
    return h(
      'div',
      { class: 'fx-help' },
      h('h4', null, 'Effect commands'),
      ...EFFECTS.map((e) => h('div', { class: 'fx-row' }, h('b', null, e.key), h('span', null, e.text.replace(/^\w+: /, '')))),
    );
  }

  // ── Pattern-level actions ──────────────────────────────────────────────
  private setRows(n: number) {
    const rows = Math.max(1, Math.min(MAX_ROWS, Math.round(n) || 64));
    store.mutate((s) => {
      const p = s.patterns[store.pattern];
      while (p.cells.length < rows) p.cells.push(Array.from({ length: s.tracks.length }, emptyCell));
      p.cells.length = rows;
      p.rows = rows;
    }, '', true);
  }

  private newPattern(cloneIt: boolean) {
    if (store.song.patterns.length >= MAX_PATTERNS) return store.status('That is the most patterns a song can have');
    store.mutate((s) => {
      const src = s.patterns[store.pattern];
      const p = cloneIt ? structuredClone(src) : emptyPattern(s.tracks.length, src.rows);
      if (cloneIt) p.name = `${src.name || 'Pattern'} copy`.slice(0, 24);
      s.patterns.push(p);
      s.order.splice(store.orderPos + 1, 0, s.patterns.length - 1);
    }, '', true);
    store.orderPos += 1;
    store.selectPattern(store.song.patterns.length - 1);
  }

  private deletePattern() {
    const s = store.song;
    if (s.patterns.length <= 1) return store.status('A song needs at least one pattern');
    const del = store.pattern;
    const name = s.patterns[del].name || hex2(del);
    store.mutate((song) => {
      song.patterns.splice(del, 1);
      song.order = song.order.filter((p) => p !== del).map((p) => (p > del ? p - 1 : p));
      if (song.order.length === 0) song.order = [0];
    }, '', true);
    store.selectOrder(Math.min(store.orderPos, store.song.order.length - 1));
    store.status(`Deleted pattern ${name}. Undo brings it back.`);
  }

  private setTracks(n: number) {
    const count = Math.max(1, Math.min(MAX_TRACKS, n));
    if (count === store.song.tracks.length) return;
    store.mutate((s) => {
      while (s.tracks.length < count) s.tracks.push({ name: `Track ${s.tracks.length + 1}`, mute: false, solo: false });
      s.tracks.length = count;
      for (const p of s.patterns) {
        for (const row of p.cells) {
          while (row.length < count) row.push(emptyCell());
          row.length = count;
        }
      }
    }, '', true);
  }

  // ── Cursor & playhead ──────────────────────────────────────────────────
  private drawCursor(scroll: boolean) {
    this.rowsEl.querySelectorAll('.cur, .cur-cell, .cur-row, .sel').forEach((e) => e.classList.remove('cur', 'cur-cell', 'cur-row', 'sel'));
    const { row, track, col } = store.cursor;
    const rowEl = this.rowEls[row];
    if (rowEl) {
      rowEl.classList.add('cur-row');
      const cell = rowEl.querySelector(`[data-t="${track}"]`);
      cell?.classList.add('cur-cell');
      cell?.querySelector(`[data-c="${col}"]`)?.classList.add('cur');
    }
    if (store.sel) {
      const s = normSel(store.sel);
      for (let r = s.r0; r <= s.r1; r++) {
        const el = this.rowEls[r];
        if (!el) continue;
        for (let t = s.t0; t <= s.t1; t++) el.querySelector(`[data-t="${t}"]`)?.classList.add('sel');
      }
    }
    this.el.classList.toggle('editing', store.edit);
    if (scroll && !(store.play.playing && store.follow)) this.scrollTo(row, false);
  }

  private scrollTo(row: number, centre: boolean) {
    const sc = this.scroller;
    const headH = this.heads.offsetHeight;
    const y = row * ROW_H;
    const view = sc.clientHeight - headH;
    if (centre) {
      sc.scrollTop = y - view / 2 + ROW_H / 2;
    } else if (y < sc.scrollTop) {
      sc.scrollTop = y - ROW_H * 2;
    } else if (y + ROW_H > sc.scrollTop + view) {
      sc.scrollTop = y + ROW_H * 3 - view;
    }
    // Keep the cursor's track in view sideways.
    const cell = this.rowEls[row]?.querySelector(`[data-t="${store.cursor.track}"]`) as HTMLElement | null;
    if (cell) {
      const left = cell.offsetLeft - 40;
      const right = cell.offsetLeft + cell.offsetWidth;
      if (left < sc.scrollLeft) sc.scrollLeft = left;
      else if (right > sc.scrollLeft + sc.clientWidth) sc.scrollLeft = right - sc.clientWidth + 8;
    }
  }

  private onPlay(p: { playing: boolean; order: number; pattern: number; row: number }) {
    if (store.view !== 'tracker') return;
    if (!p.playing) {
      this.markPlay(-1);
      this.scrollTo(store.cursor.row, false);
      return;
    }
    if (store.follow && p.pattern !== store.pattern) {
      store.orderPos = p.order;
      store.pattern = p.pattern;
      this.build();
      store.emit('cursor', undefined);
    }
    if (p.pattern === store.pattern) {
      this.markPlay(p.row);
      if (store.follow) this.scrollTo(p.row, true);
    } else this.markPlay(-1);
  }

  private markPlay(row: number) {
    if (this.playRow >= 0) this.rowEls[this.playRow]?.classList.remove('play');
    this.playRow = row;
    if (row >= 0) this.rowEls[row]?.classList.add('play');
  }

  private onPointer(e: PointerEvent) {
    const target = e.target as HTMLElement;
    const sub = target.closest('[data-c]') as HTMLElement | null;
    const cell = target.closest('[data-t]') as HTMLElement | null;
    const row = target.closest('.row') as HTMLElement | null;
    if (!row) return;
    const r = Number(row.dataset.r);
    const t = cell ? Number(cell.dataset.t) : store.cursor.track;
    const c = sub ? Number(sub.dataset.c) : 0;
    if (e.shiftKey) {
      store.sel = { r0: store.cursor.row, t0: store.cursor.track, r1: r, t1: t };
    } else {
      store.cursor = { row: r, track: t, col: c };
      store.sel = null;
      // Drag to select.
      const startR = r;
      const startT = t;
      const move = (ev: PointerEvent) => {
        const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
        const rr = el?.closest('.row') as HTMLElement | null;
        const cc = el?.closest('[data-t]') as HTMLElement | null;
        if (!rr) return;
        const r1 = Number(rr.dataset.r);
        const t1 = cc ? Number(cc.dataset.t) : startT;
        if (r1 !== startR || t1 !== startT) {
          store.sel = { r0: startR, t0: startT, r1, t1 };
          this.drawCursor(false);
        }
      };
      const up = () => {
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
    }
    this.drawCursor(false);
  }

  // ── Keyboard ───────────────────────────────────────────────────────────
  /** Returns true when the key was used. */
  keydown(e: KeyboardEvent): boolean {
    const mod = e.metaKey || e.ctrlKey;
    const pat = store.currentPattern;
    const cur = store.cursor;
    const tracks = store.song.tracks.length;

    if (mod) {
      switch (e.code) {
        case 'KeyC':
          this.copy(false);
          return true;
        case 'KeyX':
          this.copy(true);
          return true;
        case 'KeyV':
          this.paste();
          return true;
        case 'KeyA':
          store.sel = { r0: 0, t0: 0, r1: pat.rows - 1, t1: tracks - 1 };
          this.drawCursor(false);
          return true;
        case 'ArrowUp':
        case 'ArrowDown':
          this.transpose((e.code === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? 12 : 1));
          return true;
      }
      return false;
    }

    const move = (dr: number, dt: number, dc: number, extend = false) => {
      const before = { row: cur.row, track: cur.track };
      let col = cur.col + dc;
      let track = cur.track + dt;
      if (col >= COLS) {
        col = 0;
        track++;
      } else if (col < 0) {
        col = COLS - 1;
        track--;
      }
      track = (track + tracks) % tracks;
      let row = cur.row + dr;
      if (row < 0) row = extend ? 0 : pat.rows - 1;
      if (row >= pat.rows) row = extend ? pat.rows - 1 : 0;
      store.cursor = { row, track, col };
      if (extend) {
        if (!store.sel) store.sel = { r0: before.row, t0: before.track, r1: row, t1: track };
        else store.sel = { ...store.sel, r1: row, t1: track };
      } else store.sel = null;
      store.emit('cursor', undefined);
    };

    switch (e.code) {
      case 'ArrowUp':
        move(-1, 0, 0, e.shiftKey);
        return true;
      case 'ArrowDown':
        move(1, 0, 0, e.shiftKey);
        return true;
      case 'ArrowLeft':
        if (e.shiftKey) move(0, -1, 0, true);
        else move(0, 0, -1);
        return true;
      case 'ArrowRight':
        if (e.shiftKey) move(0, 1, 0, true);
        else move(0, 0, 1);
        return true;
      case 'Tab':
        store.cursor = { ...cur, track: (cur.track + (e.shiftKey ? -1 : 1) + tracks) % tracks, col: 0 };
        store.sel = null;
        store.emit('cursor', undefined);
        return true;
      case 'PageUp':
        move(-Math.min(16, cur.row) || 0, 0, 0, e.shiftKey);
        return true;
      case 'PageDown':
        move(Math.min(16, pat.rows - 1 - cur.row), 0, 0, e.shiftKey);
        return true;
      case 'Home':
        store.cursor = { ...cur, row: 0 };
        store.emit('cursor', undefined);
        return true;
      case 'End':
        store.cursor = { ...cur, row: pat.rows - 1 };
        store.emit('cursor', undefined);
        return true;
      case 'Escape':
        if (store.sel) {
          store.sel = null;
          this.drawCursor(false);
        } else {
          store.edit = !store.edit;
          store.status(store.edit ? 'Edit mode: keys write into the pattern' : 'Edit mode off: keys only play');
          store.emit('cursor', undefined);
        }
        return true;
      case 'Delete':
      case 'Backspace':
        if (!store.edit) return false;
        if (store.sel) this.clearSelection();
        else {
          this.clearField(e.shiftKey);
          move(e.code === 'Backspace' ? -1 : store.step, 0, 0);
        }
        return true;
      case 'Insert':
        if (store.edit) this.shiftTrack(1);
        return true;
    }

    if (cur.col === 0) {
      if (e.code === 'Digit1' || e.code === 'Backquote') {
        if (!store.edit) return false;
        this.write((c) => {
          c.note = NOTE_OFF;
          c.inst = EMPTY;
        });
        move(store.step, 0, 0);
        return true;
      }
      const semi = KEY_TO_SEMI[e.code];
      if (semi !== undefined && !e.altKey) {
        if (e.repeat) return true;
        const note = store.octave * 12 + 12 + semi;
        if (note < MIN_NOTE || note > MAX_NOTE) return true;
        this.audition(e.code, note);
        if (store.edit) {
          this.write((c) => {
            c.note = note;
            c.inst = store.inst;
          });
          move(store.step, 0, 0);
        }
        return true;
      }
      return false;
    }

    // Hex digits and effect letters.
    const ch = e.key.length === 1 ? e.key.toUpperCase() : '';
    if (!ch) return false;
    if (cur.col === 5) {
      if (!EFFECT_KEYS.has(ch)) return false;
      if (!store.edit) return true;
      this.write((c) => {
        c.fx = ch;
      });
      move(0, 0, 1);
      return true;
    }
    const digit = parseInt(ch, 16);
    if (Number.isNaN(digit) || !/^[0-9A-F]$/.test(ch)) return false;
    if (!store.edit) return true;
    const hi = cur.col === 1 || cur.col === 3 || cur.col === 6;
    this.write((c) => {
      const field = cur.col <= 2 ? 'inst' : cur.col <= 4 ? 'vol' : 'param';
      const old = c[field] < 0 ? 0 : c[field];
      let v = hi ? (digit << 4) | (old & 15) : (old & 0xf0) | digit;
      if (field === 'inst') v = Math.min(v, store.song.instruments.length - 1);
      if (field === 'vol') v = Math.min(v, 0x7f);
      c[field] = v;
      if (field === 'param' && !c.fx) c.fx = 'C';
    });
    if (hi) move(0, 0, 1);
    else {
      store.cursor = { ...store.cursor, col: cur.col - 1 };
      move(store.step, 0, 0);
    }
    return true;
  }

  keyup(e: KeyboardEvent) {
    const note = this.auditioning.get(e.code);
    if (note !== undefined) {
      this.auditioning.delete(e.code);
      store.noteOff(note);
    }
  }

  private audition(code: string, note: number) {
    const prev = this.auditioning.get(code);
    if (prev !== undefined) store.noteOff(prev);
    this.auditioning.set(code, note);
    void store.noteOn(note, 0.8);
  }

  // ── Editing helpers ────────────────────────────────────────────────────
  private write(fn: (c: Cell) => void) {
    const { row, track } = store.cursor;
    store.mutate((s) => fn(s.patterns[store.pattern].cells[row][track]), '', false);
  }

  private clearField(whole: boolean) {
    const col = store.cursor.col;
    this.write((c) => {
      if (whole) Object.assign(c, emptyCell());
      else if (col === 0 || col <= 2) {
        c.note = EMPTY;
        c.inst = EMPTY;
      } else if (col <= 4) c.vol = EMPTY;
      else {
        c.fx = '';
        c.param = 0;
      }
    });
  }

  private region(): Selection {
    if (store.sel) return normSel(store.sel);
    const { row, track } = store.cursor;
    return { r0: row, r1: row, t0: track, t1: track };
  }

  private copy(cut: boolean) {
    const s = this.region();
    const pat = store.currentPattern;
    clipboard = [];
    for (let r = s.r0; r <= s.r1; r++) clipboard.push(pat.cells[r].slice(s.t0, s.t1 + 1).map((c) => ({ ...c })));
    if (cut) this.clearSelection();
    store.status(`${cut ? 'Cut' : 'Copied'} ${s.r1 - s.r0 + 1} rows × ${s.t1 - s.t0 + 1} tracks`);
  }

  private paste() {
    if (!clipboard) return store.status('Nothing copied yet');
    const clip = clipboard;
    const { row, track } = store.cursor;
    store.mutate((s) => {
      const p = s.patterns[store.pattern];
      clip.forEach((cells, dr) => {
        const r = row + dr;
        if (r >= p.rows) return;
        cells.forEach((c, dt) => {
          const t = track + dt;
          if (t < s.tracks.length) p.cells[r][t] = { ...c };
        });
      });
    });
    store.status('Pasted');
  }

  private clearSelection() {
    const s = this.region();
    store.mutate((song) => {
      const p = song.patterns[store.pattern];
      for (let r = s.r0; r <= s.r1; r++) for (let t = s.t0; t <= s.t1; t++) p.cells[r][t] = emptyCell();
    });
  }

  private transpose(semis: number) {
    const s = this.region();
    store.mutate((song) => {
      const p = song.patterns[store.pattern];
      for (let r = s.r0; r <= s.r1; r++)
        for (let t = s.t0; t <= s.t1; t++) {
          const c = p.cells[r][t];
          if (c.note >= 0) c.note = Math.max(MIN_NOTE, Math.min(MAX_NOTE, c.note + semis));
        }
    }, `transpose${s.r0}-${s.t0}`);
  }

  /** Inserts (1) or removes (-1) a row at the cursor in the current track. */
  shiftTrack(dir: 1 | -1) {
    const { row, track } = store.cursor;
    store.mutate((song) => {
      const p = song.patterns[store.pattern];
      const col = p.cells.map((r) => r[track]);
      if (dir === 1) {
        col.splice(row, 0, emptyCell());
        col.length = p.rows;
      } else {
        col.splice(row, 1);
        col.push(emptyCell());
      }
      col.forEach((c, r) => (p.cells[r][track] = c));
    });
  }

  /** Rows changed by a mutate that is not structural: cheap partial redraw. */
  refreshRows() {
    for (let r = 0; r < this.rowEls.length; r++) this.redrawRow(r);
    this.drawCursor(false);
  }
}
