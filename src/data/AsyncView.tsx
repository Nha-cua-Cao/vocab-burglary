import type { ReactNode } from 'react';
import { Button } from '../design/Button';
import { GlassPanel } from '../design/GlassPanel';
import { RefreshIcon } from '../design/icons';
import { Spinner } from '../design/Spinner';
import { useT } from '../i18n/context';
import { DataLoadError } from './loader';
import type { AsyncResult } from './useAsync';

export interface AsyncViewProps<T> {
  state: AsyncResult<T>;
  children: (data: T) => ReactNode;
  /** Text next to the spinner; defaults to `common.loading`. */
  loadingLabel?: string;
}

/** Standard data-screen states: glass spinner while loading, retry panel on error. */
export function AsyncView<T>({ state, children, loadingLabel }: AsyncViewProps<T>) {
  const t = useT();
  const loading = loadingLabel ?? t('common.loading');

  if (state.status === 'loading') {
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
        <GlassPanel padding="l" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <Spinner size={28} label={loading} />
          <span>{loading}</span>
        </GlassPanel>
      </div>
    );
  }

  if (state.status === 'error') {
    const detail = state.error instanceof DataLoadError ? `${state.error.path} (${state.error.message})` : state.error.message;
    return (
      <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
        <GlassPanel padding="l" role="alert" style={{ display: 'grid', gap: 12, maxWidth: 480, textAlign: 'center' }}>
          <strong>{t('common.error')}</strong>
          <span style={{ color: 'var(--text-2)', wordBreak: 'break-word' }}>{detail}</span>
          <div>
            <Button variant="primary" icon={<RefreshIcon size={16} />} onClick={state.reload}>
              {t('common.retry')}
            </Button>
          </div>
        </GlassPanel>
      </div>
    );
  }

  return <>{children(state.data)}</>;
}
