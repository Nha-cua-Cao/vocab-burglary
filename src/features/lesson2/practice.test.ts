import { describe, expect, it } from 'vitest';
import type { ExerciseItem, ExerciseType } from '../../data/types';
import { selectExercises } from '../../engine/selection';
import type { ExerciseHistoryRecord } from '../../storage/types';
import { aiAcceptable, compareOnly, countAnswered, groupByType, parseDraft } from './practice';

const TYPES: ExerciseType[] = ['translate-to-learner', 'fill-vocab', 'fill-grammar', 'translate-to-target'];

const item = (id: string, type: ExerciseType, answer = 'ok', acceptedAnswers: string[] = []): ExerciseItem => ({
  id,
  type,
  exampleId: `ex-${id}`,
  vocabId: 'v',
  grammarId: 'g',
  prompt: `prompt ${id}`,
  answer,
  acceptedAnswers,
  hint: null,
});

describe('parseDraft', () => {
  const items = [item('a', 'fill-vocab'), item('b', 'fill-grammar')];
  const byId = new Map(items.map(i => [i.id, i]));
  const state = { exerciseIds: ['a', 'b'], answers: { a: 'x', zzz: 'dropped' }, attemptNo: 2, startedAt: '2026-01-01T00:00:00Z' };

  it('restores ids and answers and drops answers of unknown items', () => {
    const d = parseDraft(state, byId);
    expect(d?.exerciseIds).toEqual(['a', 'b']);
    expect(d?.answers).toEqual({ a: 'x' });
    expect(d?.attemptNo).toBe(2);
    expect(d?.result).toBeNull();
  });

  it('rejects drafts that reference unknown items or are malformed', () => {
    expect(parseDraft(undefined, byId)).toBeNull();
    expect(parseDraft({ ...state, exerciseIds: ['a', 'gone'] }, byId)).toBeNull();
    expect(parseDraft({ ...state, attemptNo: 0 }, byId)).toBeNull();
    expect(parseDraft({ ...state, exerciseIds: [] }, byId)).toBeNull();
  });

  it('keeps a valid stored result and ignores a broken one', () => {
    const result = { method: 'model-only', evaluation: null, overallFeedback: null, cards: [], attemptsLeft: 1 };
    expect(parseDraft({ ...state, result }, byId)?.result?.attemptsLeft).toBe(1);
    expect(parseDraft({ ...state, result: { method: 'x' } }, byId)?.result).toBeNull();
  });
});

describe('counting and grouping', () => {
  it('counts only non-blank answers', () => {
    const items = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    expect(countAnswered(items, { a: 'x', b: '   ' })).toBe(1);
  });

  it('groups by typeOrder and drops empty sections', () => {
    const items = [item('1', 'fill-grammar'), item('2', 'translate-to-learner'), item('3', 'fill-grammar')];
    const groups = groupByType(items, TYPES);
    expect(groups.map(g => g.type)).toEqual(['translate-to-learner', 'fill-grammar']);
    expect(groups[1]?.items.map(i => i.id)).toEqual(['1', '3']);
  });
});

describe('compareOnly', () => {
  it('auto-checks fill items (accepted answers, punctuation, case) and leaves translations without verdict', () => {
    const items = [
      item('v', 'fill-vocab', 'wind down', ['unwind']),
      item('g', 'fill-grammar', 'had been'),
      item('e', 'fill-vocab', 'blank'),
      item('t', 'translate-to-learner'),
    ];
    const { cards, acceptable } = compareOnly(items, { v: ' Unwind! ', g: 'has been', t: 'anything' });
    expect(acceptable).toEqual({ v: true, g: false, e: false, t: null });
    expect(cards[0]).toMatchObject({ acceptable: true, auto: true });
    expect(cards[1]).toMatchObject({ acceptable: false, auto: true });
    expect(cards[3]?.acceptable).toBeUndefined();
    expect(cards[3]?.learnerAnswer).toBe('anything');
  });
});

describe('aiAcceptable', () => {
  it('treats items missing from the AI answer as not acceptable', () => {
    const items = [item('a', 'fill-vocab'), item('b', 'fill-vocab')];
    expect(aiAcceptable(items, { items: [{ id: 'a', acceptable: true }] })).toEqual({ a: true, b: false });
  });
});

describe('no repeats across three attempts', () => {
  it('draws 60 distinct items when the pool has 45 per type', () => {
    const items: ExerciseItem[] = [];
    for (const type of TYPES) for (let i = 0; i < 45; i++) items.push({ ...item(`${type}-${i}`, type), exampleId: `e${i}` });
    const file = { items, typeOrder: TYPES, itemsPerType: 5 };
    const history: ExerciseHistoryRecord[] = [];
    const seen = new Set<string>();
    for (let attempt = 0; attempt < 3; attempt++) {
      const picked = selectExercises(file, history);
      expect(picked).toHaveLength(20);
      for (const p of picked) {
        expect(seen.has(p.id)).toBe(false);
        seen.add(p.id);
        history.push({
          courseId: 'c',
          exerciseId: p.id,
          exampleId: p.exampleId,
          unitId: 'u',
          type: p.type,
          timesSeen: 1,
          lastSeenAt: `2026-01-0${attempt + 1}`,
          lastAcceptable: null,
        });
      }
    }
    expect(seen.size).toBe(60);
  });
});
