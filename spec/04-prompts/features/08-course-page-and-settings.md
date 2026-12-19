# Prompt 08 — Course page, progress map, review mode entry & settings dialog

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 05, 06, 07. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
The course page (`#/course/:courseId`) shows the course information, the learner's personal path and the entry point to learning or reviewing. The Settings dialog is reachable from every page.

## Requirements
1. **Not enrolled:**
   * Show the course description, authors, licence, a list of units with their status (ready/planned) and the session length.
   * A big **Bắt đầu học** button calls `enroll()` (worker spinner) and then navigates to `#/course/:id/learn`.
2. **Enrolled:**
   * **Progress map** (`data-tour="course-progress-map"`): a horizontally scrollable timeline of `total` chips in the learner's order. Each chip shows the lesson icon and "U01". States are done (glossy green check), current (pulsing aqua glow, `data-tour="course-current-session"`), locked (dim with a lock icon) and skipped-unavailable (dashed outline). Include a legend.
   * Also show a compact 4×N matrix (rows are lessons 1–4, columns are units) to visualise coverage.
   * A **Học tiếp** CTA showing the current session ("Bài 8/60 · Luyện tập · Unit 03").
   * Clicking non-current chips does nothing in progress mode. Use a tooltip such as "Chưa mở" or "Đã học".
3. **Completed:**
   * Run the mascot `course.completed` reaction once, followed by the `reviewMode` tutorial.
   * Every chip becomes clickable and opens `#/course/:id/review/:index`.
   * A **Ôn ngẫu nhiên** button (`data-tour="course-random-review"`).
4. A course menu (`data-tour="course-menu"`) with "Sao lưu tiến độ", "Khôi phục tiến độ" and "Đặt lại tiến độ khóa học này" (the last one in a danger confirmation modal).
5. The **Settings dialog** (gear in the header) contains:
   * UI language select (from `supportedLocales`)
   * Gemini model select (from `config.gemini.models`, saved in settings)
   * A "Tự động tiếp tục" default for speaking
   * Replay tutorials (clears the `tutorials` store)
   * A disable-tutorials toggle
   * Export, Import (file input with a preview confirmation) and "Xóa toàn bộ dữ liệu học" with a "Giữ lại Gemini API Key" checkbox checked by default
   * A browser hint `browser.recommendEdge`

   There is no API-key viewer or editor.
6. On the first visit, run `startTutorial('course')`.

## Acceptance criteria
* The progress map reflects the sample stored order. Trying to visit `#/course/x/review/5` before completion redirects to the course page.
* Reset course followed by Start again produces a different order (a new seed).
