import { hex2 } from '../../song/notes';
import { orderRegion } from '../../song/edit';
import { store } from '../../state/store';
import { h } from '../dom';
import { cellHtml } from './columns';
import { Playhead } from './playhead';
import { createTrackHead } from './track-head';

const ROW_HEIGHT = 20;
/** How long a finger's scrolling keeps the page to itself after it last moved. */
const TOUCH_REST_MS = 600;

const wantsStillness = matchMedia('(prefers-reduced-motion: reduce)');

/** The pattern itself: rows of cells, with the cursor, the selection and the playhead. */
export class Grid {
  private readonly heads = h('div', { class: 'track-heads' });
  private readonly body = h('div', { class: 'rows' });
  readonly el = h('div', { class: 'grid-scroll', tabIndex: -1 }, this.heads, this.body);
  private rows: HTMLElement[] = [];
  private playRow = -1;
  /** The yellow line. It slides over the rows as they slide under it, so while following it stands still. */
  private readonly line = h('div', { class: 'play-line', hidden: true });
  private readonly playhead = new Playhead();
  private bpm = store.song.bpm;
  private frame = 0;
  private touchedUntil = 0;

  constructor() {
    this.body.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    // The F effect can change the tempo while playing.
    store.on('meters', (m) => (this.bpm = m.bpm));
    this.letFingersScroll();
  }

  /** Builds everything again, for another pattern or a different shape. */
  build() {
    const { pattern, song } = store;
    const { lpb } = song;
    this.heads.replaceChildren(h('span', { class: 'rn' }), ...song.tracks.map(createTrackHead));
    this.rows = pattern.cells.map((_, r) => {
      const bar = r % (lpb * 4) === 0 ? ' bar' : '';
      const alt = Math.floor(r / lpb) % 2 === 0 ? ' alt' : '';
      return h('div', { class: `row${bar}${alt}`, dataset: { r: String(r) }, innerHTML: this.rowHtml(r) });
    });
    this.body.replaceChildren(...this.rows, this.line);
    this.playRow = -1;
    this.drawPlayhead();
    this.drawCursor();
  }

  /** Redraws the cells only. */
  refresh() {
    this.rows.forEach((row, r) => (row.innerHTML = this.rowHtml(r)));
    this.drawCursor();
  }

  private rowHtml(r: number) {
    return `<span class="rn">${hex2(r)}</span>${store.pattern.cells[r].map(cellHtml).join('')}`;
  }

  private cellAt(row: number, track: number) {
    return this.rows[row]?.querySelector<HTMLElement>(`[data-t="${track}"]`) ?? null;
  }

  drawCursor() {
    for (const cls of ['cur', 'cur-cell', 'cur-row', 'sel']) {
      this.body.querySelectorAll(`.${cls}`).forEach((el) => el.classList.remove(cls));
    }
    const { row, track, col } = store.cursor;
    this.rows[row]?.classList.add('cur-row');
    const cell = this.cellAt(row, track);
    cell?.classList.add('cur-cell');
    cell?.querySelector(`[data-c="${col}"]`)?.classList.add('cur');
    if (!store.selection) return;
    const { r0, r1, t0, t1 } = orderRegion(store.selection);
    for (let r = r0; r <= r1; r++) for (let t = t0; t <= t1; t++) this.cellAt(r, t)?.classList.add('sel');
  }

  drawPlayhead() {
    const { playing, pattern, row } = store.transport;
    this.rows[this.playRow]?.classList.remove('play');
    this.playRow = playing && pattern === store.patternIndex ? row : -1;
    this.rows[this.playRow]?.classList.add('play');
    this.line.hidden = this.playRow < 0;
    if (this.playRow < 0) return;
    this.playhead.rowStarted(this.playRow, performance.now());
    if (!this.frame) this.glide();
  }

  /** Moves the line, and the page under it, once a frame for as long as the pattern plays. */
  private glide = (now = performance.now()) => {
    this.frame = 0;
    if (this.playRow < 0 || store.view !== 'tracker') return;
    this.frame = requestAnimationFrame(this.glide);
    const position = this.playhead.advance(now, 60000 / (this.bpm * store.song.lpb));
    const y = (wantsStillness.matches ? this.playRow : position) * ROW_HEIGHT;
    let rounding = 0;
    if (store.follow && now > this.touchedUntil) {
      const view = this.el.clientHeight - this.heads.offsetHeight;
      const top = y - view / 2 + ROW_HEIGHT / 2;
      this.el.scrollTop = top;
      // Browsers round this, some to whole pixels. Rounding the line the same way keeps it from trembling.
      const off = this.el.scrollTop - top;
      if (Math.abs(off) < 1) rounding = off;
    }
    this.line.style.transform = `translateY(${y + rounding}px)`;
  };

  /** Following would fight a finger, so it waits until the finger is up and the page has come to rest. */
  private letFingersScroll() {
    const hold = (until: () => number) => () => (this.touchedUntil = until());
    const rest = () => performance.now() + TOUCH_REST_MS;
    this.el.addEventListener('touchstart', hold(() => Infinity), { passive: true });
    this.el.addEventListener('touchend', hold(rest), { passive: true });
    this.el.addEventListener('touchcancel', hold(rest), { passive: true });
    this.el.addEventListener('scroll', () => {
      if (performance.now() < this.touchedUntil && this.touchedUntil !== Infinity) this.touchedUntil = rest();
    }, { passive: true });
  }

  /** Scrolls just enough to show the cursor, unless the playhead is being followed. */
  revealCursor() {
    const { el } = this;
    const { row, track } = store.cursor;
    if (!(store.transport.playing && store.follow)) {
      const view = el.clientHeight - this.heads.offsetHeight;
      const y = row * ROW_HEIGHT;
      if (y < el.scrollTop) el.scrollTop = y - ROW_HEIGHT * 2;
      else if (y + ROW_HEIGHT > el.scrollTop + view) el.scrollTop = y + ROW_HEIGHT * 3 - view;
    }
    const cell = this.cellAt(row, track);
    if (!cell) return;
    const left = cell.offsetLeft - 40; // Clear of the row numbers, which stay put.
    const right = cell.offsetLeft + cell.offsetWidth;
    if (left < el.scrollLeft) el.scrollLeft = left;
    else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth + 8;
  }

  /** Click to place the cursor, drag or Shift-click to select. A finger only taps: dragging it scrolls. */
  private onPointerDown(e: PointerEvent) {
    const hit = this.hit(e.target as Element);
    if (!hit) return;
    const { row, track, col } = hit;
    if (e.pointerType === 'touch') {
      this.onTap(() => store.moveCursor({ row, track, col }));
      return;
    }
    if (e.shiftKey) {
      const { cursor } = store;
      store.moveCursor({}, { r0: cursor.row, t0: cursor.track, r1: row, t1: track });
      return;
    }
    store.moveCursor({ row, track, col });
    const drag = (ev: PointerEvent) => {
      const over = this.hit(document.elementFromPoint(ev.clientX, ev.clientY));
      if (!over || (over.row === row && over.track === track && !store.selection)) return;
      store.moveCursor({}, { r0: row, t0: track, r1: over.row, t1: over.track });
    };
    window.addEventListener('pointermove', drag);
    window.addEventListener('pointerup', () => window.removeEventListener('pointermove', drag), { once: true });
  }

  /** The browser cancels the pointer once a touch turns into scrolling. */
  private onTap(run: () => void) {
    const done = new AbortController();
    const end = (tapped: boolean) => () => {
      done.abort();
      if (tapped) run();
    };
    window.addEventListener('pointerup', end(true), { signal: done.signal });
    window.addEventListener('pointercancel', end(false), { signal: done.signal });
  }

  private hit(target: Element | null) {
    const row = target?.closest<HTMLElement>('.row');
    if (!row) return null;
    const cell = target?.closest<HTMLElement>('[data-t]');
    const col = target?.closest<HTMLElement>('[data-c]');
    return {
      row: Number(row.dataset.r),
      track: cell ? Number(cell.dataset.t) : store.cursor.track,
      col: Number(col?.dataset.c ?? 0),
    };
  }
}
