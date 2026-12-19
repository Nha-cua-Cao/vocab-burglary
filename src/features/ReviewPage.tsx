import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { AsyncView } from '../data/AsyncView';
import { loadCourse } from '../data/loader';
import type { Course } from '../data/types';
import { useAsync } from '../data/useAsync';
import { getEnrollment, openReview, ProgressionError, redirectFor, type ReviewContext } from '../engine/progression';
import { LessonRouter } from './LessonRouter';
import { UnitNotReady } from './UnitNotReady';

type Loaded = { kind: 'redirect'; to: string } | { kind: 'review'; course: Course; ctx: ReviewContext };

/** `#/course/:courseId/review/:index`: review mode only; anything else is redirected. */
export function ReviewPage() {
  const { courseId = '', index = '' } = useParams();
  const navigate = useNavigate();
  const state = useAsync<Loaded>(async () => {
    const enrollment = await getEnrollment(courseId);
    if (enrollment?.status !== 'completed') return { kind: 'redirect', to: redirectFor(courseId, enrollment) };
    if (!/^\d+$/.test(index)) return { kind: 'redirect', to: `/course/${courseId}` };
    try {
      const ctx = await openReview(courseId, Number(index));
      return { kind: 'review', course: await loadCourse(courseId), ctx };
    } catch (e) {
      if (e instanceof ProgressionError) return { kind: 'redirect', to: `/course/${courseId}` };
      throw e;
    }
  }, [courseId, index]);

  return (
    <AsyncView state={state}>
      {data => {
        if (data.kind === 'redirect') return <Navigate to={data.to} replace />;
        const { course, ctx } = data;
        const back = () => navigate(`/course/${courseId}`);
        return ctx.session.unitStatus === 'ready' ? (
          <LessonRouter key={ctx.sessionIndex} course={course} session={ctx.session} mode="review" onContinue={back} />
        ) : (
          <UnitNotReady onBack={back} />
        );
      }}
    </AsyncView>
  );
}
