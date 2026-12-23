type Handler<T> = (value: T) => void;

/** A small typed event hub. Topics with no value are emitted without one. */
export class Emitter<T extends object> {
  private handlers: { [K in keyof T]?: Handler<T[K]>[] } = {};

  /** Returns a function that stops listening. */
  on<K extends keyof T>(topic: K, fn: Handler<T[K]>): () => void {
    (this.handlers[topic] ??= []).push(fn);
    return () => {
      this.handlers[topic] = this.handlers[topic]?.filter((other) => other !== fn);
    };
  }

  emit<K extends keyof T>(topic: K, ...value: T[K] extends void ? [] : [T[K]]) {
    for (const fn of this.handlers[topic] ?? []) fn(value[0] as T[K]);
  }
}
