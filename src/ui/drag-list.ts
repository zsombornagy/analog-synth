// Moving the items of a list by dragging them with the mouse.

/** How far the mouse moves, in pixels, before a click becomes a drag. */
const DRAG_START = 5;

/** Letting go of what was dragged is also a click on the item under it, which would open that. */
function ignoreClick() {
  const ignore = (click: Event) => click.stopPropagation();
  window.addEventListener('click', ignore, { capture: true, once: true });
  setTimeout(() => window.removeEventListener('click', ignore, { capture: true }));
}

/** The same for a button that is still down. If it comes up outside the window, the next press is a new click. */
function ignoreNextClick() {
  const over = new AbortController();
  window.addEventListener('pointerup', () => {
    over.abort();
    ignoreClick();
  }, { signal: over.signal });
  window.addEventListener('pointerdown', () => over.abort(), { signal: over.signal, capture: true });
}

interface Options {
  /** What is in the list, as text. If that changes under the pointer, nothing is moved. */
  contents(): string;
  move(from: number, to: number): void;
}

export class DragList {
  private items: HTMLElement[] = [];
  /** The item being dragged, and before which one it would go. */
  private drag: { from: number; gap: number } | null = null;

  constructor(private readonly list: HTMLElement, private readonly options: Options) {}

  /** The items as they were just drawn. Something may be dragged meanwhile. */
  setItems(items: HTMLElement[]) {
    this.items = items;
    this.mark();
  }

  /** For a press on an item. The mouse picks it up when it moves with the button down. A finger scrolls the list instead. */
  pickUp(e: PointerEvent, from: number) {
    if (e.button !== 0 || e.ctrlKey || e.pointerType === 'touch') return;
    const done = new AbortController();
    const { signal } = done;
    const contents = this.options.contents();
    const isStale = () => contents !== this.options.contents();
    const move = ({ clientX, clientY, buttons }: PointerEvent) => {
      // The button came up where nobody noticed, or the list has changed under the pointer.
      if (!(buttons & 1) || isStale()) return drop(false)();
      if (!this.drag && Math.hypot(clientX - e.clientX, clientY - e.clientY) < DRAG_START) return;
      // Between which two items the pointer is.
      const below = this.items.findIndex((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return this.isRow ? clientX < left + width / 2 : clientY < top + height / 2;
      });
      this.drag = { from, gap: below < 0 ? this.items.length : below };
      this.mark();
      this.items[Math.min(this.drag.gap, this.items.length - 1)].scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };
    const drop = (keep: boolean, released = true) => () => {
      done.abort();
      const { drag } = this;
      this.drag = null;
      this.mark();
      if (!drag) return;
      if (released) ignoreClick();
      else ignoreNextClick();
      const to = drag.gap > from ? drag.gap - 1 : drag.gap;
      if (keep && to !== from && !isStale()) this.options.move(from, to);
    };
    window.addEventListener('pointermove', move, { signal });
    window.addEventListener('pointerup', drop(true), { signal });
    window.addEventListener('pointercancel', drop(false), { signal });
    window.addEventListener('blur', drop(false, false), { signal });
    window.addEventListener('keydown', (key) => {
      if (key.key !== 'Escape' || !this.drag) return;
      // It ends the drag, and does not close the window that the list is in.
      key.preventDefault();
      key.stopPropagation();
      drop(false, false)();
    }, { signal, capture: true });
  }

  /** In a narrow window, the items may be next to each other. */
  private get isRow() {
    return this.items.length > 1 && this.items[0].offsetTop === this.items[1].offsetTop;
  }

  /** Shows which item is picked up, and a line where it would go. */
  private mark() {
    const { drag, items } = this;
    this.list.classList.toggle('dragging', drag !== null);
    this.list.classList.toggle('is-row', drag !== null && this.isRow);
    items.forEach((el, pos) => {
      el.classList.toggle('picked', pos === drag?.from);
      el.classList.toggle('drop-before', pos === drag?.gap);
      el.classList.toggle('drop-after', drag?.gap === items.length && pos === items.length - 1);
    });
  }
}
