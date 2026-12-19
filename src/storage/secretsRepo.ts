import { getBackend } from './db';
import type { SecretRecord } from './types';

const GEMINI_KEY = 'geminiApiKey';

/** Secrets are never exported and have no UI for viewing or deleting. Only the Gemini key is stored. */
export const secretsRepo = {
  async getGeminiKey(): Promise<string | null> {
    const rec = await (await getBackend()).get<SecretRecord>('secrets', GEMINI_KEY);
    return rec?.value ?? null;
  },

  async setGeminiKey(value: string): Promise<void> {
    const rec: SecretRecord = { key: GEMINI_KEY, value, savedAt: new Date().toISOString() };
    await (await getBackend()).put('secrets', rec);
  },
};
