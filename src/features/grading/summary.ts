import type { ExerciseGradingResult, RubricGradingResult } from '../../engine/gemini';

/** One per-item card of a lesson-2 result. */
export interface ItemCardData {
  id: string;
  prompt: string;
  learnerAnswer: string;
  modelAnswer: string;
  /** Undefined when the answer was only compared with the model answer. */
  acceptable?: boolean;
  /** True when the verdict comes from the automatic check (compare-only mode), not from the AI. */
  auto?: boolean;
  correctedAnswer?: string;
  feedback?: string;
}

/** One row of the rubric checklist of a speaking/writing result. */
export interface RubricRowData {
  id: string;
  criterion: string;
  passed?: boolean;
  evidence?: string;
  feedback?: string;
}

export function exerciseCards(
  items: ReadonlyArray<{ id: string; prompt: string; answer: string }>,
  answers: Readonly<Record<string, string>>,
  result?: ExerciseGradingResult,
): ItemCardData[] {
  const byId = new Map((result?.items ?? []).map(r => [r.id, r]));
  return items.map(x => {
    const ai = byId.get(x.id);
    return {
      id: x.id,
      prompt: x.prompt,
      learnerAnswer: (answers[x.id] ?? '').trim(),
      modelAnswer: x.answer,
      ...(ai ? { acceptable: ai.acceptable, correctedAnswer: ai.correctedAnswer, feedback: ai.feedback } : {}),
    };
  });
}

export function rubricRows(
  rubric: ReadonlyArray<{ id: string; criterion?: string; aiCheck: string }>,
  result?: RubricGradingResult,
): RubricRowData[] {
  const byId = new Map((result?.rubric ?? []).map(r => [r.id, r]));
  return rubric.map(r => {
    const ai = byId.get(r.id);
    return {
      id: r.id,
      criterion: r.criterion ?? r.aiCheck,
      ...(ai ? { passed: ai.passed, evidence: ai.evidence, feedback: ai.feedback } : {}),
    };
  });
}

/** Fraction of the score ring to fill, in [0, 1]. */
export const ringFraction = (score: number, total: number): number => (total > 0 ? Math.min(1, Math.max(0, score / total)) : 0);
