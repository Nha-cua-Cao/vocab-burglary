# Prompt 11 — Grading dialog & Gemini client (shared by lessons 2, 3, 4)

> **How to use:** paste `00-shared-context.md` first (or attach it), then this prompt. Also attach the folders `01-db-design/`, `02-sample-data/`, `03-reference-code/` and `05-assets/ASSETS.md`.
> **Prerequisite prompts:** 03, 04, 06. Assume the code from those prompts already exists in the repository. Read it before changing anything.
> **Deliverable:** complete, runnable source files (no placeholders or TODOs), plus tests where requested. List every created or modified file at the end of your answer.

## Goal
One reusable submit flow: grade with AI (Gemini) or only compare with the model answer.

## Requirements
1. Port `03-reference-code/gemini-grading.js` to `src/engine/gemini.ts`, keeping its behaviour: `buildExerciseGradingRequest`, `buildRubricGradingRequest`, `evaluateExerciseResult`, `evaluateRubricResult` and `callGemini` (model fallback on 404, timeout, typed `GeminiError.kind`). The model list is the saved settings model first, followed by the remaining entries of `config.gemini.models`.
2. The `useGrading()` hook exposes `submit({kind:'exercises'|'speaking'|'writing', buildRequest, evaluate, onModelOnly})`:
   * **If no key is saved:** open `GradingDialog`, which contains:
     1. A link to `config.gemini.apiKeyGuideUrl` ("Hướng dẫn tạo Gemini API Key (miễn phí)"), opened with `target=_blank rel=noopener`, plus a secondary link to `apiKeyCreateUrl`.
     2. A password-type input for the key, with a show/hide eye and the note `grading.apiKeyNote`, which explains that the key only needs to be entered once and is stored locally in IndexedDB.
     3. **Kiểm tra kết quả với AI** (primary, disabled while the input is empty). It **saves the key**, closes the dialog, shows a full-screen glass "AI đang chấm bài…" overlay, calls Gemini and then shows the results **together with the model answers from the data**. Afterwards it calls `say('result.good' | 'result.encourage', {score,total})` according to the 60 % rule.
     4. **Chỉ đối chiếu với đáp án mẫu** (secondary). It shows the model answers without AI and calls `say('result.compareOnly')`.
   * **If a key is saved:** call Gemini directly, without showing the dialog.
   * **On error:** `say('ai.error', {error: friendlyMessage(kind)})`, then reopen the dialog with the key prefilled and editable and both options available. Friendly messages: `auth` → "API key không hợp lệ", `quota` → "Đã vượt giới hạn miễn phí, hãy thử lại sau", `network` → "Không có kết nối mạng hoặc quá thời gian chờ", `model` → "Mô hình không khả dụng", `parse` → "AI trả về dữ liệu không hợp lệ". Nothing is recorded until grading succeeds or the learner chooses compare-only.
3. Store `grading.method`, the model used and the raw AI JSON in the attempt.
4. Security: send the key only in the `x-goog-api-key` header, never put it in URLs or logs, and never include it in exports.
5. A `ResultSummary` component: a score ring (or "Đối chiếu" when there is no score), the overall AI feedback, per-item cards (learner answer, model answer, AI correction and feedback, a ✓/✗ badge) and, for rubric results, a checklist of `criterion` with pass/fail, evidence and feedback, followed by the AI's `tips` and `improvedVersion` in a collapsible section.

## Acceptance criteria
* A mocked fetch returning 404 for the first model and 200 for the second succeeds and records the second model.
* A 400 error ("API key not valid") reopens the dialog with the error shown and the key prefilled.
* The key never appears in the exported backup or in console output.
