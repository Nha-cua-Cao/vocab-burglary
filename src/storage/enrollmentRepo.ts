import { getBackend } from './db';
import { requestPersistOnce } from './persist';
import type { Enrollment } from './types';

export const enrollmentRepo = {
  get: async (courseId: string): Promise<Enrollment | undefined> => (await getBackend()).get<Enrollment>('enrollments', courseId),

  getAll: async (): Promise<Enrollment[]> => (await getBackend()).getAll<Enrollment>('enrollments'),

  /** Inserts or replaces an enrollment (no side effects). */
  async put(enrollment: Enrollment): Promise<void> {
    await (await getBackend()).put('enrollments', enrollment);
  },

  /** Stores a brand-new enrollment and, the first time ever, asks the browser for persistent storage. */
  async create(enrollment: Enrollment): Promise<void> {
    await this.put(enrollment);
    void requestPersistOnce();
  },

  async delete(courseId: string): Promise<void> {
    await (await getBackend()).delete('enrollments', courseId);
  },
};
