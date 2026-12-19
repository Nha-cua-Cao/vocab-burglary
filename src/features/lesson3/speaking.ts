import { toPlainText } from '../../data/markup';
import type { PartnerTurn } from '../../data/types';
import type { ItemCardData } from '../grading/summary';
import type { SpeakingDraft } from './listening';

/** Sets the transcript of turn `k` (dialogue), padding with empty strings and dropping every later turn. */
export function setLearnerTurn(learner: readonly string[], k: number, text: string): string[] {
  const next = learner.slice(0, k);
  while (next.length < k) next.push('');
  next[k] = text;
  return next;
}

/**
 * Re-recording turn `k`: every turn after `k` (partner turns k+1… and their transcripts) is deleted at once.
 * The old transcript of `k` stays until the new one arrives. `cleared` tells whether something was deleted.
 */
export function rewindTo(s: SpeakingDraft, k: number): { next: SpeakingDraft; cleared: boolean } {
  const cleared = s.learner.length > k + 1 || s.revealed > k + 1;
  return { next: { ...s, learner: s.learner.slice(0, k + 1), revealed: Math.min(s.revealed, k + 1) }, cleared };
}

/** Submit is enabled for a dialogue once every partner turn has a transcript. */
export const dialogueComplete = (turnCount: number, learner: readonly string[]): boolean =>
  turnCount > 0 && Array.from({ length: turnCount }, (_, i) => (learner[i] ?? '').trim() !== '').every(Boolean);

export const monologueComplete = (transcript: string): boolean => transcript.trim() !== '';

/** The `submission` for `buildRubricGradingRequest`. */
export function buildSubmission(
  mode: 'monologue' | 'dialogue',
  s: Pick<SpeakingDraft, 'transcript' | 'learner'>,
  partnerTurns: readonly PartnerTurn[],
): { transcript: string } | { turns: Array<{ partner: string; learner: string }> } {
  if (mode === 'monologue') return { transcript: s.transcript.trim() };
  return { turns: partnerTurns.map((p, i) => ({ partner: toPlainText(p.text), learner: (s.learner[i] ?? '').trim() })) };
}

/** Dialogue comparison cards: the partner turn, the learner's answer and the model response (no verdict). */
export function dialogueCards(partnerTurns: readonly PartnerTurn[], learner: readonly string[]): ItemCardData[] {
  return partnerTurns.map((p, i) => ({
    id: p.id,
    prompt: toPlainText(p.text),
    learnerAnswer: (learner[i] ?? '').trim(),
    modelAnswer: toPlainText(p.modelResponse),
  }));
}
