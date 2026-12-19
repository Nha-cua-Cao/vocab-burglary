import type { ExerciseFile, ExerciseItem } from '../data/types';
import type { ExerciseHistoryRecord } from '../storage/types';

/**
 * Lesson-2 item selection (see 03-indexeddb.md, "Lesson-2 item selection").
 * For every type in `typeOrder` pick `itemsPerType` items:
 *  1. never reuse an `exampleId` already used by another type in this attempt;
 *  2. least seen first (`timesSeen`, then `lastSeenAt`; never-seen items first), random tie-breaks;
 *  3. take the first N.
 * If the pool is too small to satisfy rule 1, the remaining slots are filled from the unused items of the
 * type regardless of rule 1 (the content validator makes this practically unreachable).
 */
export function selectExercises(
  file: Pick<ExerciseFile, 'items' | 'typeOrder' | 'itemsPerType'>,
  history: ReadonlyArray<ExerciseHistoryRecord>,
  rng: () => number = Math.random,
  perType: number = file.itemsPerType,
): ExerciseItem[] {
  const seen = new Map(history.map(h => [h.exerciseId, h]));
  const usedExamples = new Set<string>();
  const chosen: ExerciseItem[] = [];

  for (const type of file.typeOrder) {
    const ranked = file.items
      .filter(i => i.type === type)
      .map(item => {
        const h = seen.get(item.id);
        return { item, times: h?.timesSeen ?? 0, last: h?.lastSeenAt ?? '', tie: rng() };
      })
      .sort((a, b) => a.times - b.times || (a.last < b.last ? -1 : a.last > b.last ? 1 : 0) || a.tie - b.tie)
      .map(r => r.item);

    const picked: ExerciseItem[] = [];
    for (const item of ranked) {
      if (picked.length === perType) break;
      if (usedExamples.has(item.exampleId) || picked.some(p => p.exampleId === item.exampleId)) continue;
      picked.push(item);
    }
    for (const item of ranked) {
      if (picked.length === perType) break;
      if (!picked.includes(item)) picked.push(item);
    }
    for (const p of picked) usedExamples.add(p.exampleId);
    chosen.push(...picked);
  }
  return chosen;
}
