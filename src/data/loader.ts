import type {
  AppConfig,
  Catalog,
  Course,
  LocaleStrings,
  MascotScripts,
  Unit,
  UnitPart,
  UnitPartMap,
} from './types';

export class DataLoadError extends Error {
  readonly path: string;
  /** HTTP status, or 0 for network / parse failures. */
  readonly status: number;
  constructor(path: string, status: number, message: string) {
    super(message);
    this.name = 'DataLoadError';
    this.path = path;
    this.status = status;
  }
}

const cache = new Map<string, Promise<unknown>>();

/** Dev-only validation: never in production builds and never under Vitest. */
const VALIDATE_IN_DEV = import.meta.env.DEV && import.meta.env.MODE !== 'test';

export const dataUrl = (path: string): string => `${import.meta.env.BASE_URL}data/${path}`;

async function request<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(dataUrl(path));
  } catch (e) {
    throw new DataLoadError(path, 0, e instanceof Error ? e.message : 'Network error');
  }
  if (!res.ok) throw new DataLoadError(path, res.status, `${res.status} ${res.statusText}`.trim());
  let data: T;
  try {
    data = (await res.json()) as T;
  } catch {
    throw new DataLoadError(path, res.status, 'Invalid JSON');
  }
  if (VALIDATE_IN_DEV) {
    import('./dev-validate')
      .then(m => m.warnIfInvalid(path, data))
      .catch(() => undefined);
  }
  return data;
}

/**
 * Fetches `data/<path>` as JSON. Results are cached per path and concurrent calls share one request.
 * Failures are evicted from the cache so a retry performs a new request.
 */
export function fetchJson<T>(path: string): Promise<T> {
  const hit = cache.get(path);
  if (hit) return hit as Promise<T>;
  const p = request<T>(path).catch((e: unknown) => {
    cache.delete(path);
    throw e;
  });
  cache.set(path, p);
  return p;
}

export function clearDataCache(): void {
  cache.clear();
}

/** Directory part of a path, without trailing slash ("a/b/c.json" → "a/b"). */
export const dirname = (path: string): string => path.slice(0, Math.max(0, path.lastIndexOf('/')));

export const loadAppConfig = (): Promise<AppConfig> => fetchJson<AppConfig>('app-config.json');

export const loadCatalog = async (): Promise<Catalog> => {
  const config = await loadAppConfig();
  return fetchJson<Catalog>(config.catalogPath);
};

export const loadCourse = (courseId: string): Promise<Course> => fetchJson<Course>(`courses/${courseId}/course.json`);

export const loadMascot = (locale: string): Promise<MascotScripts> => fetchJson<MascotScripts>(`mascot/${locale}.json`);

export const loadLocale = (locale: string): Promise<LocaleStrings> => fetchJson<LocaleStrings>(`locales/${locale}.json`);

async function unitDir(courseId: string, unitId: string): Promise<string> {
  const course = await loadCourse(courseId);
  const ref = course.units.find(u => u.id === unitId);
  if (!ref) throw new DataLoadError(`courses/${courseId}/course.json`, 404, `Unit ${unitId} not found in course`);
  if (!ref.path) throw new DataLoadError(`courses/${courseId}/${unitId}`, 404, `Unit ${unitId} has no content yet`);
  return `courses/${courseId}/${dirname(ref.path)}`;
}

/** Loads `unit.json` of a unit. */
export async function loadUnit(courseId: string, unitId: string): Promise<Unit> {
  return fetchJson<Unit>(`${await unitDir(courseId, unitId)}/unit.json`);
}

/** Loads one content file of a unit; the file name is resolved through `unit.files`. */
export async function loadUnitPart<P extends UnitPart>(courseId: string, unitId: string, part: P): Promise<UnitPartMap[P]> {
  const dir = await unitDir(courseId, unitId);
  const unit = await fetchJson<Unit>(`${dir}/unit.json`);
  return fetchJson<UnitPartMap[P]>(`${dir}/${unit.files[part]}`);
}
