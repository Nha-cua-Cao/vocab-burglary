import { openDB, type IDBPDatabase, type IDBPTransaction } from 'idb';

export const DB_NAME = 'vocab-burglary';
export const DB_VERSION = 1;

export type StoreName =
  | 'settings'
  | 'secrets'
  | 'tutorials'
  | 'enrollments'
  | 'sessionRecords'
  | 'attempts'
  | 'drafts'
  | 'exerciseHistory';

type KeyPath = string | string[];

export interface StoreDef {
  keyPath: KeyPath;
  autoIncrement?: boolean;
  indexes: Record<string, KeyPath>;
}

/** Stores, key paths and indexes exactly as specified in 03-indexeddb.md. */
export const STORE_DEFS: Record<StoreName, StoreDef> = {
  settings: { keyPath: 'key', indexes: {} },
  secrets: { keyPath: 'key', indexes: {} },
  tutorials: { keyPath: 'id', indexes: {} },
  enrollments: { keyPath: 'courseId', indexes: {} },
  sessionRecords: { keyPath: ['courseId', 'sessionIndex'], indexes: { byCourse: 'courseId' } },
  attempts: {
    keyPath: 'id',
    autoIncrement: true,
    indexes: { byCourseSession: ['courseId', 'sessionKey'], byCourse: 'courseId' },
  },
  drafts: { keyPath: ['courseId', 'sessionKey', 'mode'], indexes: {} },
  exerciseHistory: { keyPath: ['courseId', 'exerciseId'], indexes: { byCourse: 'courseId' } },
};

export const STORE_NAMES = Object.keys(STORE_DEFS) as StoreName[];

/** Minimal storage interface implemented by IndexedDB and by the in-memory fallback. */
export interface Backend {
  readonly kind: 'indexeddb' | 'memory';
  get<T>(store: StoreName, key: IDBValidKey): Promise<T | undefined>;
  getAll<T>(store: StoreName): Promise<T[]>;
  getAllByIndex<T>(store: StoreName, index: string, key: IDBValidKey): Promise<T[]>;
  /** Inserts or replaces a record and returns its key. */
  put(store: StoreName, value: unknown): Promise<IDBValidKey>;
  delete(store: StoreName, key: IDBValidKey): Promise<void>;
  clear(store: StoreName): Promise<void>;
  /** Deletes `deleteKeys` then writes `puts` in ONE transaction. */
  replace(store: StoreName, deleteKeys: IDBValidKey[], puts: unknown[]): Promise<void>;
  close(): void;
}

/** Extracts the key (or index key) of a value for a key path. */
export function extractKey(value: unknown, keyPath: KeyPath): IDBValidKey | undefined {
  const read = (path: string): IDBValidKey | undefined => {
    const v = (value as Record<string, unknown> | null | undefined)?.[path];
    return typeof v === 'string' || typeof v === 'number' ? v : undefined;
  };
  if (typeof keyPath === 'string') return read(keyPath);
  const parts = keyPath.map(read);
  return parts.every(p => p !== undefined) ? (parts as IDBValidKey[]) : undefined;
}

/* ------------------------------ IndexedDB ------------------------------ */

type Upgrade = (db: IDBPDatabase, tx: IDBPTransaction<unknown, string[], 'versionchange'>) => void;

function migrateToV1(db: IDBPDatabase): void {
  for (const name of STORE_NAMES) {
    const def = STORE_DEFS[name];
    const store = db.createObjectStore(name, { keyPath: def.keyPath, autoIncrement: def.autoIncrement });
    for (const [index, path] of Object.entries(def.indexes)) store.createIndex(index, path);
  }
}

/**
 * Migrations, index i upgrades the database from version i to i + 1.
 * To add version 2: bump DB_VERSION and push `(db, tx) => { … }` here; never edit earlier steps.
 */
const MIGRATIONS: Upgrade[] = [migrateToV1];

export async function openIndexedDbBackend(): Promise<Backend> {
  const db = await openDB(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion, _newVersion, transaction) {
      for (let v = oldVersion; v < MIGRATIONS.length; v++) (MIGRATIONS[v] as Upgrade)(database, transaction);
    },
  });
  return {
    kind: 'indexeddb',
    get: (store, key) => db.get(store, key),
    getAll: store => db.getAll(store),
    getAllByIndex: (store, index, key) => db.getAllFromIndex(store, index, key),
    put: (store, value) => db.put(store, value),
    delete: (store, key) => db.delete(store, key),
    clear: store => db.clear(store),
    async replace(store, deleteKeys, puts) {
      const tx = db.transaction(store, 'readwrite');
      const os = tx.objectStore(store);
      await Promise.all([...deleteKeys.map(k => os.delete(k)), ...puts.map(v => os.put(v)), tx.done]);
    },
    close: () => db.close(),
  };
}

/* ------------------------------- memory -------------------------------- */

/** In-memory implementation with the same semantics; used when IndexedDB is unavailable. */
export function createMemoryBackend(): Backend {
  const stores = new Map<StoreName, Map<string, unknown>>(STORE_NAMES.map(n => [n, new Map<string, unknown>()]));
  const counters = new Map<StoreName, number>();
  const table = (store: StoreName) => stores.get(store) as Map<string, unknown>;
  const encode = (key: IDBValidKey) => JSON.stringify(key);
  const clone = <T>(v: T): T => structuredClone(v);

  const write = (store: StoreName, value: unknown): IDBValidKey => {
    const def = STORE_DEFS[store];
    const record = clone(value) as Record<string, unknown>;
    if (def.autoIncrement && typeof def.keyPath === 'string') {
      const given = record[def.keyPath];
      if (typeof given === 'number') counters.set(store, Math.max(counters.get(store) ?? 0, given));
      else {
        const next = (counters.get(store) ?? 0) + 1;
        counters.set(store, next);
        record[def.keyPath] = next;
      }
    }
    const key = extractKey(record, def.keyPath);
    if (key === undefined) throw new DOMException(`Missing key for store ${store}`, 'DataError');
    table(store).set(encode(key), record);
    return key;
  };

  return {
    kind: 'memory',
    get: async (store, key) => {
      const v = table(store).get(encode(key));
      return v === undefined ? undefined : (clone(v) as never);
    },
    getAll: async store => [...table(store).values()].map(v => clone(v) as never),
    getAllByIndex: async (store, index, key) => {
      const path = STORE_DEFS[store].indexes[index];
      if (!path) throw new Error(`Unknown index ${store}.${index}`);
      const wanted = encode(key);
      return [...table(store).values()]
        .filter(v => {
          const k = extractKey(v, path);
          return k !== undefined && encode(k) === wanted;
        })
        .map(v => clone(v) as never);
    },
    put: async (store, value) => write(store, value),
    delete: async (store, key) => {
      table(store).delete(encode(key));
    },
    clear: async store => {
      table(store).clear();
    },
    replace: async (store, deleteKeys, puts) => {
      for (const k of deleteKeys) table(store).delete(encode(k));
      for (const v of puts) write(store, v);
    },
    close: () => undefined,
  };
}
