import { isAnswerCorrect, parseMarkup } from '../../data/markup';
import type { ListeningSpeaking, MCQ, ScriptLine } from '../../data/types';
import type { Evaluation } from '../../engine/gemini';
import { shuffled } from '../lesson1/deck';
import type { ItemCardData, RubricRowData } from '../grading/summary';

export type Phase = 'dictation' | 'comprehension' | 'speaking';

/** What phase 2 shows after it was finalised; stored so a reload restores the result view. */
export type SpeakingResult = {
  method: 'ai' | 'model-only' | 'skipped';
  evaluation: Evaluation | null;
  overallFeedback: string | null;
  rubric: RubricRowData[] | null;
  tips: string[];
  improvedVersion: string | null;
  modelAnswer: string | null;
  cards: ItemCardData[] | null;
  /** Attempts left after the whole-lesson attempt was stored; null in review mode. */
  attemptsLeft: number | null;
};

export type SpeakingDraft = {
  /** Monologue transcript. */
  transcript: string;
  /** Dialogue: the learner transcript of each revealed partner turn. */
  learner: string[];
  /** Dialogue: number of partner turns shown so far. */
  revealed: number;
  /** null = use the default from settings. */
  autoContinue: boolean | null;
  result: SpeakingResult | null;
};

/** Lesson-3 draft (`drafts.state`): the phase, plays used per phase, answers and the shuffled MCQ option order. */
export type L3Draft = {
  phase: Phase;
  startedAt: string;
  dictation: { plays: number; values: string[]; submitted: boolean };
  comprehension: { plays: number; order: Record<string, string[]>; picks: Record<string, string>; submitted: boolean };
  speaking: SpeakingDraft;
  /** True when speech synthesis was unavailable; copied into the attempt as `noAudio`. */
  noAudio: boolean;
};

export interface BlankSpec {
  answer: string;
  alternatives: string[];
}

/** All dictation blanks of the script, in reading order, plus the global index of the first blank of each line. */
export function collectBlanks(script: readonly ScriptLine[]): { blanks: BlankSpec[]; offsets: number[] } {
  const blanks: BlankSpec[] = [];
  const offsets: number[] = [];
  for (const line of script) {
    offsets.push(blanks.length);
    for (const tok of parseMarkup(line.text)) {
      if (tok.type === 'b') blanks.push({ answer: tok.text, alternatives: tok.alternatives ?? [] });
    }
  }
  return { blanks, offsets };
}

export const gradeBlanks = (blanks: readonly BlankSpec[], values: readonly string[]): boolean[] =>
  blanks.map((b, i) => {
    const v = (values[i] ?? '').trim();
    return v !== '' && isAnswerCorrect(v, b.answer, b.alternatives);
  });

/** Objective parts are good when fewer than 2 answers are wrong. */
export const isGoodObjective = (wrong: number): boolean => wrong < 2;

/** The 4 options of an MCQ (answer + 3 distractors), shuffled with Fisher–Yates. */
export const buildOptions = (q: MCQ, rng: () => number = Math.random): string[] => shuffled([q.answer, ...q.distractors], rng);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const plays = (v: unknown, max: number): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0);

export function initialDraft(ls: ListeningSpeaking, rng: () => number = Math.random): L3Draft {
  const { blanks } = collectBlanks(ls.script);
  return {
    phase: 'dictation',
    startedAt: new Date().toISOString(),
    dictation: { plays: 0, values: blanks.map(() => ''), submitted: false },
    comprehension: {
      plays: 0,
      order: Object.fromEntries(ls.comprehension.questions.map(q => [q.id, buildOptions(q, rng)])),
      picks: {},
      submitted: false,
    },
    speaking: { transcript: '', learner: [], revealed: 0, autoContinue: null, result: null },
    noAudio: false,
  };
}

function parseSpeaking(v: unknown, partnerTurns: number): SpeakingDraft {
  const base: SpeakingDraft = { transcript: '', learner: [], revealed: 0, autoContinue: null, result: null };
  if (!isRecord(v)) return base;
  const learner = Array.isArray(v.learner) ? v.learner.filter((x): x is string => typeof x === 'string').slice(0, partnerTurns) : [];
  const revealed = typeof v.revealed === 'number' && Number.isFinite(v.revealed) ? Math.min(partnerTurns, Math.max(learner.length, Math.floor(v.revealed))) : learner.length;
  const r = v.result;
  const result =
    isRecord(r) && (r.method === 'ai' || r.method === 'model-only' || r.method === 'skipped') && (r.attemptsLeft === null || typeof r.attemptsLeft === 'number')
      ? ({
          method: r.method,
          evaluation: isRecord(r.evaluation) ? (r.evaluation as unknown as Evaluation) : null,
          overallFeedback: typeof r.overallFeedback === 'string' ? r.overallFeedback : null,
          rubric: Array.isArray(r.rubric) ? (r.rubric as RubricRowData[]) : null,
          tips: Array.isArray(r.tips) ? r.tips.filter((x): x is string => typeof x === 'string') : [],
          improvedVersion: typeof r.improvedVersion === 'string' ? r.improvedVersion : null,
          modelAnswer: typeof r.modelAnswer === 'string' ? r.modelAnswer : null,
          cards: Array.isArray(r.cards) ? (r.cards as ItemCardData[]) : null,
          attemptsLeft: r.attemptsLeft as number | null,
        } satisfies SpeakingResult)
      : null;
  return {
    transcript: typeof v.transcript === 'string' ? v.transcript : '',
    learner,
    revealed,
    autoContinue: typeof v.autoContinue === 'boolean' ? v.autoContinue : null,
    result,
  };
}

/** Reads a stored draft defensively; anything invalid falls back to the fresh value (option order is kept when valid). */
export function normalizeDraft(state: Record<string, unknown> | undefined, ls: ListeningSpeaking, rng: () => number = Math.random): L3Draft {
  const base = initialDraft(ls, rng);
  if (!state) return base;
  const phase: Phase = state.phase === 'comprehension' || state.phase === 'speaking' ? state.phase : 'dictation';

  const d = isRecord(state.dictation) ? state.dictation : {};
  const values = Array.isArray(d.values) ? base.dictation.values.map((_, i) => (typeof d.values[i] === 'string' ? (d.values[i] as string) : '')) : base.dictation.values;

  const c = isRecord(state.comprehension) ? state.comprehension : {};
  const order = { ...base.comprehension.order };
  const picks: Record<string, string> = {};
  for (const q of ls.comprehension.questions) {
    const stored = isRecord(c.order) ? c.order[q.id] : undefined;
    const valid = [q.answer, ...q.distractors];
    if (Array.isArray(stored) && stored.length === valid.length && valid.every(o => stored.includes(o))) order[q.id] = stored as string[];
    const pick = isRecord(c.picks) ? c.picks[q.id] : undefined;
    if (typeof pick === 'string' && valid.includes(pick)) picks[q.id] = pick;
  }

  return {
    phase,
    startedAt: typeof state.startedAt === 'string' ? state.startedAt : base.startedAt,
    speaking: parseSpeaking(state.speaking, ls.speaking.partnerTurns?.length ?? 0),
    dictation: {
      plays: plays(d.plays, ls.dictation.maxPlays),
      values,
      submitted: d.submitted === true,
    },
    comprehension: {
      plays: plays(c.plays, ls.comprehension.maxPlays),
      order,
      picks,
      submitted: c.submitted === true,
    },
    noAudio: state.noAudio === true,
  };
}

export const countWrongMcq = (questions: readonly MCQ[], picks: Readonly<Record<string, string>>): number =>
  questions.filter(q => picks[q.id] !== q.answer).length;
