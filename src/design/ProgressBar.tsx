import { cx } from './cx';
import s from './design.module.css';

export interface ProgressBarProps {
  value: number;
  max?: number;
  /** Accessible name (from i18n). */
  label: string;
  className?: string;
}

/** Fraction in [0, 1]; exported for tests and reuse. */
export function progressFraction(value: number, max: number): number {
  if (!Number.isFinite(value) || !Number.isFinite(max) || max <= 0) return 0;
  return Math.min(1, Math.max(0, value / max));
}

export function ProgressBar({ value, max = 100, label, className }: ProgressBarProps) {
  const pct = Math.round(progressFraction(value, max) * 100);
  return (
    <div
      className={cx(s.progress, className)}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={Math.min(max, Math.max(0, value))}
    >
      <div className={s.progressFill} style={{ width: `${pct}%` }} />
    </div>
  );
}
