import { Button } from '../design/Button';
import { GlassPanel } from '../design/GlassPanel';
import { SkipIcon } from '../design/icons';
import { useT } from '../i18n/context';
import { MascotBubble } from '../mascot/MascotBubble';

/** Shown for sessions whose unit has no content yet; progress mode offers a skip button. */
export function UnitNotReady({ onSkip, onBack }: { onSkip?: () => void; onBack?: () => void }) {
  const t = useT();
  return (
    <div style={{ display: 'grid', placeItems: 'center', height: '100%' }}>
      <GlassPanel padding="l" style={{ display: 'grid', gap: 16, maxWidth: 520 }}>
        <strong>{t('course.unitNotReady')}</strong>
        <MascotBubble messageKey="unit.notReady" />
        <div style={{ display: 'flex', gap: 12 }}>
          {onSkip && (
            <Button variant="primary" icon={<SkipIcon size={16} />} onClick={onSkip}>
              {t('course.skipUnavailable')}
            </Button>
          )}
          {onBack && <Button onClick={onBack}>{t('common.back')}</Button>}
        </div>
      </GlassPanel>
    </div>
  );
}
