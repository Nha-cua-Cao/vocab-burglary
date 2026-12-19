import { STORE_NAMES } from './backend';
import { getBackend } from './db';
import { attemptRepo } from './attemptRepo';
import { draftRepo } from './draftRepo';
import { enrollmentRepo } from './enrollmentRepo';
import { exerciseHistoryRepo } from './exerciseHistoryRepo';
import { sessionRecordRepo } from './sessionRecordRepo';

/** Removes the enrollment, session records, attempts, drafts and exercise history of one course. */
export async function resetCourse(courseId: string): Promise<void> {
  await draftRepo.deleteByCourse(courseId); // also cancels waiting debounced writes
  await Promise.all([
    sessionRecordRepo.deleteByCourse(courseId),
    attemptRepo.deleteByCourse(courseId),
    exerciseHistoryRepo.deleteByCourse(courseId),
  ]);
  await enrollmentRepo.delete(courseId);
}

/** Clears every store. The Gemini API key is preserved unless `keepApiKey` is false. */
export async function resetAll({ keepApiKey = true }: { keepApiKey?: boolean } = {}): Promise<void> {
  draftRepo.discardPending();
  const backend = await getBackend();
  for (const store of STORE_NAMES) {
    if (store === 'secrets' && keepApiKey) continue;
    await backend.clear(store);
  }
}
