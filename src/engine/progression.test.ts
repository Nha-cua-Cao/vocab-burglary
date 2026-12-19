import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppConfig, Course } from '../data/types';
import { createMemoryBackend } from '../storage/backend';
import { setBackendForTests } from '../storage/db';
import { draftRepo } from '../storage/draftRepo';
import { attemptRepo } from '../storage/attemptRepo';
import { enrollmentRepo } from '../storage/enrollmentRepo';
import { exerciseHistoryRepo } from '../storage/exerciseHistoryRepo';
import { sessionRecordRepo } from '../storage/sessionRecordRepo';
import {
  canOpen,
  completeSession,
  enroll,
  ensureSessionRecord,
  getCurrentSession,
  getEnrollment,
  getLearnedUnitIds,
  openReview,
  ProgressionError,
  recordExerciseResults,
  redirectFor,
  setProgressionDeps,
  skipUnavailable,
  startAttempt,
  submitAttempt,
  type SessionInfo,
} from './progression';
import { DEFAULT_SCHEDULE, generateSessionOrder, validateSessionOrder, parseSessionKey } from './session-order';

const ID = 'c1';
const pad = (n: number) => `u${String(n).padStart(2, '0')}`;

function makeCourse(planned: number[] = [], presets: string[][] = []): Course {
  return {
    id: ID,
    version: '1.2.3',
    schedule: { lessonsPerUnit: 4, ...DEFAULT_SCHEDULE },
    sessionOrderPresets: presets,
    units: Array.from({ length: 15 }, (_, i) => ({
      id: pad(i + 1),
      number: i + 1,
      title: `Unit ${i + 1}`,
      titleTranslation: null,
      status: planned.includes(i + 1) ? 'planned' : 'ready',
      path: planned.includes(i + 1) ? null : `units/${pad(i + 1)}/unit.json`,
    })),
  } as unknown as Course;
}

const config = { learning: { maxAttemptsPerSession: 3, sessionOrderTimeBudgetMs: 1500 } } as unknown as AppConfig;
const keysOf = (seed: number) => (generateSessionOrder(15, { seed })?.order ?? []).map(e => e.key);

let course: Course;
let generate: ReturnType<typeof vi.fn>;

function useDeps(overrides: { course?: Course; generated?: ReturnType<typeof generateSessionOrder>; rng?: () => number } = {}) {
  course = overrides.course ?? makeCourse();
  let tick = 0;
  generate = vi.fn(async () => (overrides.generated === undefined ? generateSessionOrder(15, { seed: 5 }) : overrides.generated));
  setProgressionDeps({
    loadCourse: async () => course,
    loadAppConfig: async () => config,
    generateOrder: generate,
    now: () => new Date(Date.UTC(2026, 11, 18, 9, 0, tick++)),
    rng: overrides.rng ?? (() => 0),
  });
}

beforeEach(async () => {
  await setBackendForTests(createMemoryBackend());
  useDeps();
});
afterEach(async () => {
  draftRepo.discardPending();
  setProgressionDeps();
  await setBackendForTests(null);
});

const submit = (s: SessionInfo, attemptNo: number, mode: 'progress' | 'review' = 'progress') =>
  submitAttempt({
    courseId: ID,
    sessionIndex: s.index,
    mode,
    attemptNo,
    startedAt: '2026-12-18T09:00:00.000Z',
    grading: { method: 'ai', model: 'm' },
    result: { score: 4, total: 5, good: true },
    data: { answers: {} },
  });

/** Plays the current session the way a lesson page would, then completes it. */
async function playCurrent(): Promise<SessionInfo> {
  const s = (await getCurrentSession(ID)) as SessionInfo;
  if (s.lesson === 1) await ensureSessionRecord(ID, s.index);
  else {
    const a = await startAttempt(ID, s.index, 'progress');
    await submit(s, a.attemptNo);
  }
  await completeSession(ID, s.index);
  return s;
}

async function finishCourse(): Promise<void> {
  while ((await getCurrentSession(ID)) !== null) await playCurrent();
}

async function advanceToFirstNonLesson1(): Promise<SessionInfo> {
  for (;;) {
    const s = (await getCurrentSession(ID)) as SessionInfo;
    if (s.lesson !== 1) return s;
    await playCurrent();
  }
}

const code = (p: Promise<unknown>) =>
  p.then(
    () => 'resolved',
    (e: unknown) => (e instanceof ProgressionError ? e.code : `other:${String(e)}`),
  );

describe('enroll', () => {
  it('generates a valid personal order via the (mocked) worker and starts at index 0', async () => {
    const e = await enroll(ID);
    expect(generate).toHaveBeenCalledWith({ unitCount: 15, schedule: DEFAULT_SCHEDULE, timeBudgetMs: 1500 });
    expect(e).toMatchObject({ courseId: ID, courseVersion: '1.2.3', unitCount: 15, currentIndex: 0, status: 'active', orderSource: 'generated', orderSeed: 5, completedAt: null });
    expect(e.sessionOrder).toHaveLength(60);
    expect(e.sessionOrder[0]).toBe('1st_Unit01');
    expect(validateSessionOrder(e.sessionOrder.map(parseSessionKey), 15)).toBe(true);
    expect(await enrollmentRepo.get(ID)).toEqual(e);
  });

  it('is idempotent: a second call returns the stored enrollment without generating again', async () => {
    const first = await enroll(ID);
    expect(await enroll(ID)).toEqual(first);
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it('falls back to a random valid preset when generation returns null', async () => {
    const preset = keysOf(11);
    useDeps({ generated: null, course: makeCourse([], [['bogus'], preset]) });
    const e = await enroll(ID);
    expect(e.orderSource).toBe('preset');
    expect(e.orderSeed).toBeNull();
    expect(e.sessionOrder).toEqual(preset);
  });

  it('fails with no-order when there is neither a generated order nor a valid preset', async () => {
    useDeps({ generated: null, course: makeCourse([], [['1st_Unit01']]) });
    expect(await code(enroll(ID))).toBe('no-order');
    expect(await getEnrollment(ID)).toBeUndefined();
  });
});

describe('strict progression', () => {
  it('requires an enrollment', async () => {
    expect(await code(getCurrentSession(ID))).toBe('not-enrolled');
    expect(await code(startAttempt(ID, 0, 'progress'))).toBe('not-enrolled');
  });

  it('completes all 60 sessions in order', async () => {
    const e0 = await enroll(ID);
    const played: string[] = [];
    for (let i = 0; i < 60; i++) {
      const cur = (await getCurrentSession(ID)) as SessionInfo;
      expect(cur.index).toBe(i);
      expect(cur.key).toBe(e0.sessionOrder[i]);
      played.push((await playCurrent()).key);
    }
    expect(played).toEqual(e0.sessionOrder);

    const done = (await getEnrollment(ID))!;
    expect(done).toMatchObject({ status: 'completed', currentIndex: 60 });
    expect(done.completedAt).not.toBeNull();
    expect(await getCurrentSession(ID)).toBeNull();

    const records = await sessionRecordRepo.listByCourse(ID);
    expect(records).toHaveLength(60);
    expect(records.every(r => r.status === 'completed')).toBe(true);
    expect((await attemptRepo.listByCourse(ID)).length).toBe(records.filter(r => r.lesson !== 1).length);
    expect(await code(completeSession(ID, 59))).toBe('already-completed');
  });

  it('refuses to open any session other than the current one, with a redirect hint', async () => {
    await enroll(ID);
    const err = await startAttempt(ID, 1, 'progress').catch((e: unknown) => e);
    expect(err).toMatchObject({ code: 'not-current', currentIndex: 0 });
    expect(await code(completeSession(ID, 1))).toBe('not-current');
    expect(await code(ensureSessionRecord(ID, 5))).toBe('not-current');
    expect(await code(skipUnavailable(ID, 2))).toBe('not-current');
    expect(await code(openReview(ID, 0))).toBe('not-completed');
    expect(await code(startAttempt(ID, 0, 'review'))).toBe('not-completed');
  });

  it('canOpen / redirectFor', async () => {
    const e = await enroll(ID);
    expect(canOpen(e, 0, 'progress')).toBe(true);
    expect(canOpen(e, 1, 'progress')).toBe(false);
    expect(canOpen(e, 0, 'review')).toBe(false);
    expect(canOpen({ ...e, status: 'completed', currentIndex: 60 }, 7, 'review')).toBe(true);
    expect(canOpen({ ...e, status: 'completed', currentIndex: 60 }, 60, 'review')).toBe(false);
    expect(canOpen({ ...e, status: 'completed', currentIndex: 60 }, 0, 'progress')).toBe(false);
    expect(redirectFor(ID, e)).toBe(`/course/${ID}/learn`);
    expect(redirectFor(ID, { ...e, status: 'completed' })).toBe(`/course/${ID}`);
    expect(redirectFor(ID, undefined)).toBe(`/course/${ID}`);
  });

  it('lesson 1 has no attempts and completes only through completeSession', async () => {
    await enroll(ID);
    expect(await code(startAttempt(ID, 0, 'progress'))).toBe('bad-lesson');
    expect(await code(submit({ index: 0 } as SessionInfo, 1))).toBe('bad-lesson');
    await ensureSessionRecord(ID, 0);
    expect((await getEnrollment(ID))?.currentIndex).toBe(0);
    await completeSession(ID, 0);
    expect((await getEnrollment(ID))?.currentIndex).toBe(1);
    expect((await sessionRecordRepo.get(ID, 0))?.attemptsUsed).toBe(0);
  });

  it('removes the drafts of the completed session', async () => {
    await enroll(ID);
    const s = (await getCurrentSession(ID)) as SessionInfo;
    draftRepo.put(ID, s.key, 'progress', { index: 2 });
    await draftRepo.flush();
    await completeSession(ID, s.index);
    expect(await draftRepo.get(ID, s.key, 'progress')).toBeUndefined();
  });
});

describe('attempt limits', () => {
  it('allows 3 attempts, then only Continue', async () => {
    await enroll(ID);
    const s = await advanceToFirstNonLesson1();

    expect(await code(completeSession(ID, s.index))).toBe('no-attempt-yet');

    const a1 = await startAttempt(ID, s.index, 'progress');
    expect(a1).toEqual({ attemptNo: 1, attemptsLeft: 3 });
    const o1 = await submit(s, 1);
    expect(o1).toMatchObject({ attemptsUsed: 1, attemptsLeft: 2, canRetry: true });

    const a2 = await startAttempt(ID, s.index, 'progress');
    expect(a2).toEqual({ attemptNo: 2, attemptsLeft: 2 });
    expect(await code(submit(s, 3))).toBe('attempt-mismatch');
    expect(await submit(s, 2)).toMatchObject({ attemptsLeft: 1, canRetry: true });

    expect(await startAttempt(ID, s.index, 'progress')).toEqual({ attemptNo: 3, attemptsLeft: 1 });
    expect(await submit(s, 3)).toMatchObject({ attemptsUsed: 3, attemptsLeft: 0, canRetry: false });

    expect(await code(startAttempt(ID, s.index, 'progress'))).toBe('no-attempts-left');
    expect(await code(submit(s, 4))).toBe('no-attempts-left');

    const record = (await sessionRecordRepo.get(ID, s.index))!;
    expect(record).toMatchObject({ attemptsUsed: 3, status: 'in-progress', lastResult: { score: 4, total: 5, good: true, method: 'ai' } });
    expect(await attemptRepo.listByCourseSession(ID, s.key)).toHaveLength(3);

    await completeSession(ID, s.index);
    expect((await getEnrollment(ID))?.currentIndex).toBe(s.index + 1);
  });

  it('stores speakingSkipped and a null result (model-only comparison)', async () => {
    await enroll(ID);
    const s = await advanceToFirstNonLesson1();
    const a = await startAttempt(ID, s.index, 'progress');
    await submitAttempt({
      courseId: ID,
      sessionIndex: s.index,
      mode: 'progress',
      attemptNo: a.attemptNo,
      startedAt: 'x',
      grading: { method: 'model-only' },
      result: null,
      data: {},
      speakingSkipped: true,
    });
    expect(await sessionRecordRepo.get(ID, s.index)).toMatchObject({ lastResult: null, speakingSkipped: true, attemptsUsed: 1 });
  });
});

describe('unavailable units', () => {
  it('skips a session whose unit is not ready and refuses to skip a ready one', async () => {
    useDeps({ course: makeCourse([1]) });
    await enroll(ID);
    const s = (await getCurrentSession(ID)) as SessionInfo;
    expect(s).toMatchObject({ unitNumber: 1, unitStatus: 'planned' });
    await skipUnavailable(ID, 0);
    expect(await sessionRecordRepo.get(ID, 0)).toMatchObject({ status: 'skipped-unavailable' });
    expect((await getEnrollment(ID))?.currentIndex).toBe(1);

    // Whatever comes next: a ready unit can never be skipped.
    const next = (await getCurrentSession(ID)) as SessionInfo;
    if (next.unitStatus === 'ready') expect(await code(skipUnavailable(ID, next.index))).toBe('unit-ready');
    else await skipUnavailable(ID, next.index);
  });

  it('refuses to skip a ready unit', async () => {
    await enroll(ID);
    expect(await code(skipUnavailable(ID, 0))).toBe('unit-ready');
  });
});

describe('review mode', () => {
  it('is isolated from progression stores and has unlimited attempts', async () => {
    await enroll(ID);
    await finishCourse();
    const enrollmentBefore = await getEnrollment(ID);
    const recordsBefore = await sessionRecordRepo.listByCourse(ID);
    const progressAttempts = (await attemptRepo.listByCourse(ID)).length;

    const target = recordsBefore.find(r => r.lesson === 3)!;
    const ctx = await openReview(ID, target.sessionIndex);
    expect(ctx).toMatchObject({ mode: 'review', courseId: ID, sessionIndex: target.sessionIndex });

    for (let n = 1; n <= 6; n++) {
      expect(await startAttempt(ID, ctx.sessionIndex, 'review')).toEqual({ attemptNo: n, attemptsLeft: null });
      const out = await submit(ctx.session, n, 'review');
      expect(out).toMatchObject({ attemptsLeft: null, canRetry: true });
      expect(out.attempt).toMatchObject({ mode: 'review', sessionIndex: null });
    }

    expect(await getEnrollment(ID)).toEqual(enrollmentBefore);
    expect(await sessionRecordRepo.listByCourse(ID)).toEqual(recordsBefore);
    const attempts = await attemptRepo.listByCourse(ID);
    expect(attempts).toHaveLength(progressAttempts + 6);
    expect(attempts.filter(a => a.mode === 'review')).toHaveLength(6);
    expect(await code(completeSession(ID, ctx.sessionIndex))).toBe('already-completed');
  });

  it('rejects out-of-range indices', async () => {
    await enroll(ID);
    await finishCourse();
    expect(await code(openReview(ID, 60))).toBe('bad-index');
    expect(await code(openReview(ID, -1))).toBe('bad-index');
  });

  it('"random" picks a uniformly random index whose unit is ready', async () => {
    useDeps({ course: makeCourse([3, 4]), rng: () => 0 });
    await enroll(ID);
    // complete (or skip) everything
    for (;;) {
      const s = await getCurrentSession(ID);
      if (!s) break;
      if (s.unitStatus !== 'ready') await skipUnavailable(ID, s.index);
      else await playCurrent();
    }
    const e = (await getEnrollment(ID))!;
    const ready = e.sessionOrder.map((k, i) => ({ i, unit: parseSessionKey(k).unit })).filter(x => ![3, 4].includes(x.unit));
    expect(ready).toHaveLength(52);

    const picks = new Set<number>();
    for (let step = 0; step < 52; step++) {
      useDeps({ course, rng: () => (step + 0.5) / 52 });
      const ctx = await openReview(ID, 'random');
      expect(ctx.session.unitStatus).toBe('ready');
      expect(ready.some(r => r.i === ctx.sessionIndex)).toBe(true);
      picks.add(ctx.sessionIndex);
    }
    expect(picks.size).toBe(52); // every ready session is reachable, each equally likely
  });
});

describe('getLearnedUnitIds', () => {
  it('returns units with a completed lesson 1 plus the current unit', async () => {
    const e = await enroll(ID);
    expect(await getLearnedUnitIds(ID)).toEqual(['u01']); // current session is 1st_Unit01

    await playCurrent();
    await playCurrent();
    const cur = (await getCurrentSession(ID)) as SessionInfo;
    const completedL1Units = e.sessionOrder
      .slice(0, 2)
      .map(parseSessionKey)
      .filter(p => p.lesson === 1)
      .map(p => pad(p.unit));
    const expected = [...new Set([...completedL1Units, cur.unitId])].sort();
    expect(await getLearnedUnitIds(ID)).toEqual(expected);
  });

  it('returns every ready unit in review mode', async () => {
    useDeps({ course: makeCourse([15]) });
    await enroll(ID);
    for (;;) {
      const s = await getCurrentSession(ID);
      if (!s) break;
      if (s.unitStatus !== 'ready') await skipUnavailable(ID, s.index);
      else await playCurrent();
    }
    const ids = await getLearnedUnitIds(ID);
    expect(ids).toHaveLength(14);
    expect(ids).not.toContain('u15');
  });
});

describe('recordExerciseResults', () => {
  it('increments timesSeen and stores lastAcceptable', async () => {
    const items = [{ id: 'x1', exampleId: 'e1', type: 'fill-vocab' }] as never[];
    await recordExerciseResults(ID, 'u01', items, { x1: true });
    await recordExerciseResults(ID, 'u01', items, { x1: false });
    expect(await exerciseHistoryRepo.get(ID, 'x1')).toMatchObject({ timesSeen: 2, lastAcceptable: false, unitId: 'u01', exampleId: 'e1' });
    await recordExerciseResults(ID, 'u01', items, {});
    expect((await exerciseHistoryRepo.get(ID, 'x1'))?.lastAcceptable).toBeNull();
  });
});
