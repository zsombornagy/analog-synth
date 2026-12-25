/** Arrows for buttons. The mark after each one asks for the plain character: phones would draw an emoji. */
export const ARROW_LEFT = '◀\uFE0E';
export const ARROW_RIGHT = '▶\uFE0E';
export const ARROW_UP = '▲\uFE0E';
export const ARROW_DOWN = '▼\uFE0E';

type Child = Node | string | number | null | undefined | false;

interface Props {
  class?: string;
  title?: string;
  dataset?: Record<string, string>;
  attrs?: Record<string, string>;
  /** CSS custom properties, such as { '--model': '#e0462f' }. */
  vars?: Record<`--${string}`, string>;
  on?: { [K in keyof HTMLElementEventMap]?: (e: HTMLElementEventMap[K]) => void };
  [property: string]: unknown;
}

/** Small element builder: h('div', { class: 'x', on: { click } }, 'text', child). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const { class: className, dataset, attrs, vars, on, ...rest } = props ?? {};
  if (className) el.className = className;
  Object.assign(el.dataset, dataset);
  for (const [name, value] of Object.entries(attrs ?? {})) el.setAttribute(name, value);
  for (const [name, value] of Object.entries(vars ?? {})) el.style.setProperty(name, value);
  for (const [event, fn] of Object.entries(on ?? {})) el.addEventListener(event, fn as EventListener);
  Object.assign(el, rest);
  el.append(...children.filter((c) => c !== null && c !== undefined && c !== false).map((c) => (c instanceof Node ? c : String(c))));
  return el;
}

/** The same for SVG, where everything is an attribute. */
export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, ...children: SVGElement[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, String(value));
  el.append(...children);
  return el;
}

export function button(label: string, title: string, onClick: (e: MouseEvent) => void, className = 'btn') {
  return h('button', { class: className, type: 'button', title, attrs: { 'aria-label': title }, on: { click: onClick } }, label);
}

/** A single-line text box that reports its trimmed value when you leave it or press Enter. */
export function textField(value: string, onCommit: (text: string) => void, props: Props = {}): HTMLInputElement {
  const el: HTMLInputElement = h('input', {
    value,
    maxLength: 24,
    spellcheck: false,
    ...props,
    on: {
      change: () => onCommit(el.value.trim()),
      keydown: (e) => e.key === 'Enter' && el.blur(),
    },
  });
  return el;
}

/** A whole-number box, kept between min and max. */
export function numberField(value: number, min: number, max: number, onCommit: (n: number) => void, props: Props = {}): HTMLInputElement {
  let current = value;
  const el: HTMLInputElement = h('input', {
    type: 'number',
    min: String(min),
    max: String(max),
    value: String(value),
    ...props,
    on: {
      focus: () => (current = Number(el.value)),
      change: () => {
        const n = Math.round(Number(el.value));
        if (el.value !== '' && Number.isFinite(n)) current = Math.max(min, Math.min(max, n));
        el.value = String(current);
        onCommit(current);
      },
    },
  });
  return el;
}

/** Scrolls a sideways list just far enough to show an item whole, as when it is a strip on a phone. */
export function keepInView(list: HTMLElement, item: Element | undefined) {
  if (!item || list.scrollWidth <= list.clientWidth) return;
  const from = list.getBoundingClientRect();
  const { left, right } = item.getBoundingClientRect();
  if (left < from.left) list.scrollLeft += left - from.left;
  else if (right > from.right) list.scrollLeft += right - from.right;
}
