# Learner Data: IndexedDB Design

Database `vocab-burglary`, version `1`. Use the tiny `idb` wrapper (≈1 KB) or raw IndexedDB.
All learner data stays in the browser. Nothing is sent anywhere except the grading payload sent to Gemini with the learner's own key.

## Object stores

| Store | keyPath | Indexes | Purpose |
|---|---|---|---|
| `settings` | `key` | | `{key:'app', value:{locale, geminiModel, autoContinue, tutorialsDisabled}}` |
| `secrets` | `key` | | `{key:'geminiApiKey', value:string, savedAt}`. **Never exported** |
| `tutorials` | `id` | | `{id:'lesson1', status:'completed'\|'skipped', at}` |
| `enrollments` | `courseId` | | One per started course (see below) |
| `sessionRecords` | `[courseId, sessionIndex]` | `byCourse: courseId` | Status of each of the 60 sessions |
| `attempts` | `id` (autoIncrement) | `byCourseSession: [courseId, sessionKey]`, `byCourse: courseId` | Every submitted attempt, in progress or review mode |
| `drafts` | `[courseId, sessionKey, mode]` | | In-progress UI state, so a reload resumes exactly where the learner was |
| `exerciseHistory` | `[courseId, exerciseId]` | `byCourse: courseId` | Avoid repeating lesson-2 items |

### `enrollments`
```json
{
  "courseId": "en-vi-b1-work-life",
  "courseVersion": "0.1.0",
  "unitCount": 15,
  "sessionOrder": ["1st_Unit01", "1st_Unit02", "2nd_Unit01", "…60 keys"],
  "orderSource": "generated",
  "orderSeed": 2840011943,
  "currentIndex": 7,
  "status": "active",
  "startedAt": "2026-12-18T09:00:00.000Z",
  "updatedAt": "2026-12-18T09:40:00.000Z",
  "completedAt": null
}
```
`currentIndex` is the index of the next session that is not yet completed. The course is completed when `currentIndex === sessionOrder.length`.

### `sessionRecords`
```json
{
  "courseId": "en-vi-b1-work-life", "sessionIndex": 3, "sessionKey": "2nd_Unit01",
  "unitId": "u01", "lesson": 2,
  "status": "in-progress",
  "attemptsUsed": 1,
  "lastResult": { "score": 14, "total": 20, "good": true, "method": "ai" },
  "speakingSkipped": false,
  "startedAt": "…", "completedAt": null
}
```
`status` is one of `in-progress`, `completed` or `skipped-unavailable`.

### `attempts`
Shared fields: `{id, courseId, sessionIndex|null, sessionKey, unitId, lesson, mode:'progress'|'review', attemptNo, startedAt, submittedAt, grading:{method:'ai'|'model-only'|'auto', model?}, result:{score,total,good}|null, data}`

`data` per lesson:
* **L1**: `{viewedVocabIds[]}`. This is a completion marker only and has no result.
* **L2**: `{exerciseIds[], answers:{[exerciseId]:string}, ai?:{items[], overallFeedback}}`
* **L3**: `{dictation:{answers[5], correct}, comprehension:{optionOrder:{[qid]:string[]}, answers:{[qid]:string}, correct}, speaking:{skipped, transcript?|turns?:[{partnerTurnId, transcript}]}, ai?:{rubric[], overallFeedback, tips[], improvedVersion}}`
* **L4**: `{comprehension:{…}, writing:{text, wordCount}, ai?:{…}}`

### `drafts`
This store holds the in-progress UI state. It is deleted when the attempt is finalised.
* L1: `{cardOrder[vocabIds], index, flipped:boolean, viewed[vocabIds]}`
* L2: `{exerciseIds[], answers{}}`
* L3: `{phase:'dictation'|'dictation-result'|'comprehension'|'comprehension-result'|'speaking'|'speaking-result', playsUsed:{dictation, comprehension}, dictationAnswers[], optionOrder{}, mcqAnswers{}, speakingTurns[], monologueTranscript}`
* L4: `{phase:'reading'|'reading-result'|'writing'|'writing-result', optionOrder{}, mcqAnswers{}, text}`

**`playsUsed` must be persisted.** Otherwise a reload would grant extra listening plays.

### `exerciseHistory`
`{courseId, exerciseId, exampleId, unitId, type, timesSeen, lastSeenAt, lastAcceptable: boolean|null}`

## Progression state machine

```mermaid
stateDiagram-v2
    [*] --> NotEnrolled
    NotEnrolled --> Active: open course → generate order (worker) / preset fallback
    Active --> InSession: open current session (sessionOrder[currentIndex])
    InSession --> Submitted: submit (L2/L3/L4) · all cards viewed (L1)
    Submitted --> InSession: Retry (attemptsUsed < 3) / "Xem lại" (L1)
    Submitted --> Active: Continue / "Tôi đã học xong" → status=completed, currentIndex++
    Submitted --> Active: attemptsUsed == 3 → only Continue
    InSession --> Active: unit not ready → Skip (skipped-unavailable)
    Active --> Completed: currentIndex == total
    Completed --> Review: pick any session / random
    Review --> Completed: finish (no progress change, unlimited attempts)
```

Attempt rules
* L1 has no attempt limit and no score. It completes **only** when the learner presses "Tôi đã học xong". The first time this happens, the mascot shows `session.firstLesson1Completed`.
* L2: every submission counts as one attempt. After the 1st or 2nd attempt the learner chooses **Làm lại** or **Tiếp tục**. After the 3rd attempt only **Tiếp tục** is offered.
* L3 and L4: one attempt is the **whole lesson** (phase 1 and phase 2). A retry restarts from phase 1 with fresh drafts and full listening plays. Skipping speaking in L3 still finalises the attempt as complete (`speakingSkipped: true`).
* Review mode (course completed): any of the 60 sessions or a random one. Attempts are unlimited and stored with `mode:'review'`. `enrollments` and `sessionRecords` are untouched.

## Lesson-2 item selection
For each type in `typeOrder`, pick `itemsPerType` (5) items:
1. Exclude items whose `exampleId` is already used by another type in this attempt, so a sentence never appears twice in one set.
2. Sort by `timesSeen` ascending, then `lastSeenAt` ascending (never-seen items first), with random tie-breaks.
3. Take the first 5. Store the chosen `exerciseIds` in the draft. On submit, increment `timesSeen` and set `lastSeenAt` and `lastAcceptable`.

## Export / Import / Reset
* **Export**: downloads `vocab-burglary-backup-YYYYMMDD.json` that follows `schemas/progress-export.schema.json`. It contains `settings, tutorials, enrollments, sessionRecords, attempts, exerciseHistory`, but **not** `secrets` or `drafts`.
* **Import**: validates the file and lists the courses it contains. After confirmation it replaces the records of those courses and merges settings and tutorials. Each `sessionOrder` is checked with `validateSessionOrder()`.
* **Reset course**: deletes the enrollment, sessionRecords, attempts, drafts and exerciseHistory of that course. The next visit generates a new order.
* **Reset all**: clears every store. A "keep Gemini API key" checkbox is checked by default.
