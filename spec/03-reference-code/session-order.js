/**
 * session-order.js — RandomWalk session-order generator (reference implementation).
 *
 * Rules are a faithful port of the product owner's Python algorithm:
 *  - 4 lessons per unit (lesson index 0..3 = 1st..4th), N units.
 *  - The first session is always (lesson 0, unit 0).
 *  - Finishing (l, u) unlocks (l, u+1) if (l-1, u+1) is done (always for l = 0),
 *    and unlocks (l+1, u) if (l+1, u-1) is done (always for u = 0).
 *  - (l+1, u) becomes available after AVAILABLE_AFTER[l] sessions and must be
 *    taken within DUE_WITHIN[l] sessions. Overdue items or two items due at
 *    once make the path invalid.
 *
 * Search strategy: randomised depth-first search with a node budget and
 * restarts. It produces orders that satisfy exactly the same rules as the
 * Python random walk, but finds them ~100x faster (pure random restarts need
 * ~2,000 walks on average for 15 units).
 */
export const LESSON_COUNT = 4;
export const LESSON_KEYS = ['1st', '2nd', '3rd', '4th'];
export const DEFAULT_SCHEDULE = { availableAfter: [1, 3, 5], dueWithin: [2, 6, 13] };

const FAR = 9999;

function initLevels(unitCount) {
  return Array.from({ length: LESSON_COUNT }, () =>
    Array.from({ length: unitCount }, () => ({ dueIn: FAR, availableIn: -1, isCandidate: false, isDone: false })));
}

function findCandidates(levels, isInit) {
  if (isInit) return [[0, 0]];
  const due = [];
  const candidates = [];
  for (let l = 0; l < levels.length; l++) {
    for (let u = 0; u < levels[l].length; u++) {
      const it = levels[l][u];
      if (it.dueIn < 0) return [];
      const ready = it.isCandidate && it.availableIn <= 0 && !it.isDone;
      if (it.dueIn === 0 && ready) { due.push([l, u]); continue; }
      if (ready) candidates.push([l, u]);
    }
  }
  if (due.length > 1) return [];
  if (due.length === 1) return due;
  return candidates;
}

function applyStep([cl, cu], levels, schedule) {
  const unitCount = levels[0].length;
  const next = levels.map(row => row.map(it => ({ ...it, dueIn: it.dueIn - 1, availableIn: it.availableIn - 1 })));
  Object.assign(next[cl][cu], { dueIn: FAR, availableIn: FAR, isCandidate: false, isDone: true });
  if (cu !== unitCount - 1) {
    next[cl][cu + 1].isCandidate = cl === 0 ? true : next[cl - 1][cu + 1].isDone;
  }
  if (cl !== LESSON_COUNT - 1) {
    const it = next[cl + 1][cu];
    it.dueIn = schedule.dueWithin[cl];
    it.availableIn = schedule.availableAfter[cl];
    it.isCandidate = cu === 0 ? true : next[cl + 1][cu - 1].isDone;
  }
  return next;
}

/** Seeded PRNG (mulberry32) so that an order can be reproduced from its seed. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomisedDfs(unitCount, schedule, rng, nodeBudget) {
  const total = unitCount * LESSON_COUNT;
  const path = [];
  let nodes = 0;
  const recurse = (levels, isInit) => {
    if (path.length === total) return true;
    if (++nodes > nodeBudget) return false;
    const cands = findCandidates(levels, isInit).slice();
    for (let i = cands.length - 1; i > 0; i--) {          // Fisher–Yates
      const j = Math.floor(rng() * (i + 1));
      [cands[i], cands[j]] = [cands[j], cands[i]];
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

const toEntry = ([l, u]) => ({
  lesson: l + 1,
  unit: u + 1,
  key: `${LESSON_KEYS[l]}_Unit${String(u + 1).padStart(2, '0')}`,
});

/**
 * Generate a session order.
 * @returns {{seed:number, restarts:number, order:{lesson:number,unit:number,key:string}[]}|null}
 *          null when nothing was found within timeBudgetMs (caller falls back to course presets).
 */
export function generateSessionOrder(unitCount, {
  schedule = DEFAULT_SCHEDULE,
  seed = (Math.random() * 2 ** 32) >>> 0,
  nodeBudget = 3000,
  timeBudgetMs = 1500,
  now = () => (globalThis.performance ? performance.now() : Date.now()),
} = {}) {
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
export function validateSessionOrder(order, unitCount, schedule = DEFAULT_SCHEDULE) {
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
export function parseSessionKey(key) {
  const m = /^(1st|2nd|3rd|4th)_Unit(\d{2,})$/.exec(key);
  if (!m) throw new Error(`Bad session key: ${key}`);
  const lesson = LESSON_KEYS.indexOf(m[1]) + 1;
  return { lesson, unit: Number(m[2]), key };
}
