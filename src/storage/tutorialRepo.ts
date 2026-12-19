import { getBackend } from './db';
import type { TutorialRecord } from './types';

export const tutorialRepo = {
  get: async (id: string): Promise<TutorialRecord | undefined> => (await getBackend()).get<TutorialRecord>('tutorials', id),

  async mark(id: string, status: TutorialRecord['status']): Promise<TutorialRecord> {
    const rec: TutorialRecord = { id, status, at: new Date().toISOString() };
    await (await getBackend()).put('tutorials', rec);
    return rec;
  },

  getAll: async (): Promise<TutorialRecord[]> => (await getBackend()).getAll<TutorialRecord>('tutorials'),

  /** Forgets every completed/skipped tutorial so they all show again. */
  async clear(): Promise<void> {
    await (await getBackend()).clear('tutorials');
  },
};
