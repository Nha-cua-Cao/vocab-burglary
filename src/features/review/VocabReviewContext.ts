import { createContext, useContext } from 'react';

/**
 * Opens the vocabulary-review popup (prompt 10 provides the implementation). `null` means the popup is not
 * available, in which case lesson screens hide their "Xem lại từ vựng" button.
 */
export const VocabReviewContext = createContext<(() => void) | null>(null);

export const useOpenVocabReview = (): (() => void) | null => useContext(VocabReviewContext);
