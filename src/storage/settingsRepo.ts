import { getBackend } from './db';
import { DEFAULT_APP_SETTINGS, type AppSettings, type SettingsRecord } from './types';

const APP_KEY = 'app';

export const settingsRepo = {
  /** App settings with defaults filled in. */
  async getApp(): Promise<AppSettings> {
    const rec = await (await getBackend()).get<SettingsRecord>('settings', APP_KEY);
    return { ...DEFAULT_APP_SETTINGS, ...(rec?.value as Partial<AppSettings> | undefined) };
  },

  /** Merges `patch` into the stored app settings and returns the result. */
  async updateApp(patch: Partial<AppSettings>): Promise<AppSettings> {
    const next = { ...(await this.getApp()), ...patch };
    await (await getBackend()).put('settings', { key: APP_KEY, value: next } satisfies SettingsRecord);
    return next;
  },

  getAll: async (): Promise<SettingsRecord[]> => (await getBackend()).getAll<SettingsRecord>('settings'),
};
