import { describe, expect, it } from 'vitest';
import {
  GeminiError,
  buildExerciseGradingRequest,
  callGemini,
  evaluateExerciseResult,
  evaluateRubricResult,
  type GeminiRequestBody,
  type GradingCourse,
} from './gemini-grading';

const rubric = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id }));
const course: GradingCourse = {
  targetLanguage: { name: 'English', englishName: 'English' },
  learnerLanguage: { name: 'Tiếng Việt', englishName: 'Vietnamese' },
  level: { from: 'B1', to: 'B2' },
};
const body: GeminiRequestBody = { systemInstruction: { parts: [] }, contents: [], generationConfig: {} };

const okResponse = (payload: unknown): Response =>
  new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }] }), { status: 200 });

describe('gemini-grading evaluate', () => {
  it('rubric: 3 of 5 passes, 2 of 5 fails', () => {
    const pass = (n: number) => ({ rubric: rubric.slice(0, n).map(r => ({ id: r.id, passed: true })) });
    expect(evaluateRubricResult(pass(3), rubric)).toEqual({ score: 3, total: 5, good: true });
    expect(evaluateRubricResult(pass(2), rubric).good).toBe(false);
  });

  it('rubric: honours weights', () => {
    const weighted = [{ id: 'a', weight: 3 }, { id: 'b', weight: 1 }];
    expect(evaluateRubricResult({ rubric: [{ id: 'a', passed: true }] }, weighted).good).toBe(true);
    expect(evaluateRubricResult({ rubric: [{ id: 'b', passed: true }] }, weighted).good).toBe(false);
  });

  it('exercise: ratio of acceptable answers', () => {
    const items = rubric;
    const res = { items: items.slice(0, 3).map(i => ({ id: i.id, acceptable: true })) };
    expect(evaluateExerciseResult(res, items)).toEqual({ score: 3, total: 5, good: true });
    expect(evaluateExerciseResult({ items: [] }, items).good).toBe(false);
  });
});

describe('gemini-grading request', () => {
  it('builds an exercise request that uses learner/target names from the course', () => {
    const req = buildExerciseGradingRequest({
      course,
      items: [{ id: 'x1', type: 'fill-vocab', prompt: 'I _____ daily.', answer: 'commute', hint: null }],
      answers: { x1: ' commute ' },
    });
    const system = req.systemInstruction.parts[0]!.text;
    expect(system).toContain('English teacher');
    expect(system).toContain('Vietnamese');
    expect(req.contents[0]!.parts[0]!.text).toContain('"learnerAnswer": "commute"');
  });
});

describe('callGemini', () => {
  it('falls back to the next model on 404', async () => {
    const calls: string[] = [];
    const fetchImpl = (async (url: string) => {
      calls.push(url);
      return calls.length === 1 ? new Response('{}', { status: 404 }) : okResponse({ ok: true });
    }) as unknown as typeof fetch;
    const out = await callGemini({ apiKey: 'k', models: ['m1', 'm2'], endpoint: 'https://x/{model}', body, fetchImpl });
    expect(out).toEqual({ model: 'm2', result: { ok: true } });
    expect(calls).toEqual(['https://x/m1', 'https://x/m2']);
  });

  it('classifies auth and quota errors without falling back', async () => {
    const mk = (status: number) =>
      (async () => new Response(JSON.stringify({ error: { message: 'nope' } }), { status })) as unknown as typeof fetch;
    await expect(callGemini({ apiKey: 'k', models: ['a', 'b'], endpoint: '{model}', body, fetchImpl: mk(403) })).rejects.toMatchObject({ kind: 'auth' });
    await expect(callGemini({ apiKey: 'k', models: ['a', 'b'], endpoint: '{model}', body, fetchImpl: mk(429) })).rejects.toMatchObject({ kind: 'quota' });
  });

  it('reports model error when every model is 404', async () => {
    const fetchImpl = (async () => new Response('{}', { status: 404 })) as unknown as typeof fetch;
    await expect(callGemini({ apiKey: 'k', models: ['a'], endpoint: '{model}', body, fetchImpl })).rejects.toBeInstanceOf(GeminiError);
  });

  it('maps network failures and invalid JSON', async () => {
    const boom = (async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    await expect(callGemini({ apiKey: 'k', models: ['a'], endpoint: '{model}', body, fetchImpl: boom })).rejects.toMatchObject({ kind: 'network' });
    const bad = (async () =>
      new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'not json' }] } }] }), { status: 200 })) as unknown as typeof fetch;
    await expect(callGemini({ apiKey: 'k', models: ['a'], endpoint: '{model}', body, fetchImpl: bad })).rejects.toMatchObject({ kind: 'parse' });
  });
});
