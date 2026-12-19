import { useEffect, useState } from 'react';
import { loadAppConfig } from '../../data/loader';
import type { AppConfig } from '../../data/types';
import { Button } from '../../design/Button';
import { Modal } from '../../design/Modal';
import { Toggle } from '../../design/Toggle';
import { useToast } from '../../design/Toast';
import { useI18n } from '../../i18n/context';
import { exportBackup } from '../../storage/backup';
import { resetAll } from '../../storage/reset';
import { settingsRepo } from '../../storage/settingsRepo';
import { tutorialRepo } from '../../storage/tutorialRepo';
import { DEFAULT_APP_SETTINGS, type AppSettings } from '../../storage/types';
import { ConfirmDangerDialog } from './ConfirmDangerDialog';
import { ImportDialog } from './ImportDialog';
import { reloadApp } from './reloadApp';
import s from './settings.module.css';

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t, locale, setLocale, supportedLocales } = useI18n();
  const toast = useToast();
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_APP_SETTINGS);
  const [importOpen, setImportOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [keepKey, setKeepKey] = useState(true);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    loadAppConfig().then(
      c => {
        if (alive) setConfig(c);
      },
      () => undefined,
    );
    settingsRepo.getApp().then(
      v => {
        if (alive) setSettings(v);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [open]);

  const update = (patch: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...patch }));
    settingsRepo.updateApp(patch).catch(() => toast.show(t('settings.opFailed'), 'error'));
  };

  const run = async (job: () => Promise<void>, doneMessage?: string) => {
    try {
      await job();
      if (doneMessage) toast.show(doneMessage, 'success');
    } catch {
      toast.show(t('settings.opFailed'), 'error');
    }
  };

  const models = config?.gemini.models ?? [];
  const model = settings.geminiModel && models.includes(settings.geminiModel) ? settings.geminiModel : (models[0] ?? '');

  return (
    <>
      <Modal open={open && !importOpen && !resetOpen} onClose={onClose} title={t('settings.title')} closeLabel={t('common.close')}>
        <div className={s.form}>
          <label className={s.field}>
            <span className={s.label}>{t('settings.language')}</span>
            <select
              className={s.select}
              value={locale}
              onChange={e => {
                setLocale(e.target.value);
                update({ locale: e.target.value });
              }}
            >
              {supportedLocales.map(l => (
                <option key={l.code} value={l.code}>
                  {l.name}
                </option>
              ))}
            </select>
          </label>

          {models.length > 0 && (
            <label className={s.field}>
              <span className={s.label}>{t('settings.geminiModel')}</span>
              <select className={s.select} value={model} onChange={e => update({ geminiModel: e.target.value })}>
                {models.map(m => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
          )}

          <Toggle checked={settings.autoContinue} onChange={autoContinue => update({ autoContinue })} label={t('settings.autoContinue')} />
          <Toggle
            checked={settings.tutorialsDisabled}
            onChange={tutorialsDisabled => update({ tutorialsDisabled })}
            label={t('settings.disableTutorials')}
          />
          <div className={s.row}>
            <Button
              variant="secondary"
              onClick={() =>
                void run(async () => {
                  await tutorialRepo.clear();
                  update({ tutorialsDisabled: false });
                }, t('settings.replayDone'))
              }
            >
              {t('settings.replayTutorials')}
            </Button>
          </div>

          <div className={s.section}>
            <h3 className={s.sectionTitle}>{t('settings.dataSection')}</h3>
            <div className={s.row}>
              <Button variant="secondary" onClick={() => void run(async () => void (await exportBackup()), t('settings.exportDone'))}>
                {t('settings.export')}
              </Button>
              <Button variant="secondary" onClick={() => setImportOpen(true)}>
                {t('settings.import')}
              </Button>
              <Button variant="danger" onClick={() => setResetOpen(true)}>
                {t('settings.resetAll')}
              </Button>
            </div>
          </div>

          <p className={s.hint}>{t('browser.recommendEdge')}</p>
        </div>
      </Modal>

      <ImportDialog open={open && importOpen} onClose={() => setImportOpen(false)} />

      <ConfirmDangerDialog
        open={open && resetOpen}
        title={t('settings.resetAllTitle')}
        message={t('settings.resetConfirm')}
        confirmLabel={t('settings.resetAll')}
        extra={
          <label className={s.check}>
            <input type="checkbox" checked={keepKey} onChange={e => setKeepKey(e.target.checked)} />
            <span>{t('settings.keepApiKey')}</span>
          </label>
        }
        onClose={() => setResetOpen(false)}
        onConfirm={async () => {
          await resetAll({ keepApiKey: keepKey });
          toast.show(t('settings.resetAllDone'), 'success');
          reloadApp();
        }}
      />
    </>
  );
}
