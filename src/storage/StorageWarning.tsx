import { useEffect } from 'react';
import { useToast } from '../design/Toast';
import { useT } from '../i18n/context';
import { initStorage } from './db';

/** Opens storage at startup; when IndexedDB is unavailable shows a persistent "progress will not be saved" toast. */
export function StorageWarning() {
  const t = useT();
  const toast = useToast();

  useEffect(() => {
    let alive = true;
    let dismiss: (() => void) | null = null;
    initStorage()
      .then(kind => {
        if (alive && kind === 'memory') dismiss = toast.show(t('storage.volatileWarning'), 'error', { persistent: true });
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      dismiss?.();
    };
  }, [t, toast]);

  return null;
}
