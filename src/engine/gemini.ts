/**
 * Gemini client entry point: the ported reference module (`gemini-grading.ts`: request builders, evaluators and
 * `callGemini` with model fallback on 404, timeout and typed `GeminiError.kind`) plus the model ordering and the
 * error-message keys used by the grading flow.
 */
import type { GeminiErrorKind } from './gemini-grading';

export * from './gemini-grading';

/** Saved model first, then the remaining configured models in their configured order (no duplicates). */
export function orderModels(saved: string | null | undefined, configured: readonly string[]): string[] {
  const out: string[] = [];
  if (saved && saved.trim()) out.push(saved.trim());
  for (const m of configured) if (!out.includes(m)) out.push(m);
  return out;
}

/** Locale key of the learner-facing message for each error kind. */
export function friendlyErrorKey(kind: GeminiErrorKind): string {
  switch (kind) {
    case 'auth':
      return 'ai.error.auth';
    case 'quota':
      return 'ai.error.quota';
    case 'network':
      return 'ai.error.network';
    case 'model':
      return 'ai.error.model';
    case 'parse':
      return 'ai.error.parse';
    default:
      return 'ai.error.other';
  }
}
