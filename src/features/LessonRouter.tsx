import { lazy, Suspense } from 'react';
import { Spinner } from '../design/Spinner';
import { useT } from '../i18n/context';
import type { LessonPageProps } from './lesson-types';

// Each lesson is its own chunk so the initial bundle stays small.
const Lesson1Page = lazy(() => import('./lesson1/Lesson1Page').then(m => ({ default: m.Lesson1Page })));
const Lesson2Page = lazy(() => import('./lesson2/Lesson2Page').then(m => ({ default: m.Lesson2Page })));
const Lesson3Page = lazy(() => import('./lesson3/Lesson3Page').then(m => ({ default: m.Lesson3Page })));
const Lesson4Page = lazy(() => import('./lesson4/Lesson4Page').then(m => ({ default: m.Lesson4Page })));

function Page(props: LessonPageProps) {
  switch (props.session.lesson) {
    case 1:
      return <Lesson1Page {...props} />;
    case 2:
      return <Lesson2Page {...props} />;
    case 3:
      return <Lesson3Page {...props} />;
    case 4:
      return <Lesson4Page {...props} />;
  }
}

/** Dispatches on the lesson number of the session. */
export function LessonRouter(props: LessonPageProps) {
  const t = useT();
  return (
    <Suspense fallback={<Spinner label={t('common.loading')} />}>
      <Page {...props} />
    </Suspense>
  );
}
