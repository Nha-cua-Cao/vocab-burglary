import { useState } from 'react';
import { Button, IconButton } from '../../design/Button';
import { Modal } from '../../design/Modal';
import { useT } from '../../i18n/context';
import s from './grading.module.css';

export interface GradingDialogProps {
  /** Key to prefill (the saved key when reopening after an error). */
  initialKey: string;
  /** Friendly error of the previous attempt, if any. */
  error: string | null;
  guideUrl: string;
  createUrl: string;
  onCheck: (apiKey: string) => void;
  onCompareOnly: () => void;
  onClose: () => void;
}

/** Asks for the Gemini API key once, or offers to compare with the model answers only. */
export function GradingDialog({ initialKey, error, guideUrl, createUrl, onCheck, onCompareOnly, onClose }: GradingDialogProps) {
  const t = useT();
  const [key, setKey] = useState(initialKey);
  const [visible, setVisible] = useState(false);
  const trimmed = key.trim();

  return (
    <Modal
      open
      onClose={onClose}
      title={t('grading.title')}
      closeLabel={t('common.close')}
      footer={
        <>
          <Button variant="secondary" onClick={onCompareOnly}>
            {t('grading.compareOnly')}
          </Button>
          <Button variant="primary" disabled={trimmed === ''} onClick={() => onCheck(trimmed)}>
            {t('grading.checkWithAi')}
          </Button>
        </>
      }
    >
      <form
        className={s.form}
        onSubmit={e => {
          e.preventDefault();
          if (trimmed) onCheck(trimmed);
        }}
      >
        <div className={s.links}>
          <a className={s.link} href={guideUrl} target="_blank" rel="noopener">
            {t('grading.aiGuideLink')}
          </a>
          <a className={s.linkSecondary} href={createUrl} target="_blank" rel="noopener">
            {t('grading.createKeyLink')}
          </a>
        </div>

        {error && (
          <div role="alert" className={s.error}>
            {error}
          </div>
        )}

        <label>
          <span style={{ display: 'block', marginBottom: 6 }}>{t('grading.apiKeyLabel')}</span>
          <span className={s.keyRow}>
            <input
              className={s.keyInput}
              type={visible ? 'text' : 'password'}
              value={key}
              onChange={e => setKey(e.target.value)}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={t('grading.keyPlaceholder')}
            />
            <IconButton
              label={visible ? t('grading.hideKey') : t('grading.showKey')}
              variant="ghost"
              aria-pressed={visible}
              onClick={() => setVisible(v => !v)}
            >
              <span aria-hidden="true">{visible ? '🙈' : '👁'}</span>
            </IconButton>
          </span>
        </label>
        <p className={s.note}>{t('grading.apiKeyNote')}</p>
      </form>
    </Modal>
  );
}
