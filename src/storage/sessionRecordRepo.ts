import { getBackend } from './db';
import type { SessionRecord } from './types';

export const sessionRecordRepo = {
  get: async (courseId: string, sessionIndex: number): Promise<SessionRecord | undefined> =>
    (await getBackend()).get<SessionRecord>('sessionRecords', [courseId, sessionIndex]),

  async put(record: SessionRecord): Promise<void> {
    await (await getBackend()).put('sessionRecords', record);
  },

  async listByCourse(courseId: string): Promise<SessionRecord[]> {
    const rows = await (await getBackend()).getAllByIndex<SessionRecord>('sessionRecords', 'byCourse', courseId);
    return rows.sort((a, b) => a.sessionIndex - b.sessionIndex);
  },

  async deleteByCourse(courseId: string): Promise<void> {
    const backend = await getBackend();
    const rows = await backend.getAllByIndex<SessionRecord>('sessionRecords', 'byCourse', courseId);
    await backend.replace(
      'sessionRecords',
      rows.map(r => [r.courseId, r.sessionIndex]),
      [],
    );
  },
};
