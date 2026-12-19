import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Background } from '../design/Background';
import { GearIcon } from '../design/icons';
import { IconButton } from '../design/Button';
import { GlassPanel } from '../design/GlassPanel';
import s from '../design/design.module.css';

export interface AppShellProps {
  /** Brand name shown when the logo image is missing. */
  appName: string;
  /** Course breadcrumb (e.g. course › unit › session). */
  breadcrumb?: ReactNode;
  /** Slot for the vocabulary-review button (prompt 10). */
  reviewSlot?: ReactNode;
  /** Accessible label for the settings gear (from i18n). */
  settingsLabel: string;
  onOpenSettings?: () => void;
  children: ReactNode;
}

const LOGO_URL = `${import.meta.env.BASE_URL}assets/brand/logo-mark.png`;

/** Fixed-viewport grid: 56px header + a `1fr` main. Pages inside `main` lay out their own panes. */
export function AppShell({ appName, breadcrumb, reviewSlot, settingsLabel, onOpenSettings, children }: AppShellProps) {
  const [logoOk, setLogoOk] = useState(true);

  return (
    <>
      <Background />
      <div className={s.shell}>
        <GlassPanel padding="none" className={s.header} role="banner" data-tour="app-header">
          <Link to="/" className={s.brand} data-tour="app-logo">
            {logoOk && (
              <img className={s.brandMark} src={LOGO_URL} alt="" onError={() => setLogoOk(false)} />
            )}
            <span className={s.brandText}>{appName}</span>
          </Link>
          <nav className={s.crumbs} aria-label="breadcrumb" data-tour="breadcrumb">
            {breadcrumb}
          </nav>
          <div className={s.headerSlot} data-tour="review-slot">
            {reviewSlot}
          </div>
          <IconButton label={settingsLabel} variant="ghost" onClick={onOpenSettings} data-tour="settings-button">
            <GearIcon />
          </IconButton>
        </GlassPanel>
        <main className={s.main}>{children}</main>
      </div>
    </>
  );
}
