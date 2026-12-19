import { getBackend } from './db';
import type { ExerciseHistoryRecord } from './types';

export const exerciseHistoryRepo = {
  get: async (courseId: string, exerciseId: string): Promise<ExerciseHistoryRecord | undefined> =>
    (await getBackend()).get<ExerciseHistoryRecord>('exerciseHistory', [courseId, exerciseId]),

  async put(record: ExerciseHistoryRecord): Promise<void> {
    await (await getBackend()).put('exerciseHistory', record);
  },

  listByCourse: async (courseId: string): Promise<ExerciseHistoryRecord[]> =>
    (await getBackend()).getAllByIndex<ExerciseHistoryRecord>('exerciseHistory', 'byCourse', courseId),

  getAll: async (): Promise<ExerciseHistoryRecord[]> => (await getBackend()).getAll<ExerciseHistoryRecord>('exerciseHistory'),

  async deleteByCourse(courseId: string): Promise<void> {
    const backend = await getBackend();
    const rows = await backend.getAllByIndex<ExerciseHistoryRecord>('exerciseHistory', 'byCourse', courseId);
    await backend.replace(
      'exerciseHistory',
      rows.map(r => [r.courseId, r.exerciseId]),
      [],
    );
  },
};
