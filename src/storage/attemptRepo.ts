import { getBackend } from './db';
import type { AttemptRecord } from './types';

export const attemptRepo = {
  /** Stores a new attempt (the store assigns `id`) and returns the saved record. */
  async add(attempt: Omit<AttemptRecord, 'id'>): Promise<AttemptRecord> {
    const key = await (await getBackend()).put('attempts', attempt);
    return { ...attempt, id: key as number };
  },

  async listByCourse(courseId: string): Promise<AttemptRecord[]> {
    const rows = await (await getBackend()).getAllByIndex<AttemptRecord>('attempts', 'byCourse', courseId);
    return rows.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  },

  async listByCourseSession(courseId: string, sessionKey: string): Promise<AttemptRecord[]> {
    const rows = await (await getBackend()).getAllByIndex<AttemptRecord>('attempts', 'byCourseSession', [courseId, sessionKey]);
    return rows.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  },

  getAll: async (): Promise<AttemptRecord[]> => (await getBackend()).getAll<AttemptRecord>('attempts'),

  async deleteByCourse(courseId: string): Promise<void> {
    const backend = await getBackend();
    const rows = await backend.getAllByIndex<AttemptRecord>('attempts', 'byCourse', courseId);
    await backend.replace(
      'attempts',
      rows.map(r => r.id as number),
      [],
    );
  },
};
