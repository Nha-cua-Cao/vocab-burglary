# Prompt 02 — Frutiger Aero design system & fixed-viewport app shell

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 01. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
Build the visual foundation: tokens, glass components, the fixed-viewport shell and local scrollbars.

## Requirements
1. `src/design/tokens.css` must contain exactly the tokens from the shared context, plus the global reset: `html, body, #root {height:100%; overflow:hidden; margin:0; background:var(--bg-0); color:var(--text-1); font-family:var(--font)}`.
2. Background layer: a fixed full-viewport `div` that uses `assets/backgrounds/bg-aurora-dark.webp` when it exists (probe it with an `Image()` load) and otherwise falls back to the radial-gradient aurora. Add a very slow (60 s) drift animation that is disabled under reduced motion.
3. `ScrollArea` component: `overflow:auto; min-height:0; overscroll-behavior:contain;` with thin scrollbars:
   ```css
   .scroll{scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent}
   .scroll::-webkit-scrollbar{width:6px;height:6px}
   .scroll::-webkit-scrollbar-thumb{background:rgba(255,255,255,.22);border-radius:6px;border:1px solid rgba(255,255,255,.08)}
   .scroll::-webkit-scrollbar-thumb:hover{background:rgba(95,227,255,.55)}
   .scroll::-webkit-scrollbar-track{background:transparent}
   ```
4. Glass components in `src/design/`:
   * `GlassPanel` (with a gloss `::before`)
   * `Button` (variants `primary | secondary | danger | ghost`, sizes `s | m | l`, `icon` slot, `loading` state)
   * `IconButton`
   * `Modal` (focus trap, Esc closes unless `dismissible={false}`, backdrop blur, scale/fade animation; it renders in a portal and **must not unmount the page behind it**)
   * `Toggle`
   * `SegmentedTabs`
   * `Badge`
   * `ProgressBar` (glossy aqua fill)
   * `Tooltip`
   * `Spinner` (a glossy ring)
   * `Toast` region (`aria-live="polite"`)
   * `LockedOverlay` (frosted cover that keeps its layout space, with a lock icon and a message)
5. `AppShell`: a CSS grid with a 56px header (logo, course breadcrumb, a vocabulary-review slot, a settings gear) and a `main` area of `1fr`. Every page inside `main` decides its own panes. `SplitPane` puts its children side by side at ≥ 1024px and switches to `SegmentedTabs` below that width.
6. Icons: inline SVG components (play, lock, mic, mic-active, check, cross, gear, book, shuffle, arrow-left/right, volume, skip, refresh). Do not load an external icon font.
7. A `/#/__design` route (development only) that showcases every component on the background, to support visual review.

## Acceptance criteria
* Resizing the window never produces a page scrollbar. Only `ScrollArea`s scroll, and their scrollbars are 6px and translucent in Chrome, Edge and Firefox.
* Text contrast on glass is at least WCAG AA for body text. Focus rings are visible on every interactive element.
* Lighthouse accessibility score is 95 or higher on the design page.
