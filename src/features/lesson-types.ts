import type { Course } from '../data/types';
import type { SessionInfo } from '../engine/progression';
import type { AttemptMode } from '../storage/types';

/** Props every lesson page receives from the `learn` / `review` routes. */
export interface LessonPageProps {
  course: Course;
  session: SessionInfo;
  mode: AttemptMode;
  /**
   * Called when the learner presses "Continue" (or "I have finished" in lesson 1).
   * In progress mode the route completes the session and moves on; in review mode it returns to the course page.
   */
  onContinue: () => void | Promise<void>;
}
