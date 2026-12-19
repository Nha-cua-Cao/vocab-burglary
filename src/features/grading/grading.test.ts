import { describe, expect, it } from 'vitest';
import { callGemini, friendlyErrorKey, GeminiError, orderModels, type GeminiRequestBody } from '../../engine/gemini';
import { exerciseCards, ringFraction, rubricRows } from './summary';

describe('orderModels', () => {
  it('puts the saved model first and keeps the rest in order', () => {
    expect(orderModels('b', ['a', 'b', 'c'])).toEqual(['b', 'a', 'c']);
  });
  it('uses the configured order without a saved model', () => {
    expect(orderModels(null, ['a', 'b'])).toEqual(['a', 'b']);
    expect(orderModels('  ', ['a'])).toEqual(['a']);
  });
  it('keeps a saved model that is no longer configured', () => {
    expect(orderModels('old', ['a'])).toEqual(['old', 'a']);
  });
});

describe('friendlyErrorKey', () => {
  it('maps every kind', () => {
    expect(friendlyErrorKey('auth')).toBe('ai.error.auth');
    expect(friendlyErrorKey('quota')).toBe('ai.error.quota');
    expect(friendlyErrorKey('network')).toBe('ai.error.network');
    expect(friendlyErrorKey('model')).toBe('ai.error.model');
    expect(friendlyErrorKey('parse')).toBe('ai.error.parse');
    expect(friendlyErrorKey('other')).toBe('ai.error.other');
  });
});

describe('callGemini through the grading flow settings', () => {
  const body: GeminiRequestBody = { systemInstruction: { parts: [] }, contents: [], generationConfig: {} };
  const json = (status: number, data: unknown) => new Response(JSON.stringify(data), { status });

  it('404 on the first model then 200 records the second model, key only in the header', async () => {
    const seen: Array<{ url: string; headers: Record<string, string> }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.push({ url, headers: init.headers as Record<string, string> });
      return seen.length === 1
        ? json(404, { error: { message: 'not found' } })
        : json(200, { candidates: [{ content: { parts: [{ text: '{"ok":true}' }] } }] });
    }) as unknown as typeof fetch;
    const out = await callGemini({ apiKey: 'SECRET', models: ['m1', 'm2'], endpoint: 'https://x/{model}:go', body, fetchImpl });
    expect(out.model).toBe('m2');
    expect(seen[1]?.url).toBe('https://x/m2:go');
    expect(seen.every(s => !s.url.includes('SECRET'))).toBe(true);
    expect(seen[0]?.headers['x-goog-api-key']).toBe('SECRET');
  });

  it('a 400 "API key not valid" is an auth error that does not fall back', async () => {
    let calls = 0;
    const fetchImpl = (async () => {
      calls++;
      return json(400, { error: { message: 'API key not valid. Please pass a valid API key.' } });
    }) as unknown as typeof fetch;
    await expect(callGemini({ apiKey: 'k', models: ['m1', 'm2'], endpoint: 'https://x/{model}', body, fetchImpl })).rejects.toMatchObject({
      kind: 'auth',
    });
    expect(calls).toBe(1);
    expect(new GeminiError('x', { status: 0, kind: 'network' }).kind).toBe('network');
  });
});

describe('summary mappers', () => {
  const items = [
    { id: 'e1', prompt: 'p1', answer: 'a1' },
    { id: 'e2', prompt: 'p2', answer: 'a2' },
  ];
  it('exerciseCards merges AI verdicts and works without them', () => {
    const withAi = exerciseCards(items, { e1: ' mine ' }, { items: [{ id: 'e1', acceptable: true, feedback: 'f', correctedAnswer: 'c' }] });
    expect(withAi[0]).toMatchObject({ learnerAnswer: 'mine', modelAnswer: 'a1', acceptable: true, correctedAnswer: 'c' });
    expect(withAi[1]?.acceptable).toBeUndefined();
    expect(withAi[1]?.learnerAnswer).toBe('');
    expect(exerciseCards(items, {})[0]?.acceptable).toBeUndefined();
  });
  it('rubricRows falls back to aiCheck and merges verdicts', () => {
    const rows = rubricRows(
      [
        { id: 'r1', criterion: 'Uses past tense', aiCheck: 'x' },
        { id: 'r2', aiCheck: 'Greets politely' },
      ],
      { rubric: [{ id: 'r1', passed: false, evidence: 'ev', feedback: 'fb' }] },
    );
    expect(rows[0]).toMatchObject({ criterion: 'Uses past tense', passed: false, evidence: 'ev' });
    expect(rows[1]).toMatchObject({ criterion: 'Greets politely' });
    expect(rows[1]?.passed).toBeUndefined();
  });
  it('ringFraction is clamped', () => {
    expect(ringFraction(3, 4)).toBe(0.75);
    expect(ringFraction(5, 4)).toBe(1);
    expect(ringFraction(1, 0)).toBe(0);
  });
});
