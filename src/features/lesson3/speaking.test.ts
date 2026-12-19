import { describe, expect, it } from 'vitest';
import type { PartnerTurn } from '../../data/types';
import { buildRubricGradingRequest } from '../../engine/gemini';
import { joinResults, mapAsrError, asrErrorKey } from '../../speech/asr';
import type { SpeakingDraft } from './listening';
import { buildSubmission, dialogueCards, dialogueComplete, monologueComplete, rewindTo, setLearnerTurn } from './speaking';

const turns = [
  { id: 't1', text: 'Hello [[w|there]]', modelResponse: 'Hi' },
  { id: 't2', text: 'How are you?', modelResponse: 'Fine' },
  { id: 't3', text: 'Bye', modelResponse: 'See you' },
] as PartnerTurn[];

describe('dialogue state', () => {
  it('re-recording turn 0 after turn 2 deletes turns 1–2 (and partner turns) at once', () => {
    const s: SpeakingDraft = { transcript: '', learner: ['a', 'b', 'c'], revealed: 3, autoContinue: true, result: null };
    const { next, cleared } = rewindTo(s, 0);
    expect(cleared).toBe(true);
    expect(next.learner).toEqual(['a']); // the old text stays until the new one arrives
    expect(next.revealed).toBe(1);
    // the new transcript overwrites turn 0 and drops anything after it
    expect(setLearnerTurn(['a', 'b', 'c'], 0, 'new')).toEqual(['new']);
  });

  it('re-recording the latest turn clears nothing', () => {
    const s: SpeakingDraft = { transcript: '', learner: ['a'], revealed: 1, autoContinue: false, result: null };
    expect(rewindTo(s, 0).cleared).toBe(false);
  });

  it('pads missing earlier transcripts', () => {
    expect(setLearnerTurn([], 1, 'x')).toEqual(['', 'x']);
  });

  it('submit needs every partner turn to have a transcript', () => {
    expect(dialogueComplete(3, ['a', 'b'])).toBe(false);
    expect(dialogueComplete(3, ['a', ' ', 'c'])).toBe(false);
    expect(dialogueComplete(3, ['a', 'b', 'c'])).toBe(true);
    expect(monologueComplete('  ')).toBe(false);
    expect(monologueComplete('hi')).toBe(true);
  });
});

describe('submission and comparison', () => {
  it('builds a transcript or turns submission with plain text', () => {
    expect(buildSubmission('monologue', { transcript: ' hi ', learner: [] }, turns)).toEqual({ transcript: 'hi' });
    expect(buildSubmission('dialogue', { transcript: '', learner: ['a', 'b', 'c'] }, turns)).toEqual({
      turns: [
        { partner: 'Hello there', learner: 'a' },
        { partner: 'How are you?', learner: 'b' },
        { partner: 'Bye', learner: 'c' },
      ],
    });
  });

  it('shows learner vs model response without a verdict', () => {
    const cards = dialogueCards(turns, ['a', 'b']);
    expect(cards[0]).toEqual({ id: 't1', prompt: 'Hello there', learnerAnswer: 'a', modelAnswer: 'Hi' });
    expect(cards[2]?.learnerAnswer).toBe('');
    expect(cards.every(c => c.acceptable === undefined)).toBe(true);
  });
});

describe('AI prompt', () => {
  it('contains every aiCheck of the rubric', () => {
    const rubric = [
      { id: 'r1', aiCheck: 'Uses the past perfect at least once', weight: 2 },
      { id: 'r2', aiCheck: 'Gives a clear closing remark' },
    ];
    const body = buildRubricGradingRequest({
      course: { targetLanguage: { name: 'English' }, learnerLanguage: { name: 'Tiếng Việt' }, level: { from: 'B1', to: 'B2' } },
      kind: 'speaking',
      task: { format: 'explanation', prompt: 'Explain', rubric },
      submission: { transcript: 'hello' },
      grammar: [],
    });
    const text = body.contents[0]?.parts[0]?.text ?? '';
    for (const r of rubric) expect(text).toContain(r.aiCheck);
  });
});

describe('asr helpers', () => {
  it('joins final and interim results', () => {
    const results = {
      length: 3,
      0: { isFinal: true, length: 1, 0: { transcript: 'hello ' } },
      1: { isFinal: true, length: 1, 0: { transcript: 'there' } },
      2: { isFinal: false, length: 1, 0: { transcript: ' how are' } },
    };
    expect(joinResults(results)).toEqual({ final: 'hello there', interim: 'how are' });
  });

  it('maps errors to locale keys', () => {
    expect(mapAsrError('not-allowed')).toBe('not-allowed');
    expect(mapAsrError('aborted')).toBe('other');
    expect(asrErrorKey('not-allowed')).toBe('speaking.micDenied');
    expect(asrErrorKey('no-speech')).toBe('speaking.error.no-speech');
  });
});
