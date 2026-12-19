import 'fake-indexeddb/auto';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Catalog, Course } from '../data/types';
import { DEFAULT_SCHEDULE, generateSessionOrder } from '../engine/session-order';
import { createMemoryBackend, openIndexedDbBackend, type Backend } from './backend';
import { BackupError, backupFileName, buildBackup, importBackup, type ImportDeps } from './backup';
import {
  attemptRepo,
  draftRepo,
  enrollmentRepo,
  exerciseHistoryRepo,
  secretsRepo,
  sessionRecordRepo,
  settingsRepo,
  tutorialRepo,
} from './index';
import { currentStorageKind, initStorage, onStorageFallback, setBackendForTests } from './db';
import { requestPersistOnce, resetPersistFlagForTests } from './persist';
import { resetAll, resetCourse } from './reset';
import type { Enrollment } from './types';

const API_KEY = 'SECRET-API-KEY-123';
const ORDER = (generateSessionOrder(15, { seed: 3 })?.order ?? []).map(e => e.key);

const deps: ImportDeps = {
  loadCatalog: async () => ({ courses: [{ id: 'c1', title: 'Course One' }, { id: 'c2', title: 'Course Two' }] }) as unknown as Catalog,
  loadCourse: async () => ({ units: Array.from({ length: 15 }, (_, i) => ({ id: `u${i + 1}` })), schedule: DEFAULT_SCHEDULE }) as unknown as Course,
};

const enrollment = (courseId: string, currentIndex = 7): Enrollment => ({
  courseId,
  courseVersion: '0.1.0',
  unitCount: 15,
  sessionOrder: ORDER,
  orderSource: 'generated',
  orderSeed: 3,
  currentIndex,
  status: 'active',
  startedAt: '2026-12-18T09:00:00.000Z',
  updatedAt: '2026-12-18T09:40:00.000Z',
  completedAt: null,
});

async function seedCourse(courseId: string): Promise<void> {
  await enrollmentRepo.put(enrollment(courseId));
  for (let i = 0; i < 2; i++) {
    await sessionRecordRepo.put({
      courseId,
      sessionIndex: i,
      sessionKey: ORDER[i] as string,
      unitId: 'u01',
      lesson: 1,
      status: 'completed',
      attemptsUsed: 1,
      lastResult: null,
      speakingSkipped: false,
      startedAt: '2026-12-18T09:00:00.000Z',
      completedAt: '2026-12-18T09:10:00.000Z',
    });
  }
  await attemptRepo.add({
    courseId,
    sessionIndex: 1,
    sessionKey: ORDER[1] as string,
    unitId: 'u01',
    lesson: 2,
    mode: 'progress',
    attemptNo: 1,
    startedAt: '2026-12-18T09:10:00.000Z',
    submittedAt: '2026-12-18T09:20:00.000Z',
    grading: { method: 'ai', model: 'm' },
    result: { score: 14, total: 20, good: true },
    data: { answers: { e1: 'hello' } },
  });
  await exerciseHistoryRepo.put({
    courseId,
    exerciseId: 'ex-1',
    exampleId: 'e-1',
    unitId: 'u01',
    type: 'fill-vocab',
    timesSeen: 1,
    lastSeenAt: '2026-12-18T09:20:00.000Z',
    lastAcceptable: true,
  });
  draftRepo.put(courseId, ORDER[2] as string, 'progress', { index: 3 });
  await draftRepo.flush();
}

const file = (text: string) => ({ text: async () => text });

const backends: Array<[string, () => Promise<Backend>]> = [
  [
    'indexeddb (fake-indexeddb)',
    async () => {
      (globalThis as unknown as { indexedDB: unknown }).indexedDB = new IDBFactory();
      return openIndexedDbBackend();
    },
  ],
  ['in-memory fallback', async () => createMemoryBackend()],
];

describe.each(backends)('storage on %s', (_name, make) => {
  beforeEach(async () => {
    await setBackendForTests(await make());
  });
  afterEach(async () => {
    draftRepo.discardPending();
    await setBackendForTests(null);
  });

  it('round trips: export → reset all → import gives identical data and never exports the API key', async () => {
    await secretsRepo.setGeminiKey(API_KEY);
    await settingsRepo.updateApp({ locale: 'vi', autoContinue: false });
    await tutorialRepo.mark('lesson1', 'completed');
    await seedCourse('c1');
    await seedCourse('c2');

    const backup = await buildBackup(new Date('2026-12-19T00:00:00Z'));
    const json = JSON.stringify(backup);
    expect(json).not.toContain(API_KEY);
    expect(Object.keys(backup.stores).sort()).toEqual(
      ['attempts', 'enrollments', 'exerciseHistory', 'sessionRecords', 'settings', 'tutorials'],
    );
    expect(backup.stores.attempts).toHaveLength(2);

    await resetAll({ keepApiKey: false });
    expect(await enrollmentRepo.getAll()).toEqual([]);
    expect(await secretsRepo.getGeminiKey()).toBeNull();

    const pending = await importBackup(file(json), deps);
    expect(pending.preview.courses).toEqual([
      { courseId: 'c1', title: 'Course One', currentIndex: 7, total: 60 },
      { courseId: 'c2', title: 'Course Two', currentIndex: 7, total: 60 },
    ]);
    await pending.confirm();

    const after = await buildBackup(new Date('2026-12-19T00:00:00Z'));
    expect(after).toEqual(backup);
    expect(await draftRepo.get('c1', ORDER[2] as string, 'progress')).toBeUndefined(); // drafts are never exported
  });

  it('import replaces only the imported courses and merges settings and tutorials', async () => {
    await settingsRepo.updateApp({ locale: 'vi' });
    await seedCourse('c1');
    const json = JSON.stringify(await buildBackup());

    await settingsRepo.updateApp({ autoContinue: false });
    await tutorialRepo.mark('lesson2', 'skipped');
    await enrollmentRepo.put({ ...enrollment('c1'), currentIndex: 20 });
    const { id: _ignored, ...firstAttempt } = (await attemptRepo.listByCourse('c1'))[0]!;
    await attemptRepo.add(firstAttempt);
    await seedCourse('c2');

    await (await importBackup(file(json), deps)).confirm();

    expect((await enrollmentRepo.get('c1'))?.currentIndex).toBe(7);
    expect(await attemptRepo.listByCourse('c1')).toHaveLength(1);
    expect((await enrollmentRepo.get('c2'))?.currentIndex).toBe(7);
    expect(await attemptRepo.listByCourse('c2')).toHaveLength(1);
    expect(await settingsRepo.getApp()).toMatchObject({ locale: 'vi', autoContinue: false });
    expect(await tutorialRepo.get('lesson2')).toBeDefined();
  });

  it('rejects tampered, malformed and unknown-course files', async () => {
    await seedCourse('c1');
    const good = await buildBackup();

    const tampered = structuredClone(good);
    const order = tampered.stores.enrollments[0]!.sessionOrder;
    [order[0], order[1]] = [order[1]!, order[0]!];
    const err = await importBackup(file(JSON.stringify(tampered)), deps).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(BackupError);
    expect(err).toMatchObject({ code: 'order' });
    expect((err as Error).message).toMatch(/session order/i);

    const unknownCourse = structuredClone(good);
    unknownCourse.stores.enrollments[0]!.courseId = 'nope';
    await expect(importBackup(file(JSON.stringify(unknownCourse)), deps)).rejects.toMatchObject({ code: 'course' });

    const badIndex = structuredClone(good);
    badIndex.stores.enrollments[0]!.currentIndex = 61;
    await expect(importBackup(file(JSON.stringify(badIndex)), deps)).rejects.toMatchObject({ code: 'data' });

    await expect(importBackup(file('{"app":"other"}'), deps)).rejects.toMatchObject({ code: 'schema' });
    await expect(importBackup(file('not json'), deps)).rejects.toMatchObject({ code: 'parse' });

    // nothing was written by the rejected imports
    expect((await enrollmentRepo.get('c1'))?.currentIndex).toBe(7);
  });

  it('resetCourse removes only that course; resetAll honours keepApiKey', async () => {
    await secretsRepo.setGeminiKey(API_KEY);
    await seedCourse('c1');
    await seedCourse('c2');

    await resetCourse('c1');
    expect(await enrollmentRepo.get('c1')).toBeUndefined();
    expect(await sessionRecordRepo.listByCourse('c1')).toEqual([]);
    expect(await attemptRepo.listByCourse('c1')).toEqual([]);
    expect(await exerciseHistoryRepo.listByCourse('c1')).toEqual([]);
    expect(await draftRepo.get('c1', ORDER[2] as string, 'progress')).toBeUndefined();
    expect(await enrollmentRepo.get('c2')).toBeDefined();
    expect(await sessionRecordRepo.listByCourse('c2')).toHaveLength(2);

    await resetAll();
    expect(await enrollmentRepo.getAll()).toEqual([]);
    expect(await secretsRepo.getGeminiKey()).toBe(API_KEY);
    await resetAll({ keepApiKey: false });
    expect(await secretsRepo.getGeminiKey()).toBeNull();
  });

  it('queries attempts by course/session index and assigns increasing ids', async () => {
    await seedCourse('c1');
    const a = await attemptRepo.listByCourseSession('c1', ORDER[1] as string);
    expect(a).toHaveLength(1);
    expect(typeof a[0]?.id).toBe('number');
    expect(await attemptRepo.listByCourseSession('c1', 'nope')).toEqual([]);
  });
});

describe('draftRepo debounce (400 ms)', () => {
  beforeEach(async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await setBackendForTests(createMemoryBackend());
  });
  afterEach(async () => {
    vi.useRealTimers();
    draftRepo.discardPending();
    await setBackendForTests(null);
  });

  it('collapses rapid writes, reads its own writes and writes after 400 ms', async () => {
    const { getBackend } = await import('./db');
    const backend = await getBackend();
    draftRepo.put('c1', 'k', 'progress', { v: 1 });
    draftRepo.put('c1', 'k', 'progress', { v: 2 });
    expect((await draftRepo.get('c1', 'k', 'progress'))?.state).toEqual({ v: 2 });
    await vi.advanceTimersByTimeAsync(399);
    expect(await backend.get('drafts', ['c1', 'k', 'progress'])).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(await backend.getAll('drafts')).toHaveLength(1);
    expect((await draftRepo.get('c1', 'k', 'progress'))?.state).toEqual({ v: 2 });
  });

  it('delete cancels a waiting write', async () => {
    draftRepo.put('c1', 'k', 'progress', { v: 1 });
    await draftRepo.delete('c1', 'k', 'progress');
    await vi.advanceTimersByTimeAsync(1000);
    expect(await draftRepo.get('c1', 'k', 'progress')).toBeUndefined();
  });
});

describe('fallback and persistence', () => {
  afterEach(async () => {
    vi.unstubAllGlobals();
    await setBackendForTests(null);
  });

  it('falls back to memory when IndexedDB is missing and notifies listeners', async () => {
    await setBackendForTests(null);
    vi.stubGlobal('indexedDB', undefined);
    const cb = vi.fn();
    const off = onStorageFallback(cb);
    expect(await initStorage()).toBe('memory');
    expect(currentStorageKind()).toBe('memory');
    expect(cb).toHaveBeenCalledTimes(1);
    off();
    await tutorialRepo.mark('t', 'completed');
    expect(await tutorialRepo.get('t')).toMatchObject({ id: 't' });
  });

  it('asks for persistent storage only once, after the first enrollment', async () => {
    await setBackendForTests(createMemoryBackend());
    const persist = vi.fn(async () => true);
    vi.stubGlobal('navigator', { storage: { persist, persisted: async () => false } });
    resetPersistFlagForTests();
    await enrollmentRepo.create(enrollment('c1'));
    await enrollmentRepo.create(enrollment('c2'));
    await requestPersistOnce();
    await vi.waitFor(() => expect(persist).toHaveBeenCalledTimes(1));
    await new Promise(r => setTimeout(r, 20));
    expect(persist).toHaveBeenCalledTimes(1);
  });

  it('names backups with the local date', () => {
    expect(backupFileName(new Date(2026, 11, 5))).toBe('vocab-burglary-backup-20261205.json');
  });
});
