import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { CheckIcon, CrossIcon } from './icons';
import { cx } from './cx';
import s from './design.module.css';

export type ToastTone = 'info' | 'success' | 'error';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
  persistent?: boolean;
}

interface ToastApi {
  /** `persistent` toasts stay until dismissed with the returned function. */
  show: (message: string, tone?: ToastTone, options?: { persistent?: boolean }) => () => void;
}

const ToastContext = createContext<ToastApi | null>(null);

const TOAST_MS = 4000;

/** Provides `useToast()` and renders the polite live region. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const dismiss = useCallback((id: number) => {
    setItems(list => list.filter(t => t.id !== id));
    const timer = timers.current.get(id);
    if (timer) clearTimeout(timer);
    timers.current.delete(id);
  }, []);

  const show = useCallback(
    (message: string, tone: ToastTone = 'info', options?: { persistent?: boolean }) => {
      const id = nextId.current++;
      // Persistent toasts are never evicted by newer ones.
      setItems(list => {
        const fixed = list.filter(t => t.persistent);
        const timed = list.filter(t => !t.persistent).slice(-3);
        return [...fixed, ...timed, { id, message, tone, persistent: options?.persistent }];
      });
      if (!options?.persistent) {
        timers.current.set(
          id,
          setTimeout(() => dismiss(id), TOAST_MS),
        );
      }
      return () => dismiss(id);
    },
    [dismiss],
  );

  useEffect(() => {
    const active = timers.current;
    return () => {
      for (const t of active.values()) clearTimeout(t);
      active.clear();
    };
  }, []);

  const api = useMemo<ToastApi>(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className={s.toasts} role="status" aria-live="polite" aria-atomic="false">
        {items.map(t => (
          <div key={t.id} className={cx(s.glass, s.toast, t.tone !== 'info' && s[`toast_${t.tone}`])}>
            {t.tone === 'success' && <CheckIcon size={18} style={{ color: 'var(--success)' }} />}
            {t.tone === 'error' && <CrossIcon size={18} style={{ color: 'var(--danger)' }} />}
            <span className={s.toastText}>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside <ToastProvider>');
  return ctx;
}
