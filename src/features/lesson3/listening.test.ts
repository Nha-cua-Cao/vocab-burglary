import { describe, expect, it } from 'vitest';
import type { ListeningSpeaking } from '../../data/types';
import { buildOptions, collectBlanks, countWrongMcq, gradeBlanks, initialDraft, isGoodObjective, normalizeDraft } from './listening';

const ls = {
  script: [
    { id: 'l1', speaker: 'A', text: 'We should [[b|wind down|unwind]] now.' },
    { id: 'l2', speaker: 'B', text: 'Plain line.' },
    { id: 'l3', speaker: 'A', text: 'It is [[b|fine]], and [[b|good]].' },
  ],
  dictation: { instructions: '', maxPlays: 2 },
  speaking: { partnerTurns: [{}, {}, {}], rubric: [] },
  comprehension: {
    instructions: '',
    maxPlays: 2,
    questions: [
      { id: 'q1', question: '?', answer: 'a', distractors: ['b', 'c', 'd'], explanation: '' },
      { id: 'q2', question: '?', answer: 'x', distractors: ['y', 'z', 'w'], explanation: '' },
    ],
  },
} as unknown as ListeningSpeaking;

describe('blanks', () => {
  it('collects blanks in order with global line offsets', () => {
    const { blanks, offsets } = collectBlanks(ls.script);
    expect(blanks.map(b => b.answer)).toEqual(['wind down', 'fine', 'good']);
    expect(offsets).toEqual([0, 1, 1]);
  });
  it('grades ignoring case/punctuation and accepting alternatives; empty is wrong', () => {
    const { blanks } = collectBlanks(ls.script);
    expect(gradeBlanks(blanks, ['Unwind!', 'FINE', ''])).toEqual([true, true, false]);
  });
  it('objective threshold: fewer than 2 wrong is good', () => {
    expect(isGoodObjective(1)).toBe(true);
    expect(isGoodObjective(2)).toBe(false);
  });
});

describe('options and draft', () => {
  it('builds 4 shuffled options containing the answer', () => {
    const o = buildOptions(ls.comprehension.questions[0]!);
    expect([...o].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('starts in the dictation phase with zero plays', () => {
    const d = initialDraft(ls);
    expect(d.phase).toBe('dictation');
    expect(d.dictation.values).toHaveLength(3);
    expect(d.dictation.plays).toBe(0);
    expect(Object.keys(d.comprehension.order)).toEqual(['q1', 'q2']);
  });

  it('resumes the stored phase, remaining plays, answers and option order', () => {
    const stored = {
      phase: 'comprehension',
      dictation: { plays: 2, values: ['a', 'b', 'c'], submitted: true },
      comprehension: { plays: 1, order: { q1: ['d', 'c', 'b', 'a'] }, picks: { q1: 'a', q2: 'nope' }, submitted: false },
      noAudio: true,
    };
    const d = normalizeDraft(stored, ls);
    expect(d.phase).toBe('comprehension');
    expect(d.dictation).toEqual({ plays: 2, values: ['a', 'b', 'c'], submitted: true });
    expect(d.comprehension.plays).toBe(1);
    expect(d.comprehension.order.q1).toEqual(['d', 'c', 'b', 'a']);
    expect(d.comprehension.order.q2).toHaveLength(4);
    expect(d.comprehension.picks).toEqual({ q1: 'a' });
    expect(d.noAudio).toBe(true);
  });

  it('clamps plays and discards a corrupt option order', () => {
    const d = normalizeDraft({ dictation: { plays: 99 }, comprehension: { order: { q1: ['a', 'a', 'a', 'a'] } } }, ls);
    expect(d.dictation.plays).toBe(2);
    expect([...(d.comprehension.order.q1 ?? [])].sort()).toEqual(['a', 'b', 'c', 'd']);
  });

  it('counts wrong MCQ answers (unanswered = wrong)', () => {
    expect(countWrongMcq(ls.comprehension.questions, { q1: 'a', q2: 'y' })).toBe(1);
    expect(countWrongMcq(ls.comprehension.questions, {})).toBe(2);
  });
});
