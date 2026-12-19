import { createContext, useContext } from 'react';
import { identityT, type TFunction } from './translate';

export interface I18nValue {
  locale: string;
  t: TFunction;
  setLocale: (locale: string) => void;
  supportedLocales: Array<{ code: string; name: string }>;
}

export const I18nContext = createContext<I18nValue>({
  locale: 'en',
  t: identityT,
  setLocale: () => undefined,
  supportedLocales: [],
});

/** Returns `t(key, params?)`. Works without a provider (returns keys), which keeps isolated components testable. */
export function useT(): TFunction {
  return useContext(I18nContext).t;
}

export function useI18n(): I18nValue {
  return useContext(I18nContext);
}
