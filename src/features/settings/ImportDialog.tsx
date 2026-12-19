import { useState } from 'react';
import { Button } from '../../design/Button';
import { Modal } from '../../design/Modal';
import { useToast } from '../../design/Toast';
import { useT } from '../../i18n/context';
import { BackupError, importBackup, type PendingImport } from '../../storage/backup';
import { reloadApp } from './reloadApp';

/** Backup restore: pick a file, preview what it contains, then confirm. Nothing is written before confirmation. */
export function ImportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useT();
  const toast = useToast();
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const close = () => {
    if (busy) return;
    setPending(null);
    setError(null);
    onClose();
  };

  const onFile = async (file: File | undefined) => {
    setPending(null);
    setError(null);
    if (!file) return;
    try {
      setPending(await importBackup(file));
    } catch (e) {
      if (e instanceof BackupError) {
        setError([t(`backup.error.${e.code}`), ...e.details].join(' — '));
      } else {
        setError(t('settings.opFailed'));
      }
    }
  };

  const confirm = async () => {
    if (!pending) return;
    setBusy(true);
    try {
      await pending.confirm();
      toast.show(t('settings.importDone'), 'success');
      reloadApp();
    } catch {
      setError(t('settings.opFailed'));
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title={t('settings.import')}
      closeLabel={t('common.close')}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={confirm} disabled={!pending || busy}>
            {t('common.confirm')}
          </Button>
        </>
      }
    >
      <div style={{ display: 'grid', gap: 12 }}>
        <label style={{ display: 'grid', gap: 6 }}>
          <span>{t('settings.chooseFile')}</span>
          <input type="file" accept="application/json,.json" onChange={e => void onFile(e.target.files?.[0])} />
        </label>
        {error && (
          <div role="alert" style={{ color: 'var(--danger)', wordBreak: 'break-word' }}>
            {error}
          </div>
        )}
        {pending && (
          <div style={{ display: 'grid', gap: 6 }}>
            {pending.preview.courses.length === 0 ? (
              <span>{t('settings.importNoCourses')}</span>
            ) : (
              <>
                <strong>{t('settings.importPreview', { count: pending.preview.courses.length })}</strong>
                <ul style={{ margin: 0, paddingLeft: 20 }}>
                  {pending.preview.courses.map(c => (
                    <li key={c.courseId}>{t('settings.importLine', { title: c.title, done: c.currentIndex, total: c.total })}</li>
                  ))}
                </ul>
              </>
            )}
            <span style={{ color: 'var(--gold)' }}>{t('settings.importConfirm')}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
