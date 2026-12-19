import { useState } from 'react';
import type { Course } from '../../data/types';
import { Button } from '../../design/Button';
import { BookIcon } from '../../design/icons';
import { useT } from '../../i18n/context';
import { VocabularyReviewModal } from './VocabularyReviewModal';

/**
 * Lesson-header button that opens the vocabulary popup. The lesson stays mounted underneath: nothing navigates,
 * and no lesson state or speech is touched. Focus returns to this button when the popup closes.
 */
export function ReviewVocabularyButton({ course, currentUnitId }: { course: Course; currentUnitId: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" size="s" icon={<BookIcon size={16} />} onClick={() => setOpen(true)} data-tour="review-button">
        {t('common.reviewVocabulary')}
      </Button>
      <VocabularyReviewModal open={open} onClose={() => setOpen(false)} course={course} currentUnitId={currentUnitId} />
    </>
  );
}
