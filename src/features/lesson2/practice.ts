import { isAnswerCorrect } from '../../data/markup';
import type { ExerciseItem, ExerciseType } from '../../data/types';
import type { Evaluation, ExerciseGradingResult } from '../../engine/gemini';
import { exerciseCards, type ItemCardData } from '../grading/summary';

/** What is shown after a submission; persisted in the draft so a reload restores the result view. */
export type StoredResult = {
  method: 'ai' | 'model-only';
  evaluation: Evaluation | null;
  overallFeedback: string | null;
  cards: ItemCardData[];
  /** Attempts left after this submission; null in review mode. */
  attemptsLeft: number | null;
};

/** Lesson-2 draft (`drafts.state`): the selected items, the typed answers and, once submitted, the result. */
export type PracticeDraft = {
  exerciseIds: string[];
  answers: Record<string, string>;
  attemptNo: number;
  startedAt: string;
  result: StoredResult | null;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

function parseResult(v: unknown): StoredResult | null {
  if (!isRecord(v)) return null;
  if (v.method !== 'ai' && v.method !== 'model-only') return null;
  if (!Array.isArray(v.cards)) return null;
  if (v.attemptsLeft !== null && typeof v.attemptsLeft !== 'number') return null;
  return {
    method: v.method,
    evaluation: isRecord(v.evaluation) ? (v.evaluation as unknown as Evaluation) : null,
    overallFeedback: typeof v.overallFeedback === 'string' ? v.overallFeedback : null,
    cards: v.cards as ItemCardData[],
    attemptsLeft: v.attemptsLeft,
  };
}

/** Validates a stored draft against the current exercise file. Returns null when it cannot be reused. */
export function parseDraft(state: Record<string, unknown> | undefined, byId: ReadonlyMap<string, ExerciseItem>): PracticeDraft | null {
  if (!state) return null;
  const ids = state.exerciseIds;
  if (!Array.isArray(ids) || ids.length === 0 || !ids.every((id): id is string => typeof id === 'string' && byId.has(id))) return null;
  if (typeof state.attemptNo !== 'number' || !Number.isInteger(state.attemptNo) || state.attemptNo < 1) return null;
  if (typeof state.startedAt !== 'string') return null;

  const answers: Record<string, string> = {};
  if (isRecord(state.answers)) {
    for (const id of ids) {
      const a = state.answers[id];
      if (typeof a === 'string') answers[id] = a;
    }
  }
  return { exerciseIds: ids, answers, attemptNo: state.attemptNo, startedAt: state.startedAt, result: parseResult(state.result) };
}

export const countAnswered = (items: ReadonlyArray<{ id: string }>, answers: Readonly<Record<string, string>>): number =>
  items.filter(i => (answers[i.id] ?? '').trim() !== '').length;

export interface Section {
  type: ExerciseType;
  items: ExerciseItem[];
}

/** Groups the selected items into sections following `typeOrder`; empty sections are dropped. */
export function groupByType(items: ReadonlyArray<ExerciseItem>, typeOrder: ReadonlyArray<ExerciseType>): Section[] {
  return typeOrder.map(type => ({ type, items: items.filter(i => i.type === type) })).filter(s => s.items.length > 0);
}

export const isFillType = (type: ExerciseType): boolean => type === 'fill-vocab' || type === 'fill-grammar';

/**
 * "Compare with the model answer only": fill-in items are checked automatically, translations are shown
 * side by side without a verdict (`acceptable` stays undefined / null).
 */
export function compareOnly(
  items: ReadonlyArray<ExerciseItem>,
  answers: Readonly<Record<string, string>>,
): { cards: ItemCardData[]; acceptable: Record<string, boolean | null> } {
  const acceptable: Record<string, boolean | null> = {};
  const cards = exerciseCards(items, answers).map((card, i) => {
    const item = items[i] as ExerciseItem;
    if (!isFillType(item.type)) {
      acceptable[item.id] = null;
      return card;
    }
    const input = (answers[item.id] ?? '').trim();
    const ok = input !== '' && isAnswerCorrect(input, item.answer, item.acceptedAnswers);
    acceptable[item.id] = ok;
    return { ...card, acceptable: ok, auto: true };
  });
  return { cards, acceptable };
}

/** AI result: acceptable flag per item (missing from the AI answer = not acceptable). */
export function aiAcceptable(items: ReadonlyArray<ExerciseItem>, raw: ExerciseGradingResult): Record<string, boolean> {
  const byId = new Map(raw.items.map(r => [r.id, r.acceptable === true]));
  return Object.fromEntries(items.map(i => [i.id, byId.get(i.id) ?? false]));
}
