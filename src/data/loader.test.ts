import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { findSchemaErrors } from './dev-validate';
import { DataLoadError, clearDataCache, dirname, fetchJson, loadUnitPart } from './loader';
import { schemaNameForPath } from './schema-names';

const DATA_DIR = join(process.cwd(), 'public', 'data');
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, statusText: status === 200 ? 'OK' : 'Nope' });

/** Serves files from public/data as the static host would. */
function stubDiskFetch() {
  const calls: string[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const path = url.replace(/^.*\/data\//, '');
      calls.push(path);
      const file = join(DATA_DIR, path);
      return existsSync(file) ? new Response(readFileSync(file, 'utf8')) : new Response('', { status: 404, statusText: 'Not Found' });
    }),
  );
  return calls;
}

beforeEach(() => clearDataCache());
afterEach(() => vi.unstubAllGlobals());

describe('fetchJson', () => {
  it('prefixes BASE_URL + data/, caches results and de-duplicates in-flight requests', async () => {
    const fetchMock = vi.fn(async () => json({ ok: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    const [a, b] = await Promise.all([fetchJson('x/y.json'), fetchJson('x/y.json')]);
    expect(a).toEqual({ ok: 1 });
    expect(b).toBe(a);
    await fetchJson('x/y.json');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`${import.meta.env.BASE_URL}data/x/y.json`);
  });

  it('throws DataLoadError with path and status, and does not cache failures', async () => {
    const fetchMock = vi.fn(async () => json({}, 404));
    vi.stubGlobal('fetch', fetchMock);
    const err = await fetchJson('missing.json').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(DataLoadError);
    expect(err).toMatchObject({ path: 'missing.json', status: 404 });
    await fetchJson('missing.json').catch(() => undefined);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('reports network and parse failures with status 0 / response status', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new Error('offline'))));
    await expect(fetchJson('a.json')).rejects.toMatchObject({ path: 'a.json', status: 0 });
    clearDataCache();
    vi.stubGlobal('fetch', vi.fn(async () => new Response('not json', { status: 200 })));
    await expect(fetchJson('b.json')).rejects.toMatchObject({ path: 'b.json', status: 200, message: 'Invalid JSON' });
  });
});

describe('helpers', () => {
  it('dirname', () => {
    expect(dirname('units/u01/unit.json')).toBe('units/u01');
    expect(dirname('unit.json')).toBe('');
  });

  it('schemaNameForPath mirrors validate-schemas', () => {
    expect(schemaNameForPath('app-config.json')).toBe('app-config');
    expect(schemaNameForPath('locales/vi.json')).toBe('locale');
    expect(schemaNameForPath('mascot/vi.json')).toBe('mascot');
    expect(schemaNameForPath('courses/c/course.json')).toBe('course');
    expect(schemaNameForPath('courses/c/units/u01/listening-speaking.json')).toBe('listening-speaking');
    expect(schemaNameForPath('courses/c/readme.md')).toBeNull();
  });
});

describe('sample data', () => {
  it('resolves unit parts through unit.files', async () => {
    const calls = stubDiskFetch();
    const vocab = await loadUnitPart('en-vi-b1-work-life', 'u01', 'vocabulary');
    expect(vocab.unitId).toBe('u01');
    expect(calls).toContain('courses/en-vi-b1-work-life/units/u01/vocabulary.json');
    await expect(loadUnitPart('en-vi-b1-work-life', 'u99', 'grammar')).rejects.toBeInstanceOf(DataLoadError);
  });

  it('every sample file loads with zero schema warnings', () => {
    const files: string[] = ['app-config.json', 'catalog.json'];
    for (const f of readdirSync(join(DATA_DIR, 'locales'))) files.push(`locales/${f}`);
    for (const f of readdirSync(join(DATA_DIR, 'mascot'))) files.push(`mascot/${f}`);
    for (const c of readdirSync(join(DATA_DIR, 'courses'))) {
      files.push(`courses/${c}/course.json`);
      const units = join(DATA_DIR, 'courses', c, 'units');
      if (!existsSync(units)) continue;
      for (const u of readdirSync(units)) {
        for (const p of ['unit', 'vocabulary', 'grammar', 'exercises', 'listening-speaking', 'reading-writing']) {
          files.push(`courses/${c}/units/${u}/${p}.json`);
        }
      }
    }
    const problems = files.flatMap(f => findSchemaErrors(f, JSON.parse(readFileSync(join(DATA_DIR, f), 'utf8'))));
    expect(problems).toEqual([]);
  });

  it('reports schema errors for a broken file', () => {
    expect(findSchemaErrors('app-config.json', { schemaVersion: 1 }).length).toBeGreaterThan(0);
  });
});
