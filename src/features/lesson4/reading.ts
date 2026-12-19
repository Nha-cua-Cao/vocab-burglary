import type { MCQ, ReadingWriting } from '../../data/types';
import type { Evaluation } from '../../engine/gemini';
import { buildOptions } from '../lesson3/listening';
import type { RubricRowData } from '../grading/summary';

export type Phase4 = 'reading' | 'writing';

/** What phase 2 shows once it was graded; stored so a reload restores the result view. */
export type WritingResult = {
  method: 'ai' | 'model-only';
  evaluation: Evaluation | null;
  overallFeedback: string | null;
  rubric: RubricRowData[] | null;
  tips: string[];
  improvedVersion: string | null;
  modelAnswer: string;
  /** Attempts left after the whole-lesson attempt was stored; null in review mode. */
  attemptsLeft: number | null;
};

/** Lesson-4 draft (`drafts.state`): phase, shuffled MCQ order, picks, the typed text and the stored result. */
export type L4Draft = {
  phase: Phase4;
  startedAt: string;
  reading: { order: Record<string, string[]>; picks: Record<string, string>; submitted: boolean };
  writing: { text: string; result: WritingResult | null };
};

export function initialDraft(rw: ReadingWriting, rng: () => number = Math.random): L4Draft {
  return {
    phase: 'reading',
    startedAt: new Date().toISOString(),
    reading: {
      order: Object.fromEntries(rw.comprehension.questions.map(q => [q.id, buildOptions(q, rng)])),
      picks: {},
      submitted: false,
    },
    writing: { text: '', result: null },
  };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);

function parseResult(r: unknown): WritingResult | null {
  if (!isRecord(r)) return null;
  if (r.method !== 'ai' && r.method !== 'model-only') return null;
  if (r.attemptsLeft !== null && typeof r.attemptsLeft !== 'number') return null;
  return {
    method: r.method,
    evaluation: isRecord(r.evaluation) ? (r.evaluation as unknown as Evaluation) : null,
    overallFeedback: typeof r.overallFeedback === 'string' ? r.overallFeedback : null,
    rubric: Array.isArray(r.rubric) ? (r.rubric as RubricRowData[]) : null,
    tips: strings(r.tips),
    improvedVersion: typeof r.improvedVersion === 'string' ? r.improvedVersion : null,
    modelAnswer: typeof r.modelAnswer === 'string' ? r.modelAnswer : '',
    attemptsLeft: r.attemptsLeft as number | null,
  };
}

/** Reads a stored draft defensively; anything invalid falls back to the fresh value (option order is kept when valid). */
export function normalizeDraft(state: Record<string, unknown> | undefined, rw: ReadingWriting, rng: () => number = Math.random): L4Draft {
  const base = initialDraft(rw, rng);
  if (!state) return base;
  const r = isRecord(state.reading) ? state.reading : {};
  const order = { ...base.reading.order };
  const picks: Record<string, string> = {};
  for (const q of rw.comprehension.questions) {
    const valid = [q.answer, ...q.distractors];
    const stored = isRecord(r.order) ? r.order[q.id] : undefined;
    if (Array.isArray(stored) && stored.length === valid.length && valid.every(o => stored.includes(o))) order[q.id] = stored as string[];
    const pick = isRecord(r.picks) ? r.picks[q.id] : undefined;
    if (typeof pick === 'string' && valid.includes(pick)) picks[q.id] = pick;
  }
  const w = isRecord(state.writing) ? state.writing : {};
  return {
    phase: state.phase === 'writing' ? 'writing' : 'reading',
    startedAt: typeof state.startedAt === 'string' ? state.startedAt : base.startedAt,
    reading: { order, picks, submitted: r.submitted === true },
    writing: { text: typeof w.text === 'string' ? w.text : '', result: parseResult(w.result) },
  };
}

export const countWrong = (questions: readonly MCQ[], picks: Readonly<Record<string, string>>): number =>
  questions.filter(q => picks[q.id] !== q.answer).length;

/** Number of whitespace-separated words. */
export function countWords(text: string): number {
  const trimmed = text.trim();
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length;
}

/** 'ok' inside the range (or when there is no range), otherwise 'low' / 'high'. */
export function wordCountState(count: number, range?: { min: number; max: number }): 'ok' | 'low' | 'high' {
  if (!range) return 'ok';
  if (count < range.min) return 'low';
  if (count > range.max) return 'high';
  return 'ok';
}
