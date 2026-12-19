/**
 * gemini-grading.js — builds DYNAMIC Gemini prompts from master data and evaluates results
 * (reference implementation; no network code except `callGemini`).
 *
 * Pass rules agreed with the product owner:
 *   - With rubric (speaking, writing): good  ⇔ passedRubricItems / totalRubricItems ≥ 0.6
 *   - Without rubric (lesson 2):       good  ⇔ acceptableAnswers / totalQuestions ≥ 0.6
 */
import { toPlainText } from './markup.js';

const T = { OBJECT: 'OBJECT', ARRAY: 'ARRAY', STRING: 'STRING', BOOLEAN: 'BOOLEAN', NUMBER: 'NUMBER' };

/* ------------------------------------------------------------------ */
/* Lesson 2 — exercise grading                                          */
/* ------------------------------------------------------------------ */
export function buildExerciseGradingRequest({ course, items, answers, temperature = 0.2 }) {
  const target = course.targetLanguage.englishName ?? course.targetLanguage.name;
  const learner = course.learnerLanguage.englishName ?? course.learnerLanguage.name;
  const system = [
    `You are a supportive but precise ${target} teacher grading a ${course.level.from}→${course.level.to} learner whose first language is ${learner}.`,
    `Write ALL feedback in ${learner}. Keep each feedback to 1–2 short sentences.`,
    'Grading policy:',
    '- "acceptable" = the answer conveys the meaning correctly AND is grammatically correct; minor punctuation/capitalisation differences are fine.',
    '- Translations do not need to match the model answer word-for-word; accept any natural, accurate translation.',
    '- Fill-in items: the learner answer must fit the blank grammatically and match the intended meaning; contractions are equivalent to full forms.',
    '- Empty answers are not acceptable.',
    '- Always provide a corrected version (the learner answer minimally fixed, or the model answer if it was empty).',
    'Return ONLY JSON that matches the response schema.',
  ].join('\n');

  const typeLabel = {
    'translate-to-learner': `Translate from ${target} into ${learner}`,
    'fill-vocab': 'Fill the blank with the correct form of the given word',
    'fill-grammar': 'Fill the blank with the correct grammatical form',
    'translate-to-target': `Translate from ${learner} into ${target}`,
  };
  const payload = items.map(x => ({
    id: x.id,
    task: typeLabel[x.type],
    prompt: x.prompt,
    hint: x.hint ?? undefined,
    modelAnswer: x.answer,
    otherAcceptedAnswers: x.acceptedAnswers?.length ? x.acceptedAnswers : undefined,
    learnerAnswer: (answers[x.id] ?? '').trim(),
  }));

  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: `Grade these ${items.length} items:\n${JSON.stringify(payload, null, 2)}` }] }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema: {
        type: T.OBJECT,
        properties: {
          items: {
            type: T.ARRAY,
            items: {
              type: T.OBJECT,
              properties: {
                id: { type: T.STRING },
                acceptable: { type: T.BOOLEAN },
                feedback: { type: T.STRING },
                correctedAnswer: { type: T.STRING },
              },
              required: ['id', 'acceptable', 'feedback', 'correctedAnswer'],
            },
          },
          overallFeedback: { type: T.STRING },
        },
        required: ['items', 'overallFeedback'],
      },
    },
  };
}

export function evaluateExerciseResult(result, items, goodRatio = 0.6) {
  const byId = new Map(result.items.map(r => [r.id, r]));
  const score = items.filter(x => byId.get(x.id)?.acceptable).length;
  return { score, total: items.length, good: score / items.length >= goodRatio };
}

/* ------------------------------------------------------------------ */
/* Lesson 3 (speaking) and Lesson 4 (writing) — rubric grading           */
/* ------------------------------------------------------------------ */
/**
 * @param kind 'speaking' | 'writing'
 * @param task  ls.speaking or rw.writing
 * @param submission
 *   writing:            { text }
 *   speaking monologue: { transcript }
 *   speaking dialogue:  { turns: [{ partner: string, learner: string }] }
 * @param grammar  unit grammar items (to resolve rubric grammarId → title)
 */
export function buildRubricGradingRequest({ course, kind, task, submission, grammar, mode, temperature = 0.2 }) {
  const target = course.targetLanguage.englishName ?? course.targetLanguage.name;
  const learner = course.learnerLanguage.englishName ?? course.learnerLanguage.name;
  const gTitle = new Map(grammar.map(g => [g.id, g.title]));

  const rubric = task.rubric.map(r => ({
    id: r.id,
    check: r.aiCheck,
    ...(r.grammarId ? { targetGrammar: gTitle.get(r.grammarId) } : {}),
  }));

  const isSpeech = kind === 'speaking';
  const system = [
    `You are an experienced ${target} teacher assessing a ${course.level.from}→${course.level.to} learner whose first language is ${learner}.`,
    `Write ALL feedback in ${learner}, warm and specific, quoting the learner's own words as evidence.`,
    'Evaluate the submission STRICTLY against each rubric item; mark passed=true only when the evidence is clearly present.',
    isSpeech
      ? 'The learner text is an automatic speech-recognition transcript: ignore punctuation, capitalisation and obvious recognition errors; judge spoken grammar and content.'
      : 'Judge the written text as submitted (spelling and punctuation count).',
    'Also give 1–3 concrete improvement tips and an improved version of the learner text that keeps their ideas.',
    'Return ONLY JSON that matches the response schema.',
  ].join('\n');

  const context = {
    format: task.format,
    taskForLearner: task.prompt,
    ...(task.requirements ? { requirements: task.requirements } : {}),
    ...(task.wordCount ? { wordCount: task.wordCount } : {}),
    ...(mode === 'dialogue' ? { learnerRole: task.userRole } : {}),
    rubric,
    referenceModel: mode === 'dialogue'
      ? task.partnerTurns.map(t => ({ partner: t.text, modelResponse: t.modelResponse }))
      : (task.modelAnswer ?? null),
    submission: mode === 'dialogue' ? submission.turns : (submission.text ?? submission.transcript),
  };

  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: `Assess this ${kind} task:\n${JSON.stringify(context, null, 2)}` }] }],
    generationConfig: {
      temperature,
      responseMimeType: 'application/json',
      responseSchema: {
        type: T.OBJECT,
        properties: {
          rubric: {
            type: T.ARRAY,
            items: {
              type: T.OBJECT,
              properties: {
                id: { type: T.STRING },
                passed: { type: T.BOOLEAN },
                evidence: { type: T.STRING },
                feedback: { type: T.STRING },
              },
              required: ['id', 'passed', 'evidence', 'feedback'],
            },
          },
          overallFeedback: { type: T.STRING },
          tips: { type: T.ARRAY, items: { type: T.STRING } },
          improvedVersion: { type: T.STRING },
        },
        required: ['rubric', 'overallFeedback', 'tips', 'improvedVersion'],
      },
    },
  };
}

export function evaluateRubricResult(result, rubric, goodRatio = 0.6) {
  const byId = new Map(result.rubric.map(r => [r.id, r]));
  const totalWeight = rubric.reduce((s, r) => s + (r.weight ?? 1), 0);
  const passedWeight = rubric.reduce((s, r) => s + (byId.get(r.id)?.passed ? (r.weight ?? 1) : 0), 0);
  const passed = rubric.filter(r => byId.get(r.id)?.passed).length;
  return { score: passed, total: rubric.length, good: passedWeight / totalWeight >= goodRatio };
}

/* ------------------------------------------------------------------ */
/* Transport                                                            */
/* ------------------------------------------------------------------ */
export class GeminiError extends Error {
  constructor(message, { status, kind }) { super(message); this.status = status; this.kind = kind; }
}

/**
 * Calls Gemini with model fallback. kind: 'auth' | 'quota' | 'model' | 'network' | 'parse' | 'other'.
 * On 404 (model unavailable for this key) the next model in `models` is tried.
 */
export async function callGemini({ apiKey, models, endpoint, body, timeoutMs = 45000, fetchImpl = fetch }) {
  let lastError;
  for (const model of models) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetchImpl(endpoint.replace('{model}', model), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (!res.ok) {
        const msg = (await res.json().catch(() => ({})))?.error?.message ?? res.statusText;
        const kind = res.status === 400 && /api key/i.test(msg) ? 'auth'
          : res.status === 401 || res.status === 403 ? 'auth'
          : res.status === 429 ? 'quota'
          : res.status === 404 ? 'model' : 'other';
        lastError = new GeminiError(msg, { status: res.status, kind });
        if (kind === 'model') continue;           // try next model
        throw lastError;
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map(p => p.text ?? '').join('') ?? '';
      try { return { model, result: JSON.parse(text) }; }
      catch { throw new GeminiError('Invalid JSON from model', { status: 200, kind: 'parse' }); }
    } catch (e) {
      if (e instanceof GeminiError) throw e;
      throw new GeminiError(e.name === 'AbortError' ? 'Timeout' : e.message, { status: 0, kind: 'network' });
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError ?? new GeminiError('No model available', { status: 404, kind: 'model' });
}

export const plainScript = lines => lines.map(l => toPlainText(l.text)).join('\n');
