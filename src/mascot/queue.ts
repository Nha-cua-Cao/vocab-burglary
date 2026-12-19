interface Entry<R> {
  request: R;
  resolve: () => void;
}

export interface QueueSnapshot<R> {
  current: R | null;
  /** Increments every time `current` changes (use as a React key). */
  serial: number;
}

/**
 * FIFO queue that shows one request at a time. Each `enqueue` returns a promise that resolves when its request
 * has been closed (or replaced). Framework-free so it can be unit tested; React subscribes through `subscribe`.
 */
export class MascotQueue<R extends { kind: string }> {
  private entry: Entry<R> | null = null;
  private waiting: Entry<R>[] = [];
  private listeners = new Set<() => void>();
  private snap: QueueSnapshot<R> = { current: null, serial: 0 };

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getSnapshot = (): QueueSnapshot<R> => this.snap;

  get pending(): number {
    return this.waiting.length;
  }

  /** Shows `request` now, or after everything queued before it. */
  enqueue(request: R): Promise<void> {
    return new Promise<void>(resolve => {
      const entry = { request, resolve };
      if (this.entry) this.waiting.push(entry);
      else this.show(entry);
    });
  }

  /**
   * Like `enqueue`, but when the request that is currently open is of kind `replaceKind` it is closed immediately
   * and the new request takes its place (explanations replace each other instead of piling up).
   */
  enqueueReplacing(request: R, replaceKind: R['kind']): Promise<void> {
    return new Promise<void>(resolve => {
      const entry = { request, resolve };
      if (this.entry && this.entry.request.kind === replaceKind) {
        const old = this.entry;
        this.show(entry);
        old.resolve();
      } else if (this.entry) this.waiting.push(entry);
      else this.show(entry);
    });
  }

  /** Closes the current request and shows the next one, if any. */
  close(): void {
    const old = this.entry;
    if (!old) return;
    const next = this.waiting.shift() ?? null;
    this.show(next);
    old.resolve();
  }

  private show(entry: Entry<R> | null): void {
    this.entry = entry;
    this.snap = { current: entry?.request ?? null, serial: this.snap.serial + 1 };
    for (const l of [...this.listeners]) l();
  }
}
