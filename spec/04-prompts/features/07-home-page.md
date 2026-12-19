# Prompt 07 — Home page: course catalog, search & filters

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 02, 03, 06. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
The landing page (`#/`) lists courses from `catalog.json` and lets the learner find and open one.

## Requirements
1. Layout:
   * A hero strip with the logo `assets/brand/logo-wordmark.png` (fallback: text), `app.tagline`, and both mascots (`*-waving` poses).
   * Below it, a toolbar with a search input (`data-tour="home-search"`) and a filters group (`data-tour="home-filters"`).
   * Below the toolbar, a scrollable responsive grid of course cards.
2. **Filters:**
   * Target language, learner language, level (`level.from`) and tags (multi-select chips).
   * Options are derived from the catalog data, never hard-coded, and show language names from the data.
   * A "Xóa bộ lọc" button. Persist the filter state in `sessionStorage`.
3. **Search:** case- and diacritic-insensitive matching (NFD with combining marks removed) over title, subtitle, description and tags, with a 150 ms debounce.
4. **Course card** (glass): the cover image (fallback: a gradient with the language codes, for example "EN → VI"), title, subtitle, level badge `B1 → B2`, a "{n} unit" count, tags and status badges:
   * `preview` → "Bản thử nghiệm"
   * In-progress enrollment → "Đang học" with a progress bar `currentIndex/total`
   * Completed → "Đã hoàn thành"

   Mark the first card with `data-tour="home-course-card"`. Clicking a card navigates to `#/course/:id`.
5. An empty state with the mascot thinking and `home.empty`.
6. On the first visit, call `startTutorial('home')` after the catalog has rendered.

## Acceptance criteria
* Filtering by any combination works, and searching "cong so" matches "công sở".
* The grid scrolls inside its own area and the page itself never scrolls.
