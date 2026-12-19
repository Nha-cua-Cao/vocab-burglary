import { createContext, useContext, useEffect } from 'react';
import type { MascotApi } from './types';

export const MascotContext = createContext<MascotApi | null>(null);

export function useMascot(): MascotApi {
  const api = useContext(MascotContext);
  if (!api) throw new Error('useMascot must be used inside <MascotProvider>');
  return api;
}

/** Runs tutorial `id` when the component mounts (once per learner: the provider checks the stored status). */
export function useTutorial(id: string, enabled = true): void {
  const { startTutorial } = useMascot();
  useEffect(() => {
    if (enabled) void startTutorial(id);
  }, [id, enabled, startTutorial]);
}
