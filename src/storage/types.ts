/** Record shapes of the IndexedDB stores (see spec/01-db-design/03-indexeddb.md). Plain JSON-serialisable objects. */

export interface AppSettings {
  locale: string | null;
  geminiModel: string | null;
  autoContinue: boolean;
  tutorialsDisabled: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  locale: null,
  geminiModel: null,
  autoContinue: true,
  tutorialsDisabled: false,
};

export interface SettingsRecord {
  key: string;
  value: AppSettings | Record<string, unknown>;
}

export interface SecretRecord {
  key: string;
  value: string;
  savedAt: string;
}

export interface TutorialRecord {
  id: string;
  status: 'completed' | 'skipped';
  at: string;
}

export interface Enrollment {
  courseId: string;
  courseVersion: string;
  unitCount: number;
  sessionOrder: string[];
  orderSource: 'generated' | 'preset';
  orderSeed: number | null;
  currentIndex: number;
  status: 'active' | 'completed';
  startedAt: string;
  updatedAt: string;
  completedAt: string | null;
}

export type SessionStatus = 'in-progress' | 'completed' | 'skipped-unavailable';

export interface SessionResult {
  score: number;
  total: number;
  good: boolean;
  method: 'ai' | 'model-only' | 'auto';
}

export interface SessionRecord {
  courseId: string;
  sessionIndex: number;
  sessionKey: string;
  unitId: string;
  lesson: number;
  status: SessionStatus;
  attemptsUsed: number;
  lastResult: SessionResult | null;
  speakingSkipped: boolean;
  startedAt: string;
  completedAt: string | null;
}

export type AttemptMode = 'progress' | 'review';

export interface AttemptRecord {
  /** Auto-incremented by the store; absent on insert. */
  id?: number;
  courseId: string;
  sessionIndex: number | null;
  sessionKey: string;
  unitId: string;
  lesson: number;
  mode: AttemptMode;
  attemptNo: number;
  startedAt: string;
  submittedAt: string;
  grading: { method: 'ai' | 'model-only' | 'auto'; model?: string };
  result: { score: number; total: number; good: boolean } | null;
  /** Lesson-specific payload (see 03-indexeddb.md). */
  data: Record<string, unknown>;
}

export interface DraftRecord {
  courseId: string;
  sessionKey: string;
  mode: AttemptMode;
  /** Lesson-specific UI state. */
  state: Record<string, unknown>;
  updatedAt: string;
}

export interface ExerciseHistoryRecord {
  courseId: string;
  exerciseId: string;
  exampleId: string;
  unitId: string;
  type: string;
  timesSeen: number;
  lastSeenAt: string;
  lastAcceptable: boolean | null;
}
