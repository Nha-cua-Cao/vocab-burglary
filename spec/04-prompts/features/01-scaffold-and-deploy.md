# Prompt 01 — Project scaffold, CI validation & GitHub Pages deploy

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** none. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Create the repository skeleton so that `git push` to `main` validates the content, builds the app and deploys it to GitHub Pages at no cost.

## Requirements
1. Scaffold **Vite + React + TypeScript (strict)**. Configure `vite.config.ts` with `base: './'`, the React plugin and `build.outDir: 'dist'`.
2. Add these dependencies: `react-router-dom` (use **HashRouter**), `zustand` and `idb`. Add these dev dependencies: `vitest`, `ajv`, `ajv-formats`, `@types/*`, `eslint` and `prettier`.
3. Copy `02-sample-data/public/data/**` verbatim to `public/data/`. Copy `01-db-design/schemas/*.json` to `schemas/`.
4. Port `03-reference-code/*.js` to TypeScript under `src/engine/` and `src/data/`, keeping behaviour identical:
   * `session-order.ts`, `markup.ts`, `mascot-paging.ts`, `gemini-grading.ts`.
   * Keep `scripts/validate-content.mjs` and `scripts/build-catalog.mjs` as Node ESM scripts. They may import the JS reference copies placed in `scripts/lib/`.
5. Add `scripts/validate-schemas.mjs`. It uses Ajv 2020-12 with `ajv-formats`, loads all `schemas/*.json` so that `$ref`s resolve by `$id`, and validates the files as follows:
   * `app-config.json` → app-config
   * `catalog.json` → catalog
   * `locales/*.json` → locale
   * `mascot/*.json` → mascot
   * `courses/*/course.json` → course
   * `courses/*/units/*/unit.json` → unit
   * `courses/*/units/*/vocabulary.json` → vocabulary
   * `courses/*/units/*/grammar.json` → grammar
   * `courses/*/units/*/exercises.json` → exercises
   * `courses/*/units/*/listening-speaking.json` → listening-speaking
   * `courses/*/units/*/reading-writing.json` → reading-writing

   Print each error as `file → instancePath: message` and exit with code 1 on any error.
6. Add these npm scripts:
   ```json
   "dev": "vite",
   "catalog": "node scripts/build-catalog.mjs public/data",
   "validate": "node scripts/validate-schemas.mjs && node scripts/validate-content.mjs public/data",
   "test": "vitest run",
   "build": "npm run catalog && npm run validate && tsc -b && vite build",
   "preview": "vite preview"
   ```
7. Add `.github/workflows/deploy.yml`:
   * Trigger on push to `main` and on `workflow_dispatch`. Set permissions `contents: read`, `pages: write`, `id-token: write`, and use a concurrency group `pages`.
   * **build** job on `ubuntu-latest` (standard runner, free for public repositories): checkout, `actions/setup-node` with an LTS version and npm cache, `npm ci`, `npm test`, `npm run build`, `actions/configure-pages`, then `actions/upload-pages-artifact` with `path: dist`.
   * **deploy** job: `actions/deploy-pages`.
8. Add `.github/workflows/validate-pr.yml`. On `pull_request` it runs `npm ci && npm run validate && npm test` only, so content PRs from teachers are checked before merge.
9. Add a `README.md` in English with a Vietnamese summary. It must cover:
   * Enabling Pages ("Settings → Pages → Source: GitHub Actions").
   * Running the app locally.
   * Adding a course: drop the folder exported by the Course Builder into `public/data/courses/` and open a PR. Do not edit `catalog.json`.
   * A **no-CI fallback**: `npm run build` locally, then push `dist/` to a `gh-pages` branch with the `gh-pages` npm package via `npm run deploy:manual`. Vite output is only a handful of files, so a manual upload is also feasible.
10. Add a minimal `App.tsx` that renders "Vocab Burglary" so the pipeline can be verified end to end.

## Acceptance criteria
* `npm run build` succeeds on the sample data. `npm run validate` fails if a dictation blank is removed from the sample data, which proves the checks work.
* The deployed site loads at `https://<user>.github.io/<repo>/` and a deep link such as `#/course/en-vi-b1-work-life` does not 404.
* Unit tests cover the ported modules (`session-order`, `markup`, `mascot-paging`, `gemini-grading` evaluate functions) and match the reference behaviour. In particular, the user example order validates as `true` and 50 seeds with 15 units all succeed.
