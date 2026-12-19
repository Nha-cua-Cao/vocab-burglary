import { lazy, Suspense, useState } from 'react';
import { Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../design/Toast';
import { Spinner } from '../design/Spinner';
import { I18nProvider } from '../i18n/I18nProvider';
import { useT } from '../i18n/context';
import { CoursePage } from '../features/course/CoursePage';
import { HomePage } from '../features/home/HomePage';
import { SettingsDialog } from '../features/settings/SettingsDialog';
import { LearnPage } from '../features/LearnPage';
import { ReviewPage } from '../features/ReviewPage';
import { MascotProvider } from '../mascot/MascotProvider';
import { StorageWarning } from '../storage/StorageWarning';
import { AppShell } from './AppShell';

// Development-only design showcase; tree-shaken from production builds.
const DesignPage = import.meta.env.DEV ? lazy(() => import('../design/DesignPage')) : null;

function Placeholder() {
  return <h1>{useT()('app.title')}</h1>;
}

function Shell() {
  const t = useT();
  const [settingsOpen, setSettingsOpen] = useState(false);
  return (
    <AppShell appName={t('app.title')} settingsLabel={t('settings.title')} onOpenSettings={() => setSettingsOpen(true)}>
      <Routes>
        {DesignPage && (
          <Route
            path="/__design"
            element={
              <Suspense fallback={<Spinner label={t('common.loading')} />}>
                <DesignPage />
              </Suspense>
            }
          />
        )}
        <Route path="/course/:courseId" element={<CoursePage />} />
        <Route path="/course/:courseId/learn" element={<LearnPage />} />
        <Route path="/course/:courseId/review/:index" element={<ReviewPage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<Placeholder />} />
      </Routes>
      <SettingsDialog open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </AppShell>
  );
}

export function App() {
  return (
    <I18nProvider>
      <ToastProvider>
        <StorageWarning />
        <MascotProvider>
          <Shell />
        </MascotProvider>
      </ToastProvider>
    </I18nProvider>
  );
}
