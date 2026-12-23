type Child = Node | string | number | null | undefined | false;

interface Props {
  class?: string;
  title?: string;
  style?: string;
  dataset?: Record<string, string>;
  attrs?: Record<string, string>;
  on?: { [K in keyof HTMLElementEventMap]?: (e: HTMLElementEventMap[K]) => void };
  [key: string]: unknown;
}

/** Small element builder: h('div', { class: 'x', on: { click } }, 'text', child). */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props | null = null, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null) continue;
      if (k === 'class') el.className = v as string;
      else if (k === 'style') el.setAttribute('style', v as string);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (k === 'attrs') for (const [a, av] of Object.entries(v as Record<string, string>)) el.setAttribute(a, av);
      else if (k === 'on') for (const [ev, fn] of Object.entries(v as Record<string, EventListener>)) el.addEventListener(ev, fn);
      else (el as unknown as Record<string, unknown>)[k] = v;
    }
  }
  for (const c of children) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : String(c));
  return el;
}

export function clear(el: Element) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

/** Simple topic-based event hub. */
export class Emitter<T extends Record<string, unknown>> {
  private handlers: { [K in keyof T]?: ((v: T[K]) => void)[] } = {};
  on<K extends keyof T>(topic: K, fn: (v: T[K]) => void) {
    (this.handlers[topic] ??= []).push(fn);
  }
  emit<K extends keyof T>(topic: K, value: T[K]) {
    for (const fn of this.handlers[topic] ?? []) fn(value);
  }
}
