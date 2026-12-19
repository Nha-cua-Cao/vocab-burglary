import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { loadAppConfig, loadLocale } from '../data/loader';
import type { LocaleStrings } from '../data/types';
import { Spinner } from '../design/Spinner';
import { I18nContext, type I18nValue } from './context';
import { createT } from './translate';

const STORAGE_KEY = 'vb.locale';

/** The saved locale lives in localStorage until the IndexedDB settings store exists (prompt 04). */
function readSavedLocale(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveLocale(locale: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, locale);
  } catch {
    /* storage unavailable: the choice only lasts for this session */
  }
}

interface Loaded {
  locale: string;
  primary: LocaleStrings | null;
  fallback: LocaleStrings | null;
  defaultLocale: string;
  supportedLocales: Array<{ code: string; name: string }>;
}

async function loadAll(requested: string | null): Promise<Loaded> {
  const config = await loadAppConfig();
  const supported = config.supportedLocales.map(l => l.code);
  const locale = requested && supported.includes(requested) ? requested : config.defaultLocale;
  const fallback = await loadLocale(config.defaultLocale);
  let primary: LocaleStrings | null = fallback;
  if (locale !== config.defaultLocale) {
    try {
      primary = await loadLocale(locale);
    } catch {
      primary = null; // fall back to the default locale for every key
    }
  }
  return { locale, primary, fallback, defaultLocale: config.defaultLocale, supportedLocales: config.supportedLocales };
}

/** Loads `defaultLocale` + the saved locale and exposes `t()`. Adding a locale needs no code change. */
export function I18nProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Loaded | null>(null);
  const [error, setError] = useState<Error | null>(null);

  useEffect(() => {
    let alive = true;
    loadAll(readSavedLocale())
      .then(s => {
        if (alive) setState(s);
      })
      .catch((e: unknown) => {
        if (alive) setError(e instanceof Error ? e : new Error(String(e)));
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (state) document.documentElement.lang = state.locale;
  }, [state]);

  const setLocale = useCallback((next: string) => {
    saveLocale(next);
    loadAll(next)
      .then(setState)
      .catch(() => undefined);
  }, []);

  const value = useMemo<I18nValue | null>(
    () =>
      state && {
        locale: state.locale,
        t: createT(state.primary, state.fallback),
        setLocale,
        supportedLocales: state.supportedLocales,
      },
    [state, setLocale],
  );

  if (error) {
    // Strings cannot be loaded, so this message cannot be translated.
    return (
      <div role="alert" style={{ padding: 24 }}>
        {error.message}
      </div>
    );
  }
  if (!value) {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
        <Spinner size={36} label="…" />
      </div>
    );
  }
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}
