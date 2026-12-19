import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { ReadingWriting } from '../../data/types';
import { buildRubricGradingRequest } from '../../engine/gemini';
import { countWords, countWrong, initialDraft, normalizeDraft, wordCountState } from './reading';

const rw = JSON.parse(
  readFileSync('public/data/courses/en-vi-b1-work-life/units/u01/reading-writing.json', 'utf8'),
) as ReadingWriting;

describe('lesson 4 draft', () => {
  it('builds a shuffled 4-option order per question', () => {
    const d = initialDraft(rw);
    for (const q of rw.comprehension.questions) {
      expect([...(d.reading.order[q.id] ?? [])].sort()).toEqual([q.answer, ...q.distractors].sort());
    }
    expect(d.phase).toBe('reading');
  });

  it('round-trips a stored draft and keeps the option order, picks and text', () => {
    const d = initialDraft(rw);
    const q = rw.comprehension.questions[0]!;
    d.phase = 'writing';
    d.reading.picks[q.id] = q.answer;
    d.reading.submitted = true;
    d.writing.text = 'Hello world';
    const back = normalizeDraft(JSON.parse(JSON.stringify(d)) as Record<string, unknown>, rw);
    expect(back).toEqual(d);
  });

  it('falls back on invalid data', () => {
    const q = rw.comprehension.questions[0]!;
    const back = normalizeDraft(
      { phase: 'x', reading: { order: { [q.id]: ['a'] }, picks: { [q.id]: 'nope' } }, writing: { text: 5, result: { method: 'zzz' } } },
      rw,
    );
    expect(back.phase).toBe('reading');
    expect(back.reading.picks).toEqual({});
    expect(back.reading.order[q.id]).toHaveLength(4);
    expect(back.writing).toEqual({ text: '', result: null });
  });

  it('counts wrong answers', () => {
    const q = rw.comprehension.questions;
    expect(countWrong(q, {})).toBe(q.length);
    expect(countWrong(q, Object.fromEntries(q.map(x => [x.id, x.answer])))).toBe(0);
  });
});

describe('word count', () => {
  it('counts words', () => {
    expect(countWords('')).toBe(0);
    expect(countWords('  one   two\nthree ')).toBe(3);
  });
  it('classifies against the range', () => {
    const r = { min: 10, max: 20 };
    expect(wordCountState(9, r)).toBe('low');
    expect(wordCountState(10, r)).toBe('ok');
    expect(wordCountState(20, r)).toBe('ok');
    expect(wordCountState(21, r)).toBe('high');
    expect(wordCountState(500)).toBe('ok');
  });
});

describe('writing grading prompt', () => {
  it('contains every aiCheck and the word-count range', () => {
    const body = buildRubricGradingRequest({
      course: {
        targetLanguage: { name: 'English' },
        learnerLanguage: { name: 'Tiếng Việt' },
        level: { from: 'B1', to: 'B2' },
      },
      kind: 'writing',
      task: rw.writing,
      grammar: [],
      submission: { text: 'My text' },
    });
    const text = body.contents[0]!.parts[0]!.text;
    for (const r of rw.writing.rubric) expect(text).toContain(JSON.stringify(r.aiCheck).slice(1, -1));
    expect(rw.writing.wordCount).toBeDefined();
    expect(text).toContain(String(rw.writing.wordCount!.min));
    expect(text).toContain(String(rw.writing.wordCount!.max));
  });
});
