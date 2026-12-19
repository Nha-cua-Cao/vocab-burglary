import Ajv2020Module from 'ajv/dist/2020.js';
import type { ValidateFunction } from 'ajv';
import addFormatsModule from 'ajv-formats';
import progressExportSchema from '../../schemas/progress-export.schema.json';
import { loadCatalog, loadCourse } from '../data/loader';
import type { Catalog, Course } from '../data/types';
import { parseSessionKey, validateSessionOrder } from '../engine/session-order';
import { DB_VERSION, extractKey, STORE_DEFS, type StoreName } from './backend';
import { getBackend } from './db';
import type {
  AttemptRecord,
  Enrollment,
  ExerciseHistoryRecord,
  SessionRecord,
  SettingsRecord,
  TutorialRecord,
} from './types';

export interface BackupStores {
  settings: SettingsRecord[];
  tutorials: TutorialRecord[];
  enrollments: Enrollment[];
  sessionRecords: SessionRecord[];
  attempts: AttemptRecord[];
  exerciseHistory: ExerciseHistoryRecord[];
}

export interface BackupFile {
  app: 'vocab-burglary';
  exportVersion: 1;
  exportedAt: string;
  dbVersion: number;
  stores: BackupStores;
}

/** Stores that are exported. `secrets` and `drafts` are deliberately absent. */
export const EXPORTED_STORES = ['settings', 'tutorials', 'enrollments', 'sessionRecords', 'attempts', 'exerciseHistory'] as const;

/** Stores whose records belong to a course and are replaced on import. */
const COURSE_STORES = ['enrollments', 'sessionRecords', 'attempts', 'exerciseHistory', 'drafts'] as const;

export type BackupErrorCode = 'parse' | 'schema' | 'data' | 'course' | 'order';

/** Import failure; `code` lets the UI pick a translated message, `details` lists the specifics. */
export class BackupError extends Error {
  readonly code: BackupErrorCode;
  readonly details: string[];
  constructor(code: BackupErrorCode, message: string, details: string[] = []) {
    super(message);
    this.name = 'BackupError';
    this.code = code;
    this.details = details;
  }
}

/* -------------------------------- export -------------------------------- */

export async function buildBackup(now: Date = new Date()): Promise<BackupFile> {
  const backend = await getBackend();
  const [settings, tutorials, enrollments, sessionRecords, attempts, exerciseHistory] = await Promise.all(
    EXPORTED_STORES.map(s => backend.getAll<never>(s)),
  );
  return {
    app: 'vocab-burglary',
    exportVersion: 1,
    exportedAt: now.toISOString(),
    dbVersion: DB_VERSION,
    stores: {
      settings: settings as SettingsRecord[],
      tutorials: tutorials as TutorialRecord[],
      enrollments: enrollments as Enrollment[],
      sessionRecords: sessionRecords as SessionRecord[],
      attempts: attempts as AttemptRecord[],
      exerciseHistory: exerciseHistory as ExerciseHistoryRecord[],
    },
  };
}

/** `vocab-burglary-backup-YYYYMMDD.json` (local date). */
export function backupFileName(date: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `vocab-burglary-backup-${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}.json`;
}

/** Builds the backup and downloads it through a Blob URL. */
export async function exportBackup(): Promise<{ fileName: string; backup: BackupFile }> {
  const now = new Date();
  const backup = await buildBackup(now);
  const fileName = backupFileName(now);
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
  return { fileName, backup };
}

/* -------------------------------- import -------------------------------- */

type AjvCtor = typeof Ajv2020Module;
const Ajv2020 = ((Ajv2020Module as unknown as { default?: AjvCtor }).default ?? Ajv2020Module) as AjvCtor;
const addFormats = ((addFormatsModule as unknown as { default?: typeof addFormatsModule }).default ??
  addFormatsModule) as typeof addFormatsModule;

let validator: ValidateFunction | null = null;
function getValidator() {
  if (!validator) {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    validator = ajv.compile(progressExportSchema);
  }
  return validator;
}

export interface ImportDeps {
  loadCatalog: () => Promise<Catalog>;
  loadCourse: (courseId: string) => Promise<Course>;
}

const defaultDeps: ImportDeps = { loadCatalog, loadCourse };

export interface ImportPreview {
  courses: Array<{ courseId: string; title: string; currentIndex: number; total: number }>;
}

export interface PendingImport {
  preview: ImportPreview;
  /** Applies the import: replaces the records of the listed courses and merges settings and tutorials. */
  confirm: () => Promise<void>;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/**
 * Parses and validates a backup file and returns a preview. Nothing is written until `confirm()` is called.
 * @throws BackupError when the file is not a valid backup.
 */
export async function importBackup(file: { text(): Promise<string> }, deps: ImportDeps = defaultDeps): Promise<PendingImport> {
  let raw: unknown;
  try {
    raw = JSON.parse(await file.text());
  } catch {
    throw new BackupError('parse', 'The file is not valid JSON');
  }

  const validate = getValidator();
  if (!validate(raw)) {
    const details = (validate.errors ?? []).slice(0, 8).map(e => `${e.instancePath || '/'}: ${e.message ?? 'invalid'}`);
    throw new BackupError('schema', 'The file is not a Vocab Burglary backup', details);
  }
  const backup = raw as unknown as BackupFile;

  const catalog = await deps.loadCatalog();
  const preview: ImportPreview = { courses: [] };
  const courseIds = new Set<string>();

  for (const [i, e] of (backup.stores.enrollments as unknown[]).entries()) {
    const where = `enrollments[${i}]`;
    if (
      !isObject(e) ||
      typeof e.courseId !== 'string' ||
      !Array.isArray(e.sessionOrder) ||
      !e.sessionOrder.every(k => typeof k === 'string') ||
      typeof e.unitCount !== 'number' ||
      !Number.isInteger(e.currentIndex)
    ) {
      throw new BackupError('data', `Malformed enrollment`, [where]);
    }
    const enrollment = e as unknown as Enrollment;
    if (courseIds.has(enrollment.courseId)) throw new BackupError('data', 'Duplicate enrollment', [enrollment.courseId]);

    const entry = catalog.courses.find(c => c.id === enrollment.courseId);
    if (!entry) throw new BackupError('course', `Course "${enrollment.courseId}" is not available in this app`, [where]);
    const course = await deps.loadCourse(enrollment.courseId);
    const total = course.units.length * 4;

    let order;
    try {
      order = enrollment.sessionOrder.map(parseSessionKey);
    } catch (err) {
      throw new BackupError('order', `Invalid session order for "${enrollment.courseId}"`, [(err as Error).message]);
    }
    if (
      enrollment.unitCount !== course.units.length ||
      !validateSessionOrder(order, course.units.length, course.schedule)
    ) {
      throw new BackupError('order', `The session order of "${enrollment.courseId}" breaks the course rules`, [where]);
    }
    if (enrollment.currentIndex < 0 || enrollment.currentIndex > total) {
      throw new BackupError('data', `currentIndex out of range for "${enrollment.courseId}"`, [where]);
    }

    courseIds.add(enrollment.courseId);
    preview.courses.push({
      courseId: enrollment.courseId,
      title: entry.title,
      currentIndex: enrollment.currentIndex,
      total,
    });
  }

  const inCourses = <T extends { courseId?: unknown }>(rows: T[]) => rows.filter(r => typeof r.courseId === 'string' && courseIds.has(r.courseId));

  return {
    preview,
    confirm: () =>
      applyImport(backup, courseIds, {
        enrollments: backup.stores.enrollments,
        sessionRecords: inCourses(backup.stores.sessionRecords),
        attempts: inCourses(backup.stores.attempts),
        exerciseHistory: inCourses(backup.stores.exerciseHistory),
      }),
  };
}

async function applyImport(
  backup: BackupFile,
  courseIds: Set<string>,
  incoming: Pick<BackupStores, 'enrollments' | 'sessionRecords' | 'attempts' | 'exerciseHistory'>,
): Promise<void> {
  const backend = await getBackend();

  // Course data: delete the existing records of those courses, write the imported ones: one transaction per store.
  for (const store of COURSE_STORES) {
    const existing = (await backend.getAll<{ courseId: string }>(store)).filter(r => courseIds.has(r.courseId));
    const keys = existing.map(r => extractKey(r, STORE_DEFS[store].keyPath) as IDBValidKey);
    const puts = store === 'drafts' ? [] : (incoming[store] as unknown[]);
    await backend.replace(store, keys, puts);
  }

  // Merge settings: imported values win key by key.
  const current = new Map((await backend.getAll<SettingsRecord>('settings')).map(r => [r.key, r]));
  const settings = backup.stores.settings.map(r => {
    const oldValue = current.get(r.key)?.value;
    return isObject(oldValue) && isObject(r.value) ? { ...r, value: { ...oldValue, ...r.value } } : r;
  });
  await backend.replace('settings', [], settings);

  // Merge tutorials: union by id, imported wins.
  await backend.replace('tutorials', [], backup.stores.tutorials);
}

export type { StoreName };
