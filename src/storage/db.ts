import { createMemoryBackend, openIndexedDbBackend, type Backend } from './backend';

export type StorageKind = Backend['kind'];

let backendPromise: Promise<Backend> | null = null;
let kind: StorageKind | null = null;
const fallbackListeners = new Set<() => void>();

async function open(): Promise<Backend> {
  if (typeof indexedDB !== 'undefined') {
    try {
      const backend = await openIndexedDbBackend();
      kind = backend.kind;
      return backend;
    } catch (e) {
      console.warn('IndexedDB unavailable, progress will not be saved.', e);
    }
  }
  const backend = createMemoryBackend();
  kind = backend.kind;
  for (const cb of fallbackListeners) cb();
  return backend;
}

/** The shared backend: IndexedDB, or an in-memory copy when IndexedDB cannot be used (e.g. some private modes). */
export function getBackend(): Promise<Backend> {
  backendPromise ??= open();
  return backendPromise;
}

/** Opens storage now and reports which backend is in use. */
export async function initStorage(): Promise<StorageKind> {
  return (await getBackend()).kind;
}

export function currentStorageKind(): StorageKind | null {
  return kind;
}

/** Subscribes to the moment storage falls back to memory. Returns an unsubscribe function. */
export function onStorageFallback(cb: () => void): () => void {
  fallbackListeners.add(cb);
  return () => fallbackListeners.delete(cb);
}

/** Replaces (or, with null, resets) the shared backend. Used by tests. */
export async function setBackendForTests(backend: Backend | null): Promise<void> {
  if (backendPromise) (await backendPromise).close();
  backendPromise = backend ? Promise.resolve(backend) : null;
  kind = backend?.kind ?? null;
}
