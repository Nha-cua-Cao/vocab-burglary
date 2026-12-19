# Prompt 04 — IndexedDB storage, repositories, export / import / reset

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 01, 03. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Implement learner-data persistence exactly as specified in `01-db-design/03-indexeddb.md`.

## Requirements
1. `src/storage/db.ts` opens `vocab-burglary` at v1 with the stores `settings`, `secrets`, `tutorials`, `enrollments`, `sessionRecords`, `attempts`, `drafts` and `exerciseHistory`, along with the key paths and indexes from the doc. Provide an `upgrade` path skeleton for future versions.
2. Repository modules: `settingsRepo`, `secretsRepo` (`getGeminiKey`/`setGeminiKey` only), `tutorialRepo`, `enrollmentRepo`, `sessionRecordRepo`, `attemptRepo`, `draftRepo` (`get`, `put` debounced at 400 ms, `delete`) and `exerciseHistoryRepo`. Every repository is typed and returns plain objects.
3. **Fallback:** if IndexedDB is unavailable (some private modes), switch to an in-memory implementation with the same interface and show a persistent warning toast saying that progress will not be saved.
4. **Export:** `exportBackup()` builds an object that conforms to `schemas/progress-export.schema.json` (every store except `secrets` and `drafts`) and downloads it as `vocab-burglary-backup-YYYYMMDD.json` through a Blob URL.
5. **Import:** `importBackup(file)`:
   * Parse the file, validate it with Ajv, and validate each `enrollment.sessionOrder` with `validateSessionOrder()` against the matching course from the catalog.
   * Return a preview `{courses: [{courseId, title, currentIndex, total}]}` for the confirmation dialog.
   * On confirm, delete the existing records of those courses and write the imported ones in one transaction per store. Merge `settings` and `tutorials`.
6. **Reset:** `resetCourse(courseId)` removes the enrollment, sessionRecords, attempts, drafts and exerciseHistory of that course. `resetAll({keepApiKey=true})` clears all stores, preserving `secrets` when `keepApiKey` is true.
7. Request `navigator.storage.persist()` once, after the first enrollment, to reduce the risk of the browser evicting the data.

## Acceptance criteria
* Vitest tests using `fake-indexeddb` cover a full round trip: create the data, export, reset all, import, and confirm the data is identical, with the API key **absent** from the export file.
* Importing a file with a tampered `sessionOrder` is rejected with a clear error.
