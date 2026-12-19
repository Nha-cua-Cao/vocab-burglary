import { describe, expect, it } from 'vitest';
import type { ExerciseItem, ExerciseType } from '../data/types';
import type { ExerciseHistoryRecord } from '../storage/types';
import { mulberry32 } from './session-order';
import { selectExercises } from './selection';

const TYPES: ExerciseType[] = ['translate-to-learner', 'fill-vocab', 'fill-grammar', 'translate-to-target'];

/** Like the Course Builder output: one item per type per example. */
function makeFile(exampleCount: number, types: ExerciseType[] = TYPES) {
  const items: ExerciseItem[] = [];
  for (let n = 1; n <= exampleCount; n++) {
    for (const type of types) {
      items.push({
        id: `${type}-${n}`,
        type,
        exampleId: `e${n}`,
        vocabId: `v${n}`,
        grammarId: 'g1',
        prompt: 'p',
        answer: 'a',
        acceptedAnswers: [],
        hint: null,
      });
    }
  }
  return { items, typeOrder: types, itemsPerType: 5 };
}

const seen = (exerciseId: string, timesSeen: number, lastSeenAt = '2026-01-01T00:00:00Z'): ExerciseHistoryRecord => ({
  courseId: 'c',
  exerciseId,
  exampleId: exerciseId.split('-').pop() as string,
  unitId: 'u01',
  type: 'x',
  timesSeen,
  lastSeenAt,
  lastAcceptable: null,
});

describe('selectExercises', () => {
  it('picks 5 per type in typeOrder and never repeats an exampleId within an attempt', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const out = selectExercises(makeFile(30), [], mulberry32(seed));
      expect(out).toHaveLength(20);
      expect(new Set(out.map(i => i.exampleId)).size).toBe(20);
      expect(out.map(i => i.type)).toEqual(TYPES.flatMap(t => Array<ExerciseType>(5).fill(t)));
    }
  });

  it('prefers items that were never seen', () => {
    const file = makeFile(30);
    // examples e1..e10 were seen in every type; e11..e30 (20 examples) are unseen
    const history = file.items.filter(i => Number(i.exampleId.slice(1)) <= 10).map(i => seen(i.id, 1));
    for (let seed = 1; seed <= 10; seed++) {
      const out = selectExercises(file, history, mulberry32(seed));
      expect(out.every(i => Number(i.exampleId.slice(1)) > 10)).toBe(true);
      expect(new Set(out.map(i => i.exampleId)).size).toBe(20);
    }
  });

  it('orders by timesSeen, then by oldest lastSeenAt', () => {
    const file = makeFile(6, ['fill-vocab']);
    const history = [
      seen('fill-vocab-1', 3),
      seen('fill-vocab-2', 1, '2026-02-01T00:00:00Z'),
      seen('fill-vocab-3', 1, '2026-01-01T00:00:00Z'),
      seen('fill-vocab-4', 2),
      // 5 and 6 never seen
    ];
    const out = selectExercises(file, history, mulberry32(1), 4).map(i => i.id);
    expect(out.slice(0, 2).sort()).toEqual(['fill-vocab-5', 'fill-vocab-6']);
    expect(out.slice(2)).toEqual(['fill-vocab-3', 'fill-vocab-2']);
  });

  it('breaks ties with the supplied rng and is deterministic for a given rng', () => {
    const file = makeFile(3, ['fill-vocab']);
    const rngValues = [0.9, 0.1, 0.5];
    let i = 0;
    const out = selectExercises(file, [], () => rngValues[i++ % 3] as number, 1);
    expect(out.map(x => x.id)).toEqual(['fill-vocab-2']);
    expect(selectExercises(file, [], mulberry32(9), 2).map(x => x.id)).toEqual(
      selectExercises(file, [], mulberry32(9), 2).map(x => x.id),
    );
  });

  it('still fills every slot when the pool is too small to avoid repeats', () => {
    const out = selectExercises(makeFile(6), [], mulberry32(1));
    expect(out).toHaveLength(20);
    // within a single type there are never duplicates
    for (const t of TYPES) {
      const ofType = out.filter(i => i.type === t);
      expect(new Set(ofType.map(i => i.exampleId)).size).toBe(ofType.length);
    }
  });
});
