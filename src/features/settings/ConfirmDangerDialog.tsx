import { useState, type ReactNode } from 'react';
import { Button } from '../../design/Button';
import { Modal } from '../../design/Modal';
import { useT } from '../../i18n/context';

export interface ConfirmDangerDialogProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  /** Extra controls shown above the buttons (e.g. a checkbox). */
  extra?: ReactNode;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Danger-styled confirmation; keeps the dialog open and shows the error if the action fails. */
export function ConfirmDangerDialog({ open, title, message, confirmLabel, extra, onConfirm, onClose }: ConfirmDangerDialogProps) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
    } catch {
      setError(t('settings.opFailed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={run} disabled={busy}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <p style={{ margin: 0 }}>{message}</p>
        {extra}
        {error && (
          <div role="alert" style={{ color: 'var(--danger)' }}>
            {error}
          </div>
        )}
      </div>
    </Modal>
  );
}
