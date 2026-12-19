import type { LocaleStrings } from '../data/types';

export type TParams = Record<string, string | number>;
export type TFunction = (key: string, params?: TParams) => string;

/** Replaces `{name}` placeholders; unknown placeholders are left untouched. */
export function interpolate(template: string, params?: TParams): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : whole,
  );
}

/** Builds `t()` with the fallback chain locale → defaultLocale → the key itself. */
export function createT(primary: LocaleStrings | null, fallback: LocaleStrings | null): TFunction {
  return (key, params) => interpolate(primary?.[key] ?? fallback?.[key] ?? key, params);
}

/** `t()` that returns the key (with placeholders filled); used outside an I18nProvider. */
export const identityT: TFunction = createT(null, null);
