/**
 * RandomWalk session-order generator (port of reference session-order.js).
 *
 * Rules (see spec/01-db-design/04-session-order.md):
 *  - 4 lessons per unit (lesson index 0..3), N units; the first session is (0, 0).
 *  - Finishing (l, u) unlocks (l, u+1) if (l-1, u+1) is done (always for l = 0),
 *    and unlocks (l+1, u) if (l+1, u-1) is done (always for u = 0).
 *  - (l+1, u) becomes available after availableAfter[l] sessions and is due within dueWithin[l].
 *    Overdue items or two items due at once make the path invalid.
 * Search: randomised depth-first search with a node budget and restarts.
 */
export const LESSON_COUNT = 4;
export const LESSON_KEYS = ['1st', '2nd', '3rd', '4th'] as const;

export interface Schedule {
  availableAfter: number[];
  dueWithin: number[];
}

export const DEFAULT_SCHEDULE: Schedule = { availableAfter: [1, 3, 5], dueWithin: [2, 6, 13] };

export interface SessionEntry {
  lesson: number;
  unit: number;
  key: string;
}

export interface GeneratedOrder {
  seed: number;
  restarts: number;
  order: SessionEntry[];
}

interface Level {
  dueIn: number;
  availableIn: number;
  isCandidate: boolean;
  isDone: boolean;
}

type Pos = [number, number];

const FAR = 9999;

function initLevels(unitCount: number): Level[][] {
  return Array.from({ length: LESSON_COUNT }, () =>
    Array.from({ length: unitCount }, () => ({ dueIn: FAR, availableIn: -1, isCandidate: false, isDone: false })),
  );
}

function findCandidates(levels: Level[][], isInit: boolean): Pos[] {
  if (isInit) return [[0, 0]];
  const due: Pos[] = [];
  const candidates: Pos[] = [];
  for (let l = 0; l < levels.length; l++) {
    const row = levels[l] as Level[];
    for (let u = 0; u < row.length; u++) {
      const it = row[u] as Level;
      if (it.dueIn < 0) return [];
      const ready = it.isCandidate && it.availableIn <= 0 && !it.isDone;
      if (it.dueIn === 0 && ready) {
        due.push([l, u]);
        continue;
      }
      if (ready) candidates.push([l, u]);
    }
  }
  if (due.length > 1) return [];
  if (due.length === 1) return due;
  return candidates;
}

function applyStep([cl, cu]: Pos, levels: Level[][], schedule: Schedule): Level[][] {
  const unitCount = (levels[0] as Level[]).length;
  const next = levels.map(row => row.map(it => ({ ...it, dueIn: it.dueIn - 1, availableIn: it.availableIn - 1 })));
  Object.assign((next[cl] as Level[])[cu] as Level, { dueIn: FAR, availableIn: FAR, isCandidate: false, isDone: true });
  if (cu !== unitCount - 1) {
    ((next[cl] as Level[])[cu + 1] as Level).isCandidate =
      cl === 0 ? true : ((next[cl - 1] as Level[])[cu + 1] as Level).isDone;
  }
  if (cl !== LESSON_COUNT - 1) {
    const it = (next[cl + 1] as Level[])[cu] as Level;
    it.dueIn = schedule.dueWithin[cl] as number;
    it.availableIn = schedule.availableAfter[cl] as number;
    it.isCandidate = cu === 0 ? true : ((next[cl + 1] as Level[])[cu - 1] as Level).isDone;
  }
  return next;
}

/** Seeded PRNG (mulberry32) so that an order can be reproduced from its seed. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomisedDfs(unitCount: number, schedule: Schedule, rng: () => number, nodeBudget: number): Pos[] | null {
  const total = unitCount * LESSON_COUNT;
  const path: Pos[] = [];
  let nodes = 0;
  const recurse = (levels: Level[][], isInit: boolean): boolean => {
    if (path.length === total) return true;
    if (++nodes > nodeBudget) return false;
    const cands = findCandidates(levels, isInit).slice();
    for (let i = cands.length - 1; i > 0; i--) {
      // Fisher–Yates
      const j = Math.floor(rng() * (i + 1));
      const tmp = cands[i] as Pos;
      cands[i] = cands[j] as Pos;
      cands[j] = tmp;
    }
    for (const c of cands) {
      path.push(c);
      if (recurse(applyStep(c, levels, schedule), false)) return true;
      path.pop();
      if (nodes > nodeBudget) return false;
    }
    return false;
  };
  return recurse(initLevels(unitCount), true) ? path : null;
}

const toEntry = ([l, u]: Pos): SessionEntry => ({
  lesson: l + 1,
  unit: u + 1,
  key: `${LESSON_KEYS[l]}_Unit${String(u + 1).padStart(2, '0')}`,
});

export interface GenerateOptions {
  schedule?: Schedule;
  seed?: number;
  nodeBudget?: number;
  timeBudgetMs?: number;
  now?: () => number;
}

/** Generates a session order; null when nothing was found within timeBudgetMs (caller falls back to presets). */
export function generateSessionOrder(
  unitCount: number,
  {
    schedule = DEFAULT_SCHEDULE,
    seed = (Math.random() * 2 ** 32) >>> 0,
    nodeBudget = 3000,
    timeBudgetMs = 1500,
    now = () => (globalThis.performance ? performance.now() : Date.now()),
  }: GenerateOptions = {},
): GeneratedOrder | null {
  const rng = mulberry32(seed);
  const start = now();
  let restarts = 0;
  while (now() - start < timeBudgetMs) {
    restarts++;
    const path = randomisedDfs(unitCount, schedule, rng, nodeBudget);
    if (path) return { seed, restarts, order: path.map(toEntry) };
  }
  return null;
}

/** Checks that an order (e.g. from a preset or an imported backup) obeys the rules. */
export function validateSessionOrder(
  order: ReadonlyArray<{ lesson: number; unit: number }>,
  unitCount: number,
  schedule: Schedule = DEFAULT_SCHEDULE,
): boolean {
  if (!Array.isArray(order) || order.length !== unitCount * LESSON_COUNT) return false;
  let levels = initLevels(unitCount);
  let isInit = true;
  for (const { lesson, unit } of order) {
    const cands = findCandidates(levels, isInit);
    isInit = false;
    if (!cands.some(([l, u]) => l === lesson - 1 && u === unit - 1)) return false;
    levels = applyStep([lesson - 1, unit - 1], levels, schedule);
  }
  return true;
}

/** Parses "2nd_Unit07" -> {lesson:2, unit:7, key}. */
export function parseSessionKey(key: string): SessionEntry {
  const m = /^(1st|2nd|3rd|4th)_Unit(\d{2,})$/.exec(key);
  if (!m) throw new Error(`Bad session key: ${key}`);
  const lesson = LESSON_KEYS.indexOf(m[1] as (typeof LESSON_KEYS)[number]) + 1;
  return { lesson, unit: Number(m[2]), key };
}
