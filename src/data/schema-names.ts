/** Maps a path relative to `data/` to the name of its JSON Schema (same mapping as scripts/validate-schemas.mjs). */
export function schemaNameForPath(path: string): string | null {
  if (path === 'app-config.json') return 'app-config';
  if (path === 'catalog.json') return 'catalog';
  if (/^locales\/[^/]+\.json$/.test(path)) return 'locale';
  if (/^mascot\/[^/]+\.json$/.test(path)) return 'mascot';
  if (/^courses\/[^/]+\/course\.json$/.test(path)) return 'course';
  const unit = /^courses\/[^/]+\/units\/[^/]+\/(unit|vocabulary|grammar|exercises|listening-speaking|reading-writing)\.json$/.exec(
    path,
  );
  return unit?.[1] ?? null;
}
