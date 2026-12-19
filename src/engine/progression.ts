import { loadAppConfig, loadCourse } from '../data/loader';
import type { AppConfig, Course, CourseUnitRef, ExerciseItem } from '../data/types';
import { attemptRepo } from '../storage/attemptRepo';
import { draftRepo } from '../storage/draftRepo';
import { enrollmentRepo } from '../storage/enrollmentRepo';
import { exerciseHistoryRepo } from '../storage/exerciseHistoryRepo';
import { sessionRecordRepo } from '../storage/sessionRecordRepo';
import type { AttemptMode, AttemptRecord, Enrollment, SessionRecord, SessionResult } from '../storage/types';
import { generateOrderInWorker, type OrderGenerator } from './order-generator';
import { parseSessionKey, validateSessionOrder, type GeneratedOrder } from './session-order';

/* --------------------------------- types --------------------------------- */

export interface SessionInfo {
  index: number;
  key: string;
  lesson: 1 | 2 | 3 | 4;
  unitNumber: number;
  unitId: string;
  unitStatus: CourseUnitRef['status'];
}

export type ProgressionErrorCode =
  | 'not-enrolled'
  | 'not-current'
  | 'not-completed'
  | 'already-completed'
  | 'bad-index'
  | 'bad-lesson'
  | 'no-attempts-left'
  | 'no-attempt-yet'
  | 'attempt-mismatch'
  | 'unit-ready'
  | 'no-ready-unit'
  | 'no-order';

/** Raised when a request would break the strict progression rules. */
export class ProgressionError extends Error {
  readonly code: ProgressionErrorCode;
  /** For `not-current`: the index the learner has to be on. */
  readonly currentIndex?: number;
  constructor(code: ProgressionErrorCode, message: string, currentIndex?: number) {
    super(message);
    this.name = 'ProgressionError';
    this.code = code;
    this.currentIndex = currentIndex;
  }
}

export interface ProgressionDeps {
  loadCourse: (courseId: string) => Promise<Course>;
  loadAppConfig: () => Promise<AppConfig>;
  generateOrder: OrderGenerator;
  now: () => Date;
  rng: () => number;
}

const defaultDeps: ProgressionDeps = {
  loadCourse,
  loadAppConfig,
  generateOrder: generateOrderInWorker,
  now: () => new Date(),
  rng: Math.random,
};

let deps: ProgressionDeps = defaultDeps;

/** Overrides collaborators (tests); call with no argument to restore the defaults. */
export function setProgressionDeps(overrides?: Partial<ProgressionDeps>): void {
  deps = { ...defaultDeps, ...overrides };
}

const iso = () => deps.now().toISOString();

/* ------------------------------ pure helpers ------------------------------ */

/** Describes the session at `index` of an enrollment's personal order. */
export function describeSession(course: Course, enrollment: Pick<Enrollment, 'sessionOrder'>, index: number): SessionInfo {
  const key = enrollment.sessionOrder[index];
  if (!Number.isInteger(index) || key === undefined) throw new ProgressionError('bad-index', `No session at index ${index}`);
  const parsed = parseSessionKey(key);
  const unit = course.units.find(u => u.number === parsed.unit);
  if (!unit) throw new ProgressionError('bad-index', `Unit ${parsed.unit} not found in course ${course.id}`);
  return {
    index,
    key,
    lesson: parsed.lesson as SessionInfo['lesson'],
    unitNumber: unit.number,
    unitId: unit.id,
    unitStatus: unit.status,
  };
}

export type OrderChoice = Pick<Enrollment, 'sessionOrder' | 'orderSource' | 'orderSeed'>;

/**
 * Chooses the order: the generated one, or a random valid preset when generation timed out.
 * @throws ProgressionError('no-order') when neither is available.
 */
export function resolveOrder(course: Course, generated: GeneratedOrder | null, rng: () => number): OrderChoice {
  if (generated) {
    return { sessionOrder: generated.order.map(e => e.key), orderSource: 'generated', orderSeed: generated.seed };
  }
  const valid = course.sessionOrderPresets.filter(p => {
    try {
      return validateSessionOrder(p.map(parseSessionKey), course.units.length, course.schedule);
    } catch {
      return false;
    }
  });
  const preset = valid[Math.floor(rng() * valid.length)];
  if (!preset) throw new ProgressionError('no-order', 'No session order could be generated and the course has no valid preset');
  return { sessionOrder: [...preset], orderSource: 'preset', orderSeed: null };
}

/** Whether a session may be opened: progress mode only the current one, review mode only after completion. */
export function canOpen(enrollment: Enrollment, index: number, mode: AttemptMode): boolean {
  if (index < 0 || index >= enrollment.sessionOrder.length || !Number.isInteger(index)) return false;
  return mode === 'review' ? enrollment.status === 'completed' : enrollment.status === 'active' && index === enrollment.currentIndex;
}

/** Where to send the learner when they ask for a session they may not open. */
export function redirectFor(courseId: string, enrollment: Enrollment | undefined): string {
  return enrollment?.status === 'active' ? `/course/${courseId}/learn` : `/course/${courseId}`;
}

/* ------------------------------- enrollment ------------------------------- */

export async function getEnrollment(courseId: string): Promise<Enrollment | undefined> {
  return enrollmentRepo.get(courseId);
}

async function requireEnrollment(courseId: string): Promise<Enrollment> {
  const e = await enrollmentRepo.get(courseId);
  if (!e) throw new ProgressionError('not-enrolled', `Not enrolled in ${courseId}`);
  return e;
}

/** Guards an open request and returns the enrollment. */
async function requireOpen(courseId: string, index: number, mode: AttemptMode): Promise<Enrollment> {
  const e = await requireEnrollment(courseId);
  if (!canOpen(e, index, mode)) {
    if (mode === 'review') throw new ProgressionError('not-completed', 'Review is available once the course is completed');
    if (e.status === 'completed') throw new ProgressionError('already-completed', 'The course is completed');
    throw new ProgressionError('not-current', `Session ${index} is not the current session`, e.currentIndex);
  }
  return e;
}

/**
 * Generates the personal order (in a Web Worker, preset fallback) and creates the enrollment with
 * `currentIndex: 0`. Returns the existing enrollment if the learner already started this course.
 */
export async function enroll(courseId: string): Promise<Enrollment> {
  const existing = await enrollmentRepo.get(courseId);
  if (existing) return existing;
  const [course, config] = await Promise.all([deps.loadCourse(courseId), deps.loadAppConfig()]);
  const generated = await deps.generateOrder({
    unitCount: course.units.length,
    schedule: { availableAfter: course.schedule.availableAfter, dueWithin: course.schedule.dueWithin },
    timeBudgetMs: config.learning.sessionOrderTimeBudgetMs,
  });
  const order = resolveOrder(course, generated, deps.rng);
  const at = iso();
  const enrollment: Enrollment = {
    courseId,
    courseVersion: course.version,
    unitCount: course.units.length,
    ...order,
    currentIndex: 0,
    status: 'active',
    startedAt: at,
    updatedAt: at,
    completedAt: null,
  };
  await enrollmentRepo.create(enrollment);
  return enrollment;
}

/** The next session to learn, or null when the course is completed. */
export async function getCurrentSession(courseId: string): Promise<SessionInfo | null> {
  const e = await requireEnrollment(courseId);
  if (e.status === 'completed') return null;
  return describeSession(await deps.loadCourse(courseId), e, e.currentIndex);
}

export async function getSession(courseId: string, index: number): Promise<SessionInfo> {
  const e = await requireEnrollment(courseId);
  return describeSession(await deps.loadCourse(courseId), e, index);
}

/* -------------------------------- attempts -------------------------------- */

async function ensureRecord(courseId: string, session: SessionInfo): Promise<SessionRecord> {
  const existing = await sessionRecordRepo.get(courseId, session.index);
  if (existing) return existing;
  const record: SessionRecord = {
    courseId,
    sessionIndex: session.index,
    sessionKey: session.key,
    unitId: session.unitId,
    lesson: session.lesson,
    status: 'in-progress',
    attemptsUsed: 0,
    lastResult: null,
    speakingSkipped: false,
    startedAt: iso(),
    completedAt: null,
  };
  await sessionRecordRepo.put(record);
  return record;
}

/** Creates the in-progress record of the current session (used by lesson 1, which has no attempts). */
export async function ensureSessionRecord(courseId: string, sessionIndex: number): Promise<SessionRecord> {
  const e = await requireOpen(courseId, sessionIndex, 'progress');
  return ensureRecord(courseId, describeSession(await deps.loadCourse(courseId), e, sessionIndex));
}

export interface AttemptStart {
  attemptNo: number;
  /** Attempts still available before this one is used up; null in review mode (unlimited). */
  attemptsLeft: number | null;
}

/** Starts attempt number `attemptsUsed + 1`. Lessons 2–4 only. */
export async function startAttempt(courseId: string, sessionIndex: number, mode: AttemptMode): Promise<AttemptStart> {
  const e = await requireOpen(courseId, sessionIndex, mode);
  const session = describeSession(await deps.loadCourse(courseId), e, sessionIndex);
  if (session.lesson === 1) throw new ProgressionError('bad-lesson', 'Lesson 1 has no attempts');

  if (mode === 'review') {
    const previous = (await attemptRepo.listByCourseSession(courseId, session.key)).filter(a => a.mode === 'review');
    return { attemptNo: previous.length + 1, attemptsLeft: null };
  }
  const max = (await deps.loadAppConfig()).learning.maxAttemptsPerSession;
  const record = await ensureRecord(courseId, session);
  if (record.attemptsUsed >= max) throw new ProgressionError('no-attempts-left', 'No attempts left for this session');
  return { attemptNo: record.attemptsUsed + 1, attemptsLeft: max - record.attemptsUsed };
}

export interface SubmitInput {
  courseId: string;
  sessionIndex: number;
  mode: AttemptMode;
  attemptNo: number;
  startedAt: string;
  grading: AttemptRecord['grading'];
  result: AttemptRecord['result'];
  data: Record<string, unknown>;
  /** Lesson 3: the learner skipped speaking (the attempt still completes the lesson). */
  speakingSkipped?: boolean;
}

export interface SubmitOutcome {
  attempt: AttemptRecord;
  attemptsUsed: number;
  /** Attempts remaining after this submission; null in review mode. */
  attemptsLeft: number | null;
  /** True when the learner may choose "Làm lại". */
  canRetry: boolean;
}

/** Stores a submitted attempt (lessons 2–4). In progress mode it also updates `attemptsUsed` and `lastResult`. */
export async function submitAttempt(input: SubmitInput): Promise<SubmitOutcome> {
  const { courseId, sessionIndex, mode } = input;
  const e = await requireOpen(courseId, sessionIndex, mode);
  const session = describeSession(await deps.loadCourse(courseId), e, sessionIndex);
  if (session.lesson === 1) throw new ProgressionError('bad-lesson', 'Lesson 1 has no attempts');

  const base = {
    courseId,
    sessionKey: session.key,
    unitId: session.unitId,
    lesson: session.lesson,
    mode,
    attemptNo: input.attemptNo,
    startedAt: input.startedAt,
    submittedAt: iso(),
    grading: input.grading,
    result: input.result,
    data: input.data,
  };

  if (mode === 'review') {
    const attempt = await attemptRepo.add({ ...base, sessionIndex: null });
    return { attempt, attemptsUsed: input.attemptNo, attemptsLeft: null, canRetry: true };
  }

  const max = (await deps.loadAppConfig()).learning.maxAttemptsPerSession;
  const record = await ensureRecord(courseId, session);
  if (record.attemptsUsed >= max) throw new ProgressionError('no-attempts-left', 'No attempts left for this session');
  if (input.attemptNo !== record.attemptsUsed + 1) {
    throw new ProgressionError('attempt-mismatch', `Expected attempt ${record.attemptsUsed + 1}, got ${input.attemptNo}`);
  }

  const attempt = await attemptRepo.add({ ...base, sessionIndex });
  const lastResult: SessionResult | null = input.result ? { ...input.result, method: input.grading.method } : null;
  const updated: SessionRecord = {
    ...record,
    attemptsUsed: record.attemptsUsed + 1,
    lastResult,
    speakingSkipped: input.speakingSkipped ?? record.speakingSkipped,
  };
  await sessionRecordRepo.put(updated);
  return {
    attempt,
    attemptsUsed: updated.attemptsUsed,
    attemptsLeft: max - updated.attemptsUsed,
    canRetry: updated.attemptsUsed < max,
  };
}

/* ------------------------------ completion ------------------------------ */

async function advance(e: Enrollment, record: SessionRecord): Promise<Enrollment> {
  const at = iso();
  await sessionRecordRepo.put(record);
  const currentIndex = e.currentIndex + 1;
  const done = currentIndex >= e.sessionOrder.length;
  const next: Enrollment = {
    ...e,
    currentIndex,
    status: done ? 'completed' : 'active',
    updatedAt: at,
    completedAt: done ? at : null,
  };
  await enrollmentRepo.put(next);
  await draftRepo.delete(e.courseId, record.sessionKey, 'progress');
  return next;
}

/**
 * Marks the current session completed and moves on. Lesson 1 completes through the explicit button;
 * lessons 2–4 need at least one submitted attempt.
 */
export async function completeSession(courseId: string, sessionIndex: number): Promise<Enrollment> {
  const e = await requireOpen(courseId, sessionIndex, 'progress');
  const session = describeSession(await deps.loadCourse(courseId), e, sessionIndex);
  const record = await ensureRecord(courseId, session);
  if (session.lesson !== 1 && record.attemptsUsed < 1) {
    throw new ProgressionError('no-attempt-yet', 'Submit the lesson at least once before continuing');
  }
  return advance(e, { ...record, status: 'completed', completedAt: iso() });
}

/** Skips a session whose unit has no content yet (`skipped-unavailable`) and moves on. */
export async function skipUnavailable(courseId: string, sessionIndex: number): Promise<Enrollment> {
  const e = await requireOpen(courseId, sessionIndex, 'progress');
  const session = describeSession(await deps.loadCourse(courseId), e, sessionIndex);
  if (session.unitStatus === 'ready') throw new ProgressionError('unit-ready', 'This unit is ready and cannot be skipped');
  const record = await ensureRecord(courseId, session);
  return advance(e, { ...record, status: 'skipped-unavailable', completedAt: iso() });
}

/* -------------------------------- review -------------------------------- */

export interface ReviewContext {
  mode: 'review';
  courseId: string;
  sessionIndex: number;
  session: SessionInfo;
}

/**
 * Opens a session for review. Ephemeral: nothing in `enrollments` or `sessionRecords` is touched.
 * `'random'` picks a uniformly random index whose unit is ready.
 */
export async function openReview(courseId: string, target: number | 'random'): Promise<ReviewContext> {
  const e = await requireEnrollment(courseId);
  if (e.status !== 'completed') throw new ProgressionError('not-completed', 'Review is available once the course is completed');
  const course = await deps.loadCourse(courseId);

  let sessionIndex: number;
  if (target === 'random') {
    const candidates = e.sessionOrder
      .map((_, i) => describeSession(course, e, i))
      .filter(s => s.unitStatus === 'ready')
      .map(s => s.index);
    if (candidates.length === 0) throw new ProgressionError('no-ready-unit', 'The course has no ready unit to review');
    sessionIndex = candidates[Math.floor(deps.rng() * candidates.length)] as number;
  } else {
    if (!canOpen(e, target, 'review')) throw new ProgressionError('bad-index', `No session at index ${target}`);
    sessionIndex = target;
  }
  return { mode: 'review', courseId, sessionIndex, session: describeSession(course, e, sessionIndex) };
}

/**
 * Units whose flashcards the vocabulary popup shows: units with a completed lesson 1 plus the current
 * session's unit; every ready unit in review mode (completed course). Ordered by unit number.
 */
export async function getLearnedUnitIds(courseId: string): Promise<string[]> {
  const [e, course] = await Promise.all([requireEnrollment(courseId), deps.loadCourse(courseId)]);
  const ready = course.units.filter(u => u.status === 'ready');
  if (e.status === 'completed') return ready.map(u => u.id);

  const ids = new Set<string>();
  for (const r of await sessionRecordRepo.listByCourse(courseId)) {
    if (r.lesson === 1 && r.status === 'completed') ids.add(r.unitId);
  }
  ids.add(describeSession(course, e, e.currentIndex).unitId);
  return ready.filter(u => ids.has(u.id)).map(u => u.id);
}

/* ------------------------------ exercise history ------------------------------ */

/**
 * After a lesson-2 submission: increments `timesSeen`, sets `lastSeenAt` and `lastAcceptable`
 * (null when the answer was only compared with the model answer).
 */
export async function recordExerciseResults(
  courseId: string,
  unitId: string,
  items: ReadonlyArray<ExerciseItem>,
  acceptable: Record<string, boolean | null>,
): Promise<void> {
  const at = iso();
  for (const item of items) {
    const old = await exerciseHistoryRepo.get(courseId, item.id);
    await exerciseHistoryRepo.put({
      courseId,
      exerciseId: item.id,
      exampleId: item.exampleId,
      unitId,
      type: item.type,
      timesSeen: (old?.timesSeen ?? 0) + 1,
      lastSeenAt: at,
      lastAcceptable: acceptable[item.id] ?? null,
    });
  }
}
