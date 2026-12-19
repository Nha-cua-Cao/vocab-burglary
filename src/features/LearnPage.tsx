import { Navigate, useParams } from 'react-router-dom';
import { AsyncView } from '../data/AsyncView';
import { loadCourse } from '../data/loader';
import type { Course } from '../data/types';
import { useAsync } from '../data/useAsync';
import {
  completeSession,
  describeSession,
  getEnrollment,
  ProgressionError,
  skipUnavailable,
  type SessionInfo,
} from '../engine/progression';
import { LessonRouter } from './LessonRouter';
import { UnitNotReady } from './UnitNotReady';

type Loaded = { kind: 'redirect'; to: string } | { kind: 'session'; course: Course; session: SessionInfo };

/**
 * `#/course/:courseId/learn`: always renders the CURRENT session. There is no index in the URL, so the learner
 * can never jump forward or backward.
 */
export function LearnPage() {
  const { courseId = '' } = useParams();
  const state = useAsync<Loaded>(async () => {
    const enrollment = await getEnrollment(courseId);
    if (!enrollment || enrollment.status === 'completed') return { kind: 'redirect', to: `/course/${courseId}` };
    const course = await loadCourse(courseId);
    return { kind: 'session', course, session: describeSession(course, enrollment, enrollment.currentIndex) };
  }, [courseId]);

  return (
    <AsyncView state={state}>
      {data => {
        if (data.kind === 'redirect') return <Navigate to={data.to} replace />;
        const { course, session } = data;
        // A stale request (e.g. a second tab) is refused by the engine; reloading shows the real current session.
        const advance = (fn: () => Promise<unknown>) => async () => {
          try {
            await fn();
          } catch (e) {
            if (!(e instanceof ProgressionError)) throw e;
          }
          state.reload();
        };
        return session.unitStatus === 'ready' ? (
          <LessonRouter
            key={session.index}
            course={course}
            session={session}
            mode="progress"
            onContinue={advance(() => completeSession(courseId, session.index))}
          />
        ) : (
          <UnitNotReady key={session.index} onSkip={advance(() => skipUnavailable(courseId, session.index))} />
        );
      }}
    </AsyncView>
  );
}
