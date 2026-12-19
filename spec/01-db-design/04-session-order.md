# Session Order (RandomWalk)

Each course has N units × 4 lessons, so N = 15 gives 60 sessions. When a learner opens a course for the first time, the app generates **one personal order** and stores it permanently in IndexedDB (`enrollments.sessionOrder`). The order never changes afterwards, and the learner cannot jump forward or backward.

## Rules (port of the product owner's Python algorithm)

* Positions are `(lesson ℓ ∈ 0..3, unit u ∈ 0..N-1)`. The first session is always `(0,0)`, which is `1st_Unit01`.
* Completing `(ℓ,u)` makes `(ℓ,u+1)` a candidate. This is unconditional for ℓ = 0. For ℓ > 0 it only happens once `(ℓ-1,u+1)` is done.
* Completing `(ℓ,u)` also schedules `(ℓ+1,u)`. It becomes **available** after `availableAfter[ℓ]` sessions and is **due** within `dueWithin[ℓ]` sessions, with defaults `[1,3,5]` and `[2,6,13]`. It is a candidate only if `(ℓ+1,u-1)` is done, or always when u = 0.
* At each step: if any item is overdue, the path is dead. If two items are due at the same step, the path is dead. If exactly one item is due, it must be taken. Otherwise a random available candidate is picked.

## Implementation notes (tested; see `03-reference-code/session-order.js`)

* The original pure random walk needs a median of **about 2,000 restarts** for N = 15. In a 5,000-restart test it failed for about 38 % of seeds. That is too slow and unreliable for a browser.
* The reference implementation keeps **exactly the same rules** but searches with a **randomised depth-first search with backtracking** (node budget 3,000, then restart). For N = 15 it succeeded for 500 of 500 seeds, with a maximum of about 0.5 s in Node, and all 500 orders were distinct.
* The user-supplied example order (`1st_Unit01, 1st_Unit02, 1st_Unit03, 2nd_Unit01, …`) passes `validateSessionOrder()`.
* **Unit-count caveat**: with the default schedule, N ≤ 5 has **no** valid order, and N = 9–12 are hard to solve. N = 15 (the standard) is fast. Recommendation: keep courses at **15 units**. The Course Builder must run the generator for the chosen N and refuse to export if it cannot produce presets.
* **Fallback**: if live generation exceeds `sessionOrderTimeBudgetMs`, the app picks a random entry from `course.sessionOrderPresets`. The builder exports 20 presets, each validated.
* Run generation inside a **Web Worker** (or chunk it with `await` between restarts) so the UI never freezes. Store `{sessionOrder, orderSource: 'generated'|'preset', orderSeed}`.
* Planned units: sessions of units with status ≠ `ready` show the "content not ready" screen with a **Skip** button. Skipping stores `status: 'skipped-unavailable'` and moves on.
