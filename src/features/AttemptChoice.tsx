import { Button } from '../design/Button';
import { RefreshIcon, ArrowRightIcon } from '../design/icons';
import { useT } from '../i18n/context';
import { MascotBubble } from '../mascot/MascotBubble';

export interface AttemptChoiceProps {
  /** Attempts remaining after the submission that was just made; null in review mode (unlimited). */
  attemptsLeft: number | null;
  onRetry: () => void;
  onContinue: () => void;
}

/**
 * Post-submission choice: **Làm lại (còn N lần)** and **Tiếp tục**. With no attempts left only
 * **Tiếp tục** is shown, together with the mascot message `attempts.noneLeft`.
 */
export function AttemptChoice({ attemptsLeft, onRetry, onContinue }: AttemptChoiceProps) {
  const t = useT();
  const none = attemptsLeft !== null && attemptsLeft <= 0;
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {none ? <MascotBubble messageKey="attempts.noneLeft" /> : null}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        {!none && (
          <Button icon={<RefreshIcon size={16} />} onClick={onRetry} data-tour="retry-button">
            {attemptsLeft === null ? t('common.retry') : t('common.retryLeft', { count: attemptsLeft })}
          </Button>
        )}
        <Button variant="primary" icon={<ArrowRightIcon size={16} />} onClick={onContinue} data-tour="continue-button">
          {t('common.continue')}
        </Button>
      </div>
    </div>
  );
}
