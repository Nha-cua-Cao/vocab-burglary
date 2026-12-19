import { getBackend } from './db';
import type { AttemptMode, DraftRecord } from './types';

export const DRAFT_DEBOUNCE_MS = 400;

interface Pending {
  timer: ReturnType<typeof setTimeout>;
  record: DraftRecord;
}

const pending = new Map<string, Pending>();
const idOf = (courseId: string, sessionKey: string, mode: AttemptMode) => JSON.stringify([courseId, sessionKey, mode]);

async function write(record: DraftRecord): Promise<void> {
  try {
    await (await getBackend()).put('drafts', record);
  } catch (e) {
    console.error('Could not save draft', e);
  }
}

export const draftRepo = {
  /** Returns the latest draft, including one that is still waiting for its debounced write. */
  async get(courseId: string, sessionKey: string, mode: AttemptMode): Promise<DraftRecord | undefined> {
    const waiting = pending.get(idOf(courseId, sessionKey, mode));
    if (waiting) return structuredClone(waiting.record);
    return (await getBackend()).get<DraftRecord>('drafts', [courseId, sessionKey, mode]);
  },

  /** Debounced (400 ms) save: rapid calls for the same draft collapse into a single write. */
  put(courseId: string, sessionKey: string, mode: AttemptMode, state: Record<string, unknown>): void {
    const id = idOf(courseId, sessionKey, mode);
    const old = pending.get(id);
    if (old) clearTimeout(old.timer);
    const record: DraftRecord = { courseId, sessionKey, mode, state, updatedAt: new Date().toISOString() };
    const timer = setTimeout(() => {
      pending.delete(id);
      void write(record);
    }, DRAFT_DEBOUNCE_MS);
    pending.set(id, { timer, record });
  },

  /** Writes every waiting draft immediately (call before leaving a lesson or unloading the page). */
  async flush(): Promise<void> {
    const waiting = [...pending.values()];
    pending.clear();
    for (const w of waiting) clearTimeout(w.timer);
    await Promise.all(waiting.map(w => write(w.record)));
  },

  /** Deletes a draft; a write still waiting for its debounce is cancelled so it cannot resurrect it. */
  async delete(courseId: string, sessionKey: string, mode: AttemptMode): Promise<void> {
    const id = idOf(courseId, sessionKey, mode);
    const old = pending.get(id);
    if (old) clearTimeout(old.timer);
    pending.delete(id);
    await (await getBackend()).delete('drafts', [courseId, sessionKey, mode]);
  },

  /** Deletes all drafts of a course (including waiting writes). */
  async deleteByCourse(courseId: string): Promise<void> {
    for (const [id, w] of [...pending]) {
      if (w.record.courseId === courseId) {
        clearTimeout(w.timer);
        pending.delete(id);
      }
    }
    const backend = await getBackend();
    const rows = (await backend.getAll<DraftRecord>('drafts')).filter(d => d.courseId === courseId);
    await backend.replace(
      'drafts',
      rows.map(d => [d.courseId, d.sessionKey, d.mode]),
      [],
    );
  },

  /** Drops every waiting write without saving (used by reset). */
  discardPending(): void {
    for (const w of pending.values()) clearTimeout(w.timer);
    pending.clear();
  },
};
