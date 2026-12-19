import { useEffect, useState, type ReactNode } from 'react';
import { SegmentedTabs } from './SegmentedTabs';
import { useMediaQuery } from './useMediaQuery';
import s from './design.module.css';

export interface SplitPaneProps {
  left: ReactNode;
  right: ReactNode;
  leftLabel: string;
  rightLabel: string;
  /** Accessible name of the tab switcher shown on narrow screens. */
  switcherLabel: string;
  /** Width in px at which the panes go side by side. */
  breakpoint?: number;
  /** Pane to show in the tab switcher when this value changes (e.g. the active phase of a lesson). */
  preferred?: 'left' | 'right';
}

/** Two panes side by side at ≥ breakpoint, a segmented tab switcher below. Both panes stay mounted. */
export function SplitPane({ left, right, leftLabel, rightLabel, switcherLabel, breakpoint = 1024, preferred }: SplitPaneProps) {
  const wide = useMediaQuery(`(min-width: ${breakpoint}px)`);
  const [active, setActive] = useState<'left' | 'right'>(preferred ?? 'left');
  useEffect(() => {
    if (preferred) setActive(preferred);
  }, [preferred]);

  if (wide) {
    return (
      <div className={s.split}>
        <div className={s.pane}>{left}</div>
        <div className={s.pane}>{right}</div>
      </div>
    );
  }

  return (
    <div className={s.splitNarrow}>
      <SegmentedTabs
        label={switcherLabel}
        value={active}
        onChange={setActive}
        tabs={[
          { id: 'left', label: leftLabel },
          { id: 'right', label: rightLabel },
        ]}
      />
      <div className={s.pane} hidden={active !== 'left'}>
        {left}
      </div>
      <div className={s.pane} hidden={active !== 'right'}>
        {right}
      </div>
    </div>
  );
}
