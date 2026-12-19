# Vocab Burglary: Shared Context (attach to EVERY prompt)

You are a senior front-end engineer building **Vocab Burglary**, a free, login-less language-learning web app for self-learners at CEFR **B1 and above**. It runs entirely on **GitHub Pages** and in the learner's browser. Courses teach a **target language A** to speakers of a **learner language B**. The sample course teaches English to Vietnamese speakers, but **nothing may be hard-coded to English or Vietnamese**: always read the languages from `course.json`.

## Project files you are given
| Folder | Content |
|---|---|
| `01-db-design/` | Data design docs (`00-overview.md`, `01-entities.md`, `02-markup-syntax.md`, `03-indexeddb.md`, `04-session-order.md`) and JSON Schemas in `schemas/` |
| `02-sample-data/public/data/` | Complete sample master data. Copy it **verbatim** into `public/data/` of the app |
| `03-reference-code/` | **Tested** reference modules: `session-order.js`, `markup.js`, `mascot-paging.js`, `gemini-grading.js`, `validate-content.mjs`, `build-catalog.mjs`. Port them to TypeScript **without changing behaviour** |
| `05-assets/ASSETS.md` | Image asset names. Assets may be missing at first, so always render a graceful fallback |

## Fixed technical decisions
* **Vite + React (latest stable) + TypeScript (strict)**. Use **HashRouter** (GitHub Pages has no SPA rewrites) and `base: './'` in Vite.
* State: **Zustand**. Storage: **IndexedDB via `idb`**. Tests: **Vitest** for pure logic. No UI component library; use CSS Modules with CSS custom properties.
* No backend and no analytics. The only network calls are static JSON from the same origin and the **Gemini REST API** with the learner's own key.
* Master data is fetched from `${import.meta.env.BASE_URL}data/...`. Content files are loaded lazily, per lesson.
* Deployment uses **GitHub Actions** and the official Pages workflow, which is free for public repositories. CI runs validation, builds the catalog, builds the app and deploys it.
* Web Speech API: `speechSynthesis` for all listening audio (there are **no audio files**), and `SpeechRecognition`/`webkitSpeechRecognition` for speaking.

## Global UX rules
1. **Visual style:** modern **Frutiger Aero** in the spirit of Windows Vista/7 Aero glass, with a **glossy, translucent, luxurious black** as the dominant colour. Use deep black glass panels, glossy top highlights, soft aqua/teal/green glows and an aurora/bokeh background. Avoid flat design.
2. **No page scroll.** `html, body, #root` are `height:100%; overflow:hidden`. The app is a fixed viewport grid, and **only individual sections scroll**, each with its own **thin (6px), elegant, translucent scrollbar** (WebKit pseudo-elements and Firefox `scrollbar-width: thin`). Every grid/flex child that scrolls needs `min-height:0`.
3. **i18n everywhere.** All UI strings come from `public/data/locales/<locale>.json` through `t(key, params)`. Only `vi` exists now, but adding a locale must require no code change.
4. **Mascots.** Kit the fox (guide/explainer) and Mochi the dog (cheerleader) deliver tutorials, explanations and reactions. Tutorials are **always skippable**. Long text is paginated into a **carousel**: author-defined `pages[]` win, otherwise auto-split with `mascot-paging.js`.
5. **MCQ shuffling.** Data stores `answer` and 3 `distractors` separately. Always build 4 options and **shuffle** them with Fisher–Yates, then persist the shuffled order in the draft so a reload keeps it.
6. **Strict progression.** Each learner gets a personal order of `units × 4` sessions (RandomWalk, see `04-session-order.md`) stored in IndexedDB. The learner can **never** jump forward or backward. After the course is completed, any session can be reviewed, either picked manually or at random.
7. **Attempts.** Lessons 2–4 allow **3 attempts** (1 attempt plus 2 retries). After each submission the learner chooses **Làm lại** (retry) or **Tiếp tục** (continue). After the 3rd submission only **Tiếp tục** is offered.
8. **Result thresholds.** Objective parts (dictation, MCQ) count as good when fewer than 2 answers are wrong. AI grading counts as good when at least 60 % of rubric items pass, or at least 60 % of items are acceptable when there is no rubric. A good result triggers a mascot `result.good` message, otherwise `result.encourage`. A "compare with model answer only" result triggers `result.compareOnly`.
9. **Vocabulary review popup.** It is available on every lesson screen, opens without losing any state, and shows the flashcards of **all units whose lesson 1 is completed**, plus the current unit.
10. **Gemini key.** It is asked for once, in the grading dialog, and stored in IndexedDB `secrets`. There is no UI for viewing or deleting it. If a request fails, show the error and reopen the dialog with the key prefilled so the learner can correct it. Try the models in `app-config.json → gemini.models` in order, falling back to the next one on HTTP 404.
11. **Browser support.** Recommend **Microsoft Edge on Windows 11** for the widest choice of voices. Degrade gracefully when TTS or speech recognition is missing.

## Design tokens (use these exact names)
```css
:root{
  --bg-0:#030507; --bg-1:#0a0f14;
  --glass-fill: linear-gradient(180deg, rgba(255,255,255,.10) 0%, rgba(255,255,255,.035) 46%, rgba(0,0,0,.38) 100%);
  --glass-border: rgba(255,255,255,.14);
  --glass-highlight: inset 0 1px 0 rgba(255,255,255,.28);
  --glass-shadow: 0 12px 40px rgba(0,0,0,.65);
  --blur: 20px;
  --aqua:#5fe3ff; --aqua-deep:#0a84c6; --lime:#9dff7a; --gold:#ffd36b; --danger:#ff6b7d; --success:#5dffb0;
  --text-1:#f2f7fa; --text-2:rgba(230,240,255,.72); --text-3:rgba(230,240,255,.48);
  --radius-s:10px; --radius-m:16px; --radius-l:24px;
  --font: "Segoe UI Variable Text","Segoe UI",system-ui,-apple-system,"Helvetica Neue",Arial,sans-serif;
  --ease: cubic-bezier(.2,.8,.2,1);
}
```
* **Glass panel:** `background: var(--glass-fill); backdrop-filter: blur(var(--blur)) saturate(160%); border:1px solid var(--glass-border); box-shadow: var(--glass-highlight), var(--glass-shadow); border-radius: var(--radius-m);` plus a `::before` gloss layer over the top 45 % (white gradient at 18 % → 0).
* **Aero pill buttons:** primary uses an aqua gradient (`--aqua` → `--aqua-deep`) with a top gloss, white text and an outer glow on hover. Secondary is black glass. Danger uses a red-tinted glass. Every button has a pressed state, a visible focus ring (`0 0 0 2px var(--aqua)`) and a disabled state at 45 % opacity.
* **Markup highlight colours:** vocabulary word is aqua with a soft glow, grammar span is lime, and annotations use a dotted gold underline with a pointer cursor and hover glow.
* **Background:** `bg-aurora-dark.webp` (asset) over `--bg-0`. Fallback: three blurred radial gradients (aqua, teal-green, deep blue) on black.
* Respect `prefers-reduced-motion`. Keep transitions at 180–320 ms with `--ease`.
* **Responsive:** at ≥ 1024px, split screens are side by side. Below 1024px, the two panes become a segmented tab switcher. There is still no page scroll.

## Code conventions
* `src/` layout: `app/` (router, shell, providers), `design/` (tokens, glass components), `i18n/`, `data/` (types, loaders, markup), `storage/` (IndexedDB repos), `engine/` (session order, progression, selection, grading), `speech/` (TTS, ASR), `mascot/`, `features/home|course|lesson1|lesson2|lesson3|lesson4|review|settings/`.
* Generate TypeScript types that mirror the JSON Schemas. Data access goes through repositories only; components never touch IndexedDB directly.
* Mark every element referenced by mascot tutorials with `data-tour="<id>"`, using the ids listed in `01-entities.md`.
* Avoid `any`, handle every error path, and comment only where the intent is not obvious.
